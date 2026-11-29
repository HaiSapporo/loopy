# Security

Thank you for helping keep Loopy and the kids who use it safe.

## How to report a problem

**Please do not report security problems in public issues or discussions.**

Report them privately here:
https://github.com/amalrajvinoth/loopy/security/advisories/new

Only the owner can see your report. Please tell us:

- What the problem is
- Where it is (which page or file)
- How to see it happen, step by step

We aim to reply within 7 days. We will tell you when it is fixed, and thank you by name if you want.

## What Loopy does to stay safe

- **No personal data.** Children never need an account. No ads, no tracking, no analytics. Stars and settings stay in the browser on your device. The one thing a grown-up can give is their own email, under Grown-ups in Settings: typed and saved, or checked by signing in with Google (see below). Both are optional and only by a tap.
- **No third parties.** Fonts and all files are served from the Loopy site itself. While a child plays, the page sends data nowhere. The exceptions are the locked Family sync copy on a device where a grown-up turned it on, and the optional grown-up sign-in, which sends the browser to Google's own page (loopy's pages still load nothing from Google). Both are below.
- **Content Security Policy.** Every page tells the browser to only load files from Loopy, to never send data to other sites, and to never submit forms. Each page also allows only its own code to run, by a fingerprint (hash), so injected scripts or styles are blocked. Scripts may only fetch Loopy's own files (`connect-src 'self'`): "Report a problem" reads the fonts and `sw.js` to make its picture and version line. `python3 tools/csp.py` keeps the fingerprints up to date, and a GitHub check fails if they are not.
- **Family sync is locked and off by default.** Family sync (`src/loopy-sync.js`, server in `sync/`) is the one thing that sends data, and only on a device where a grown-up turned it on. Before anything leaves the device it is locked (AES-GCM) with a key made from the 16-letter family code (PBKDF2, 200,000 rounds). The server only keeps that locked copy and cannot read it: it never sees the code or the key. Writing needs a second key from the same code, and the server keeps only a hash of it. The page policy allows this one server address (`Loopy.syncHost`, `loopy-sync.loopy-1e2.workers.dev`) and no other. With sync off and no sign-in waiting, `loopy-sync.js` is never loaded and nothing is sent (`tools/e2e/sync.mjs` checks this); while a sign-in is waiting for its answer, it loads even with Family sync off.
- **One address is slowed down.** The sync server answers `429` after 60 requests a minute from one address. Stay in touch allows 6 a minute. This is Cloudflare's rate-limiting binding (`sync/wrangler.toml`). A family's devices never reach that. A flood from one address is cut to those few requests a minute. It cannot run the databases hot or fill the mailing list quickly. The requests under the limit still reach them. If the binding is missing or fails, the Worker lets everything through. So this slows a flood rather than stopping it. The check runs inside the Worker, so a flood can still use up the free plan's daily Worker requests. A rule in front of the Worker needs a domain of its own, which is planned. A device that gets `429` for a family copy keeps everything and tries again later. Turn off everywhere keeps the family code until the server confirms the copy is deleted. (Security review, 21 November 2026.)
- **Stay in touch is opt-in and separate.** A grown-up's email (`POST /g` on the same server) is kept in its own D1 database in the EU with only the language and the time. The device keeps a random remove key and the server only its hash. So only that device can delete the row. The owner can delete rows by hand. Emails are deleted after 2 years. The nightly `stats` row holds counts only. The privacy note (`privacy/`) says all this in plain words.
- **Sign in with Google is optional and runs on the Worker.** A grown-up can sign in so their email is checked (`sync/auth.js`, `/auth/*`). The Worker does the whole OpenID Connect flow: no page loads anything from Google, the page policy and `connect-src` are unchanged, and `check_external.py` needs no exception. The page keeps a secret `v` and sends only its SHA-256 to `/auth/<provider>/start`; the return carries only a status word (`#signin=done`; `taken` when the same Google email already belongs to an account with another Google account, which changes nothing), never a secret, and `POST /auth/session {v}` trades `v` for a session, once. A short `__Host-signin` cookie (HttpOnly, Secure, SameSite=Lax, 10 minutes) set at start and required at the callback ties the way back to the browser that began. A start link made by someone else (login CSRF: the attacker keeps `v`, the parent signs in, the attacker trades `v`) is refused because `/start` needs a `Referer` whose origin is one of `ORIGINS`: loopy's home page sends it (`strict-origin-when-cross-origin`), a link from a mail or another site does not, and is sent home with `#signin=from`, with no row and no cookie. This stops links made by other people, not scripts: browser storage is per origin, so every page on `https://amalrajvinoth.github.io` (every Pages repo of this account) can read `loopy.account` and passes the `Referer` check. An open redirect or XSS in any other Pages repo of this account would bring the login CSRF back, so keep no other Pages repo with user content or open redirects on this account until loopy has its own domain (each domain then gets its own storage). `/start` writes a row before anyone has proved who they are, so it has its own limit of 6 a minute per address (many addresses can still add up). A browser or add-on that strips the `Referer` blocks the Google button (the typed email still works). `r` must equal an entry of `HOMES`, so there is no open redirect. The ID token comes straight from Google's token endpoint over TLS, and `iss`, `aud`, `azp`, `exp`, `nonce` and `email_verified` are checked. Tokens are never stored or logged; the Worker keeps a hash of the session. The client secret is the Worker secret `GOOGLE_CLIENT_SECRET`, never in the repo or the page. No route takes an email, so nothing tests whether an email is on the list. Sessions last 90 days, accounts 2 years after the last sign-in, and **Delete my account** removes the account, its sign-ins and the typed-email row with the same address. The device keeps the session in `loopy.account`, which any script on the same origin could read, as it can `loopy.sync`; that includes every page of every Pages repo of this account, and the move to its own domain fixes that. (Added 28 November 2026.)
- **No outside code.** Loopy uses no libraries or packages, so there are no supply-chain risks to patch.
- **Tools are pinned and updates wait.** The pages use no packages. The tools that build and check loopy do: the minifier, the type checker, the guide builder, the browser tests and wrangler. Each is pinned by a lock file and installed without its install scripts. Dependabot proposes an update only 7 days after its release. A bad release that gets pulled in those days never reaches loopy. Only patch and minor updates merge by themselves; a major version waits for the owner. (Security review, 21 November 2026.)
- **Safe text handling.** Game text is added with `textContent`, not as HTML, so pasted codes cannot run scripts.
- **Checked saved data.** Settings and stars read from the browser are checked before use. A stars code is only accepted if it is short, well formed, and unpacks to a small size. Every value in it is checked the same way as saved data: known games, real dates, sane numbers and short texts. Anything else is dropped. Nothing in a code is ever run. Child names are plain text, at most 12 letters, and pictures come from a fixed list.
- **Automatic checks.** Every push and pull request runs `tools/csp.py --check` and `tools/check_external.py` on GitHub. The action they use is pinned to an exact version, and Dependabot proposes updates to it.
- **security.txt.** Security researchers can find how to reach us at `/.well-known/security.txt`, the standard place.
- **HTTPS only.** GitHub Pages serves the site over HTTPS.
- **Reviewed changes.** Changes to `main` go through a pull request reviewed by the owner.

## Known limits

- GitHub Pages cannot send HTTP headers, so the policy lives in a `<meta>` tag. That covers everything except `frame-ancestors`, so another site could show Loopy inside a frame. Loopy has no logins or forms, so there is nothing to steal that way.
- Each game's code sits inside its own page. That is why the policy allows it by fingerprint rather than by file.

## Supported versions

Only the live site (the `main` branch) is supported.
