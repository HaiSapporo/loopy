#!/usr/bin/env python3
"""Look at the live loopy site from the outside and say what is safe and what is not.

Run by .github/workflows/site-security.yml (weekly, by hand, and on a pull request that changes this tool),
because the cloud sessions cannot reach loopykids.de. It only reads: GET and HEAD requests to the site, a few
GET requests to the Family sync Worker that change nothing, and DNS questions through Cloudflare's public DNS
over HTTPS. Nothing is sent that holds a child's or a parent's data. Needs only Python 3.

    python3 tools/site_security.py --site https://loopykids.de --worker https://loopy-sync.loopy-1e2.workers.dev
    python3 tools/site_security.py --self-test      (offline: the rules on made-up answers)

Every line is PASS, WARN, FAIL or INFO. The exit code is 1 when any line is FAIL. A WARN is a thing for the
owner to look at; some of them are Cloudflare dashboard settings this tool cannot read (it says which).
"""
import argparse, concurrent.futures, datetime, hashlib, http.client, json, os, pathlib, re, socket, ssl, sys
import urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "loopy-site-check/1.0 (+https://github.com/amalrajvinoth/loopy)"
PASS, WARN, FAIL, INFO = "PASS", "WARN", "FAIL", "INFO"
# The addresses GitHub Pages hands out. loopykids.de must never point at them (the old plan's mistake).
GITHUB_PAGES_A = {"185.199.108.153", "185.199.109.153", "185.199.110.153", "185.199.111.153"}
# Names a site often has by accident; each is looked up for a stray or dangling record.
NAMES = ["www", "news", "rnews", "send", "mail", "api", "sync", "app", "dev", "staging", "test", "admin", "ftp", "blog",
         "_dmarc", "resend._domainkey", "_domainkey", "_mta-sts", "autodiscover", "pages", "cdn", "static"]
# A CNAME to one of these hosts can be taken over when the thing it points at is deleted.
TAKEOVER = ("github.io", "herokuapp.com", "azurewebsites.net", "cloudapp.net", "s3.amazonaws.com", "elasticbeanstalk.com",
            "netlify.app", "vercel.app", "pantheonsite.io", "ghost.io", "surge.sh", "fastly.net")


class Report:
    def __init__(self):
        self.rows = []

    def add(self, level, name, detail=""):
        self.rows.append((level, name, detail))

    def failed(self):
        return any(r[0] == FAIL for r in self.rows)

    def text(self):
        return "\n".join(f"{lv:<4}  {name}" + (f": {detail}" if detail else "") for lv, name, detail in self.rows)

    def markdown(self, title):
        icon = {PASS: "✅", WARN: "⚠️", FAIL: "❌", INFO: "ℹ️"}
        out = [f"## {title}", "", "| | Check | Result |", "| --- | --- | --- |"]
        for lv, name, detail in self.rows:
            out.append(f"| {icon[lv]} {lv} | {name} | {detail.replace('|', '/').replace(chr(10), ' ')} |")
        n = {k: sum(1 for r in self.rows if r[0] == k) for k in (PASS, WARN, FAIL, INFO)}
        out += ["", f"{n[PASS]} passed, {n[WARN]} to look at, {n[FAIL]} failed, {n[INFO]} notes."]
        return "\n".join(out)


# ---------- the rules, on plain values (tested by --self-test) ----------

def hsts(value):
    """(level, detail) for a Strict-Transport-Security value."""
    m = re.search(r"max-age=(\d+)", value or "", re.I)
    if not m:
        return FAIL, "no Strict-Transport-Security header"
    age = int(m.group(1))
    if age < 15552000:
        return FAIL, f"max-age {age} is under 6 months"
    sub = "includesubdomains" in value.lower()
    if age < 31536000:
        return WARN, f"max-age {age} is under a year"
    return PASS, f"max-age {age}" + (", includeSubDomains" if sub else ", no includeSubDomains (see the issue: needs every subdomain on HTTPS first)")


def frame_policy(h):
    """Nothing but loopy's own pages may frame loopy: frame-ancestors in a header (a meta tag cannot say it)."""
    csp = h.get("content-security-policy", "")
    m = re.search(r"frame-ancestors\s+([^;]+)", csp)
    if not m:
        return FAIL, "no frame-ancestors in the Content-Security-Policy header"
    src = m.group(1).split()
    if src and all(s in ("'self'", "'none'") for s in src):
        return PASS, "frame-ancestors " + " ".join(src)
    return FAIL, "frame-ancestors lets other sites in: " + " ".join(src)


def header_rows(h, r):
    lv, d = hsts(h.get("strict-transport-security"))
    r.add(lv, "HSTS", d)
    lv, d = frame_policy(h)
    r.add(lv, "Framing (frame-ancestors)", d)
    xfo = h.get("x-frame-options", "")
    r.add(PASS if xfo.upper() in ("SAMEORIGIN", "DENY") else FAIL, "X-Frame-Options", xfo or "missing")
    r.add(PASS if h.get("x-content-type-options", "").lower() == "nosniff" else FAIL, "X-Content-Type-Options", h.get("x-content-type-options") or "missing")
    ref = h.get("referrer-policy", "")
    r.add(PASS if ref in ("strict-origin-when-cross-origin", "strict-origin", "same-origin", "no-referrer", "origin-when-cross-origin") else FAIL,
          "Referrer-Policy", ref or "missing (the sign-in start needs the Referer's origin: strict-origin-when-cross-origin keeps it)")
    pp = h.get("permissions-policy", "")
    need = [x for x in ("camera=()", "microphone=()", "geolocation=()") if x not in pp.replace(" ", "")]
    r.add(PASS if pp and not need else FAIL, "Permissions-Policy", pp or "missing" if not need else f"missing {', '.join(need)}")


def security_txt(text, url, now=None, repo_text=None):
    """Rows for a security.txt body (RFC 9116)."""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    rows = []
    fields = {}
    for line in text.splitlines():
        if ":" in line and not line.lstrip().startswith("#"):
            k, v = line.split(":", 1)
            fields.setdefault(k.strip().lower(), []).append(v.strip())
    contact = fields.get("contact", [])
    rows.append((PASS if contact and all(c.startswith(("https://", "mailto:")) for c in contact) else FAIL, "security.txt Contact", ", ".join(contact) or "missing"))
    exp = fields.get("expires", [""])[0]
    try:
        when = datetime.datetime.fromisoformat(exp.replace("Z", "+00:00"))
        days = (when - now).days
        rows.append((FAIL if days < 0 else WARN if days < 60 else PASS, "security.txt Expires", f"{exp} ({days} days left)"))
    except ValueError:
        rows.append((FAIL, "security.txt Expires", "missing or not a date"))
    canon = fields.get("canonical", [])
    if canon:
        rows.append((PASS if url in canon else WARN, "security.txt Canonical", ", ".join(canon) + ("" if url in canon else f" does not list {url}")))
    else:
        rows.append((INFO, "security.txt Canonical", "none (optional; the same file is also served on the github.io address)"))
    if repo_text is not None:
        rows.append((PASS if repo_text == text else INFO, "security.txt is the repo's file", "same bytes" if repo_text == text else "differs from .well-known/security.txt in this checkout (normal while a change is not deployed yet)"))
    return rows


def cors_rows(name, status, acao, want_origin, allowed):
    """One Origin test against the Worker: allowed origins are echoed, every other one is not."""
    if allowed:
        return (PASS if acao == want_origin else FAIL, f"Worker CORS, {name}", f"answers {status}, Access-Control-Allow-Origin {acao or 'none'}")
    ok = acao in ("", None) and acao != "*"
    return (PASS if ok else FAIL, f"Worker CORS, {name} refused", f"answers {status}, Access-Control-Allow-Origin {acao or 'none'}")


def wrangler_origins(path):
    """ORIGINS and HOMES from sync/wrangler.toml, as lists."""
    text = pathlib.Path(path).read_text(encoding="utf-8")
    out = {}
    for key in ("ORIGINS", "HOMES"):
        m = re.search(rf'^{key}\s*=\s*"([^"]*)"', text, re.M)
        out[key] = [s.strip() for s in m.group(1).split(",") if s.strip()] if m else []
    out["ratelimits"] = re.findall(r'^\[\[ratelimits\]\]\s*\nname\s*=\s*"([A-Z_]+)"', text, re.M)
    return out


def added_by_cloudflare(page):
    """What Cloudflare put into a page that the build did not (each makes the page differ from its hash in sw.js)."""
    out = []
    if re.search(r"<script[^>]*(?:cloudflareinsights|data-cf-beacon)", page):   # a look at the page's own text, not a check of where a URL goes
        out.append("the Web Analytics beacon")
    if "cdn-cgi/" in page:
        out.append("a /cdn-cgi/ script (email hiding or Rocket Loader)")
    return out


def txt_value(answers):
    return ["".join(re.findall(r'"([^"]*)"', a)) if '"' in a else a for a in answers]


# ---------- the network ----------

# The script Cloudflare's Web Analytics adds in front of </body>.
BEACON = re.compile(rb"<script[^>]*cloudflareinsights[^>]*></script>\n?")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def get(url, method="GET", headers=None, follow=False, limit=400000, timeout=20):
    """(status, headers with lower-case names, body text) or (None, {}, error text)."""
    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA, **(headers or {})})
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect)
    try:
        with opener.open(req, timeout=timeout) as res:
            return res.status, {k.lower(): v for k, v in res.headers.items()}, res.read(limit).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        try:
            body = e.read(limit).decode("utf-8", "replace")
        except Exception:
            body = ""
        return e.code, {k.lower(): v for k, v in e.headers.items()}, body
    except Exception as e:
        return None, {}, f"{type(e).__name__}: {e}"


def get_bytes(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.build_opener().open(req, timeout=timeout) as res:
            return res.status, res.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except Exception:
        return None, b""


def doh(name, rtype, timeout=15):
    """One DNS question through Cloudflare's public resolver. Returns the JSON answer or None."""
    q = urllib.parse.urlencode({"name": name, "type": rtype, "do": "1"})
    st, _, body = get("https://cloudflare-dns.com/dns-query?" + q, headers={"Accept": "application/dns-json"}, timeout=timeout)
    if st != 200:
        return None
    try:
        return json.loads(body)
    except ValueError:
        return None


def answers(j, rtype):
    codes = {"A": 1, "NS": 2, "CNAME": 5, "MX": 15, "TXT": 16, "AAAA": 28, "CAA": 257}
    return [a["data"] for a in (j or {}).get("Answer", []) if a.get("type") == codes[rtype]]


# ---------- the checks ----------

def first_difference(site, f):
    """Where the served file first differs from the file in this checkout (what the build wrote), in a few words."""
    local = ROOT / (f + "index.html" if f.endswith("/") else f)
    st, data = get_bytes(site + "/" + f)
    if st != 200 or not local.is_file():
        return f"{f}: cannot compare"
    mine = local.read_bytes()
    i = next((k for k, (a, b) in enumerate(zip(mine, data)) if a != b), min(len(mine), len(data)))
    show = lambda b: b[max(0, i - 40):i + 200].decode("utf-8", "replace").replace("\n", " ")
    return f"first difference in {f} at byte {i} (this checkout has {len(mine)} bytes, the site {len(data)}): site says [{show(data)}], checkout says [{show(mine)}]"


def check_site(site, r, repo_sw=None):
    host = urllib.parse.urlparse(site).hostname
    st, h, body = get(site + "/")
    if st != 200:
        r.add(FAIL, "Home page", f"{site}/ answered {st}: {body[:120]}")
        return
    r.add(PASS, "Home page", f"{site}/ answers 200 ({h.get('server', '?')})")
    header_rows(h, r)
    r.add(PASS if "http-equiv=\"Content-Security-Policy\"" in body else FAIL, "Page policy (meta tag)", "the strict policy with a hash per script is in the page" if "http-equiv=\"Content-Security-Policy\"" in body else "missing from the home page")
    for k in ("server", "x-powered-by", "via"):
        if re.search(r"/\d", h.get(k, "")):
            r.add(WARN, "Version leak", f"{k}: {h[k]}")

    # HTTP goes to HTTPS
    st, h2, _ = get(f"http://{host}/")
    loc = h2.get("location", "")
    ok = st in (301, 302, 307, 308) and loc.startswith(f"https://{host}")
    r.add(PASS if ok else FAIL, "HTTP goes to HTTPS", f"http://{host}/ answers {st}" + (f" to {loc}" if loc else "") if st else "no answer")

    # www: a visitor who types it must land on the site, and on one address only (stars and Family sync are saved per address)
    for scheme in ("https", "http"):
        st, h3, b3 = get(f"{scheme}://www.{host}/")
        loc = h3.get("location", "")
        if st in (301, 302, 307, 308) and urllib.parse.urlparse(loc).hostname == host:
            r.add(PASS, f"www ({scheme})", f"redirects to {loc}")
        elif scheme == "http" and st in (301, 302, 307, 308) and loc.startswith("https://"):
            r.add(PASS, "www (http) goes to HTTPS", f"redirects to {loc}")
        elif st == 200:
            r.add(WARN, f"www ({scheme})", "serves the whole site as a third address. A child who opens it gets a separate set of stars and Family sync refuses it (ORIGINS lists two addresses). Owner click: Cloudflare, Rules, Redirect Rules, template 'Redirect from WWW to Root'.")
        else:
            r.add(FAIL, f"www ({scheme})", f"answers {st}" if st else b3[:100])

    # certificates (the main name and www)
    for name in (host, "www." + host):
        try:
            ctx = ssl.create_default_context()
            ctx.minimum_version = ssl.TLSVersion.TLSv1_2   # only what loopy's visitors may use; an older server fails here
            with socket.create_connection((name, 443), timeout=15) as s, ctx.wrap_socket(s, server_hostname=name) as tls:
                cert, ver = tls.getpeercert(), tls.version()
            left = (datetime.datetime.strptime(cert["notAfter"], "%b %d %H:%M:%S %Y %Z").replace(tzinfo=datetime.timezone.utc) - datetime.datetime.now(datetime.timezone.utc)).days
            names = [v for k, v in cert.get("subjectAltName", ()) if k == "DNS"]
            issuer = dict(x[0] for x in cert["issuer"]).get("organizationName", "?")
            r.add(PASS if left > 14 else FAIL, f"Certificate for {name}", f"valid for the name, {left} days left, issued by {issuer}; names {', '.join(names)}")
            r.add(PASS if ver in ("TLSv1.3", "TLSv1.2") else FAIL, f"TLS version for {name}", ver)
        except Exception as e:
            r.add(FAIL if name == host else WARN, f"Certificate for {name}", f"{type(e).__name__}: {e}")
    r.add(INFO, "Owner click: Minimum TLS version", "Cloudflare dashboard, SSL/TLS, Edge Certificates, Minimum TLS Version: 1.2. Also 'Always Use HTTPS' on. This tool cannot read them.")

    # mixed content, outside loads and anything Cloudflare adds to the pages (a changed page no longer matches its hash in sw.js)
    pages = ["/", "/guide/", "/guide/de/", "/math/plus-minus/", "/progress/", "/privacy/"]
    bad, added = [], []
    for p in pages:
        st, _, b = get(site + p)
        if st != 200:
            bad.append(f"{p} answered {st}")
            continue
        for m in re.finditer(r"""(?:src|href|action|poster|data-src)\s*=\s*["'](http://[^"']+)""", b):
            bad.append(f"{p} loads {m.group(1)[:80]}")
        for m in re.finditer(r"""<(?:script|img|iframe|link[^>]*rel=["']stylesheet["'])[^>]*(?:src|href)\s*=\s*["'](https://[^"']+)""", b):
            if urllib.parse.urlparse(m.group(1)).hostname not in (host, "static.cloudflareinsights.com"):   # the beacon is reported on its own line below
                bad.append(f"{p} loads {m.group(1)[:80]} from another host")
        for what in added_by_cloudflare(b):
            if what not in added:
                added.append(what)
    r.add(PASS if not bad else FAIL, "No mixed content, no outside loads", f"{len(pages)} pages read" if not bad else "; ".join(bad[:6]))
    r.add(PASS if not added else FAIL, "Cloudflare adds nothing to the pages",
          "the pages are the files the build made" if not added else
          "Cloudflare put " + " and ".join(added) + " into the pages. The page policy blocks it, so nothing is sent, but the page no longer matches its hash in sw.js and every visit asks for it twice. "
          "Owner click: Cloudflare, Workers & Pages, loopy, Metrics, Web Analytics, turn off (and Analytics & Logs, Web Analytics, loopykids.de: delete the site if listed). The repo also sends Cache-Control: no-transform (tools/cloudflare/_headers), which stops the automatic add.")
    # The newsletter's unsubscribe link points at loopykids.de/g/bye, a Worker route on this name (sync/README.md).
    st, hb, bb = get(f"{site}/g/bye?m=x&t=x&l=en")
    ok = st == 400 and "default-src 'none'" in hb.get("content-security-policy", "")
    r.add(PASS if ok else FAIL, "Unsubscribe link reaches the Worker", "loopykids.de/g/bye answers from the Worker with its own strict policy" if ok else f"answers {st} from the site, not the Worker: add the route loopykids.de/g/bye* to the Worker loopy-sync (Cloudflare, Workers & Routes). Until then every unsubscribe link in a news mail is dead.")

    # service worker
    st, hs, bs = get(site + "/sw.js")
    if st != 200:
        r.add(FAIL, "sw.js", f"answers {st}")
        return
    cc = hs.get("cache-control", "")
    age = re.search(r"max-age=(\d+)", cc)
    secs = int(age.group(1)) if age else None
    nocache = "no-cache" in cc or "no-store" in cc
    # A browser fetches the service worker script past its HTTP cache whatever this says, and loopy's own helper asks for its
    # files with cache: "reload". So Cloudflare Pages' default of 4 hours (14400) only slows a browser that has no helper: a warning.
    # An hour or less, or no-cache or no-store, passes. Any other value, and a day or more always, fails.
    if nocache or secs is None or secs <= 3600:
        level, note = PASS, ""
    elif secs == 14400:
        level, note = WARN, " (Cloudflare Pages' own default, added to ours; harmless for devices with the offline helper)"
    else:
        level, note = FAIL, " (long enough to hold an old sw.js)" if secs >= 86400 else " (not what Cloudflare Pages or loopy sets)"
    r.add(level, "sw.js is not cached for long", f"Cache-Control: {cc or '(none)'}{note}")
    r.add(PASS if "javascript" in hs.get("content-type", "") else FAIL, "sw.js content type", hs.get("content-type", "missing"))
    r.add(PASS if "service-worker-allowed" not in hs else WARN, "sw.js scope", "no Service-Worker-Allowed header: its scope is its own folder, the site root" if "service-worker-allowed" not in hs else "Service-Worker-Allowed: " + hs["service-worker-allowed"])
    if repo_sw is not None:
        r.add(PASS if bs == repo_sw else INFO, "sw.js is this commit's", "same bytes" if bs == repo_sw else "differs from this checkout (the live site is another version; normal after a merge that has not deployed yet)")
    m = re.search(r"FILES\s*=\s*(\{.*?\})\s*;", bs, re.S)
    if not m:
        r.add(FAIL, "Saved files match their hash", "FILES not found in sw.js")
        return
    files = json.loads(m.group(1))
    def one(item):
        f, want = item
        st, data = get_bytes(site + "/" + f)
        got = hashlib.sha256(data).hexdigest()[:10] if st == 200 else f"status {st}"
        if got != want and st == 200:
            # Is the Web Analytics script the only difference? Take it out and look again.
            clean = BEACON.sub(b"", data)
            if clean != data and hashlib.sha256(clean).hexdigest()[:10] == want:
                return f, want, "beacon"
        return f, want, got
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        results = list(ex.map(one, files.items()))
    wrong = [(f, w, g) for f, w, g in results if w != g]
    beacon = [f for f, w, g in wrong if g == "beacon"]
    other = [(f, w, g) for f, w, g in wrong if g != "beacon"]
    if wrong:
        why = f"{len(beacon)} pages match once the Cloudflare Web Analytics script is taken out" if beacon else ""
        if other:
            why += ("; " if why else "") + f"{len(other)} differ for another reason, e.g. " + ", ".join(f"{f} (want {w}, got {g})" for f, w, g in other[:4])
            why += "; " + first_difference(site, other[0][0])
        r.add(FAIL, "Every file sw.js saves is served byte for byte", f"{len(wrong)} of {len(files)} differ: {why}")
    else:
        r.add(PASS, "Every file sw.js saves is served byte for byte", f"{len(files)} files checked against the hash in sw.js (what Cloudflare sends is what the build made)")


def check_security_txt(site, r):
    url = site + "/.well-known/security.txt"
    st, h, body = get(url)
    if st != 200:
        r.add(FAIL, "security.txt", f"{url} answers {st}")
        return
    r.add(PASS if h.get("content-type", "").startswith("text/plain") else WARN, "security.txt content type", h.get("content-type", "missing"))
    path = ROOT / ".well-known" / "security.txt"
    repo = path.read_text(encoding="utf-8") if path.is_file() else None
    for lv, name, detail in security_txt(body, url, repo_text=repo):
        r.add(lv, name, detail)


def check_pages_dev(host, r):
    st, h, _ = get(f"https://{host}/")
    if st != 200:
        r.add(WARN, "pages.dev address", f"https://{host}/ answers {st}")
        return
    r.add(PASS if "noindex" in h.get("x-robots-tag", "") else FAIL, "pages.dev is kept out of search", "X-Robots-Tag: " + h.get("x-robots-tag", "missing"))
    r.add(PASS if "frame-ancestors" in h.get("content-security-policy", "") else FAIL, "pages.dev has the same headers", h.get("content-security-policy", "missing"))
    r.add(INFO, "Owner click: preview addresses", "Previews (<id>.<project>.pages.dev) are public by default. Cloudflare dashboard, Workers & Pages, loopy, Settings, General, 'Enable Cloudflare Access' under Preview access, if you want them private. They get the same _headers and are refused by the sync Worker (CORS), so they are not a way round the checks.")


def check_worker(worker, r, pages_dev=None):
    cfg = wrangler_origins(ROOT / "sync" / "wrangler.toml")
    origins, homes = cfg["ORIGINS"], cfg["HOMES"]
    expected = {"https://amalrajvinoth.github.io", "https://loopykids.de"}
    r.add(PASS if set(origins) == expected else FAIL, "ORIGINS is exactly the two addresses", ", ".join(origins))
    home_origins = {"{0.scheme}://{0.netloc}".format(urllib.parse.urlparse(x)) for x in homes}
    r.add(PASS if home_origins <= set(origins) else FAIL, "HOMES points only at those addresses", ", ".join(homes))
    r.add(PASS if len(cfg["ratelimits"]) >= 4 else FAIL, "Rate limits in wrangler.toml", ", ".join(cfg["ratelimits"]) or "none")
    r.add(INFO, "Owner click: rate limit for the new address",
          "The Worker's own limit counts per caller address and works on every address. A zone rule in Cloudflare (Security, WAF, Rate limiting rules) only sees traffic that goes through the loopykids.de zone, which is only the route loopykids.de/g/bye*. The sync calls go to workers.dev, which a zone rule cannot reach (it would need the Worker on a name of its own, such as sync.loopykids.de). Nothing to do unless the free Worker allowance of 100,000 requests a day is ever used up by a flood.")
    for o in origins:
        st, h, _ = get(worker + "/stats", headers={"Origin": o})
        lv, n, d = cors_rows(o, st, h.get("access-control-allow-origin"), o, True)
        r.add(lv, n, d)
    nope = ["https://evil.example", "https://loopykids.de.evil.example", "https://evilloopykids.de", "http://loopykids.de", "https://www.loopykids.de",
            "https://amalrajvinoth.github.io.evil.example", "https://other.github.io", "null"]
    if pages_dev:   # the project's own pages.dev address shows the same pages but is not one of the two addresses
        nope += [f"https://{pages_dev}", f"https://preview.{pages_dev}"]
    for o in nope:
        st, h, _ = get(worker + "/stats", headers={"Origin": o})
        lv, n, d = cors_rows(o, st, h.get("access-control-allow-origin"), o, False)
        r.add(lv, n, d)
    st, h, _ = get(worker + "/stats")
    r.add(PASS if h.get("x-content-type-options") == "nosniff" and "no-store" in h.get("cache-control", "") else FAIL, "Worker answers are not cached or sniffed", f"Cache-Control {h.get('cache-control')}, nosniff {h.get('x-content-type-options')}")
    # The sign-in start must refuse a link from anywhere but loopy's own pages. Only the refused paths are asked.
    key = "A" * 43
    for ref in ("https://evil.example/", ""):
        st, h, _ = get(f"{worker}/auth/google/start?c={key}&r=https://loopykids.de/&l=en", headers={"Referer": ref} if ref else {})
        loc = h.get("location", "")
        ok = st == 302 and "#signin=" in loc and "accounts.google.com" not in loc and "set-cookie" not in h
        r.add(PASS if ok else FAIL, f"Sign-in start refuses a link from {ref or 'no Referer'}", f"answers {st}, Location {loc[:80]}")
    st, h, _ = get(f"{worker}/auth/google/start?c=bad&r=https://loopykids.de/&l=en", headers={"Referer": "https://loopykids.de/"})
    r.add(PASS if st in (400, 302) and "accounts.google.com" not in h.get("location", "") else FAIL, "Sign-in start refuses a bad challenge", f"answers {st}")
    st, h, _ = get(f"{worker}/auth/google/start?c={key}&r=https://evil.example/&l=en", headers={"Referer": "https://loopykids.de/"})
    r.add(PASS if st in (400, 302) and "evil.example" not in h.get("location", "") else FAIL, "Sign-in start never returns to an unlisted address", f"answers {st}, Location {h.get('location', '')[:80]}")


def check_dns(domain, r):
    ns = doh(domain, "NS")
    if ns is None:
        r.add(WARN, "DNS", "the public DNS-over-HTTPS service did not answer; skipped")
        return
    nsv = answers(ns, "NS")
    r.add(PASS if nsv and all(x.rstrip(".").endswith(".ns.cloudflare.com") for x in nsv) else WARN, "Name servers", ", ".join(nsv) or "none")
    r.add(PASS if ns.get("AD") else WARN, "DNSSEC", "the answer is signed and checked" if ns.get("AD") else "not signed. Cloudflare dashboard, DNS, Settings, DNSSEC: turn on, then copy the DS record to Porkbun (domain, DNSSEC). Cloudflare shows both steps.")
    a, aaaa = answers(doh(domain, "A"), "A"), answers(doh(domain, "AAAA"), "AAAA")
    bad = [x for x in a if x in GITHUB_PAGES_A] + [x for x in aaaa if x.lower().startswith("2606:50c0")]
    r.add(PASS if not bad else FAIL, "Main name does not point at GitHub Pages", ", ".join(a + aaaa) or "no A record" if not bad else "points at GitHub Pages: " + ", ".join(bad))
    caa = answers(doh(domain, "CAA"), "CAA")
    r.add(INFO, "CAA", ", ".join(caa) if caa else "none (any certificate authority may issue; Cloudflare's own are used. Optional: add CAA records for letsencrypt.org, pki.goog, digicert.com, ssl.com)")
    mx = answers(doh(domain, "MX"), "MX")
    txt = txt_value(answers(doh(domain, "TXT"), "TXT"))
    spf = [t for t in txt if t.lower().startswith("v=spf1")]
    r.add(INFO, "Main name: mail records", f"MX {mx or 'none'}; TXT {[x[:60] for x in txt] or 'none'}. Mail to the main name goes through the registrar's forwarding if MX names porkbun.com: confirm that is wanted.")
    r.add(PASS if len(spf) <= 1 else FAIL, "At most one SPF record on the main name", f"{len(spf)} found" + ("" if len(spf) <= 1 else ": two SPF records make SPF fail"))
    # A wildcard answers for any name. Ask for one nobody made up.
    probe = "zz-loopy-check-7f3a." + domain
    wild = {}
    for typ in ("CNAME", "A", "TXT"):
        vals = answers(doh(probe, typ), typ)
        if vals:
            wild[typ] = vals
    if wild:
        r.add(WARN, "Wildcard record", f"any name under {domain} answers: " + "; ".join(f"{k} {', '.join(v)}" for k, v in wild.items())
              + ". Every made-up name (login.loopykids.de) resolves to it. A leftover from Porkbun's defaults? Owner click: Cloudflare, DNS, Records: delete the record named * if nothing needs it. Then the subdomain list below is real, and includeSubDomains for HSTS becomes safe.")
    else:
        r.add(PASS, "No wildcard record", "a made-up name does not resolve")
    found = {}
    for n in NAMES:
        fq = f"{n}.{domain}"
        for typ in ("CNAME", "A", "TXT", "MX"):
            vals = answers(doh(fq, typ), typ)
            if vals and set(vals) != set(wild.get(typ, [])):
                found.setdefault(n, []).append((typ, vals))
    for n, recs in sorted(found.items()):
        fq = f"{n}.{domain}"
        for typ, vals in recs:
            shown = ", ".join(v[:70] for v in txt_value(vals)) if typ == "TXT" else ", ".join(vals)
            r.add(INFO, f"Record {fq} {typ}", shown)
        for typ, vals in recs:
            if typ == "CNAME":
                target = vals[0].rstrip(".")
                j = doh(target, "A")
                if j is not None and j.get("Status") == 3:
                    r.add(FAIL, f"{fq} is a dangling CNAME", f"points at {target}, which does not exist: anyone who can register that name takes over {fq}")
                elif any(target.endswith(x) for x in TAKEOVER):
                    r.add(WARN, f"{fq} points at a takeover-prone host", target)
                else:
                    r.add(PASS, f"{fq} CNAME target exists", target)
    dmarc = [t for t in txt_value(answers(doh("_dmarc." + domain, "TXT"), "TXT")) if t.lower().startswith("v=dmarc1")]
    if not dmarc:
        r.add(WARN, "DMARC", "no _dmarc record. Add TXT _dmarc: v=DMARC1; p=none; rua=mailto:<an address of yours>. Start with p=none, move to quarantine when the reports are clean.")
    else:
        pol = re.search(r"\bp=(\w+)", dmarc[0])
        r.add(PASS if pol and pol.group(1) != "none" else WARN, "DMARC", dmarc[0][:120] + ("" if pol and pol.group(1) != "none" else " (p=none only watches; move to quarantine once the reports are clean)"))
    dkim = [t for t in txt_value(answers(doh("resend._domainkey." + domain, "TXT"), "TXT")) if "p=" in t]
    r.add(PASS if dkim else WARN, "DKIM (Resend)", "public key found at resend._domainkey" if dkim else "no TXT at resend._domainkey. Resend, Domains, loopykids.de shows the record it expects.")
    r.add(INFO, "Owner click: the full record list", "This tool can only ask for names it knows. Cloudflare dashboard, DNS, Records: look for any record you do not recognise, any CNAME to a service you no longer use, and any A record that is not Cloudflare's. Porkbun, Domain, Authoritative name servers must be the two Cloudflare ones.")


def self_test():
    ok = True
    def eq(got, want, what):
        nonlocal ok
        if got != want:
            ok = False
            print(f"self-test FAILED, {what}: got {got!r}, want {want!r}")
    eq(hsts("max-age=31536000")[0], PASS, "hsts a year")
    eq(hsts("max-age=3600")[0], FAIL, "hsts short")
    eq(hsts("max-age=20000000")[0], WARN, "hsts under a year")
    eq(hsts(None)[0], FAIL, "hsts none")
    eq(frame_policy({"content-security-policy": "frame-ancestors 'self'"})[0], PASS, "frame self")
    eq(frame_policy({"content-security-policy": "frame-ancestors *"})[0], FAIL, "frame star")
    eq(frame_policy({"content-security-policy": "default-src 'self'"})[0], FAIL, "frame missing")
    r = Report()
    header_rows({"strict-transport-security": "max-age=31536000", "content-security-policy": "frame-ancestors 'self'", "x-frame-options": "SAMEORIGIN",
                 "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
                 "permissions-policy": "camera=(), microphone=(), geolocation=()"}, r)
    eq([x[0] for x in r.rows], [PASS] * 6, "all headers fine")
    r = Report()
    header_rows({}, r)
    eq([x[0] for x in r.rows], [FAIL] * 6, "no headers")
    now = datetime.datetime(2026, 12, 6, tzinfo=datetime.timezone.utc)
    good = "Contact: https://example.org/report\nExpires: 2027-10-15T00:00:00.000Z\n"
    eq([x[0] for x in security_txt(good, "https://x/.well-known/security.txt", now)], [PASS, PASS, INFO], "security.txt good")
    eq(security_txt("Contact: https://a\nExpires: 2026-12-10T00:00:00Z\n", "u", now)[1][0], WARN, "security.txt expiring")
    eq(security_txt("Contact: https://a\nExpires: 2026-01-01T00:00:00Z\n", "u", now)[1][0], FAIL, "security.txt expired")
    eq(security_txt("Expires: 2027-10-15T00:00:00Z\n", "u", now)[0][0], FAIL, "security.txt no contact")
    eq(cors_rows("a", 200, "https://a", "https://a", True)[0], PASS, "cors echo")
    eq(cors_rows("a", 200, "*", "https://a", False)[0], FAIL, "cors star")
    eq(cors_rows("a", 200, None, "https://a", False)[0], PASS, "cors none")
    page = b"<script>a</script>\n</body>\n"
    injected = b"<script>a</script>\n<script type=\"module\" src=\"https://static.cloudflareinsights.com/beacon.min.js/v1\" data-cf-beacon='{\"r\":1}' crossorigin=\"anonymous\"></script>\n</body>\n"
    eq(BEACON.sub(b"", injected), page, "beacon taken out")
    eq(added_by_cloudflare("<html><body></body></html>"), [], "clean page")
    eq(added_by_cloudflare("<script src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{}'></script>"), ["the Web Analytics beacon"], "beacon")
    eq(len(added_by_cloudflare("<script src='/cdn-cgi/scripts/x/email-decode.min.js'></script>")), 1, "cdn-cgi")
    eq(txt_value(['"v=spf1 " "include:x ~all"']), ["v=spf1 include:x ~all"], "txt joined")
    w = wrangler_origins(ROOT / "sync" / "wrangler.toml")
    eq(sorted(w["ORIGINS"]), ["https://amalrajvinoth.github.io", "https://loopykids.de"], "wrangler origins")
    print("self-test " + ("passed" if ok else "FAILED"))
    return 0 if ok else 1


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--site", help="the main address, like https://loopykids.de")
    ap.add_argument("--worker", help="the Family sync Worker's address")
    ap.add_argument("--pages-dev", help="the project's pages.dev host")
    ap.add_argument("--no-dns", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args(argv[1:])
    if a.self_test:
        return self_test()
    if not a.site:
        ap.error("--site is needed")
    site = a.site.rstrip("/")
    domain = urllib.parse.urlparse(site).hostname
    reports = []
    r = Report()
    sw = ROOT / "sw.js"
    check_site(site, r, sw.read_text(encoding="utf-8") if sw.is_file() else None)
    check_security_txt(site, r)
    reports.append((f"The site: {site}", r))
    if a.pages_dev:
        r = Report()
        check_pages_dev(a.pages_dev, r)
        reports.append((f"The pages.dev address: {a.pages_dev}", r))
    if a.worker:
        r = Report()
        check_worker(a.worker, r, a.pages_dev)
        reports.append((f"Family sync Worker: {a.worker}", r))
    if not a.no_dns:
        r = Report()
        check_dns(domain, r)
        reports.append((f"DNS and mail records: {domain}", r))
    failed = False
    md = []
    for title, rep in reports:
        print(f"\n== {title}\n{rep.text()}")
        md.append(rep.markdown(title))
        failed = failed or rep.failed()
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write("\n\n".join(md) + "\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
