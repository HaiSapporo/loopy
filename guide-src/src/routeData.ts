// Each guide page tells search engines its one address and its other language (tools/seo.py lists the same
// pages in sitemap.xml). The address is always loopykids.de/guide/..., also on the github.io copy and in the
// Cloudflare copy, so only one address counts. Plain tags: nothing is loaded from there.
import { getCollection } from "astro:content";
import { defineRouteMiddleware } from "@astrojs/starlight/route-data";

const SITE = "https://loopykids.de/guide/";
const url = (slug: string) => SITE + slug + (slug ? "/" : "");
const slugOf = (id: string) => id.replace(/(^|\/)index$/, "").replace(/^index$/, "");
let known: Set<string> | undefined;

export const onRequest = defineRouteMiddleware(async (context, next) => {
  const route = context.locals.starlightRoute;
  if (route.id !== "404") {
    known ??= new Set((await getCollection("docs")).filter((e) => !e.data.draft).map((e) => slugOf(e.id)));
    const slug = slugOf(route.id);
    const german = slug === "de" || slug.startsWith("de/");
    const english = german ? (slug === "de" ? "" : slug.slice(3)) : slug;
    const germanSlug = english ? "de/" + english : "de";
    // A German page that is only the English one shown instead (no German file) belongs to the English address.
    route.head.push({ tag: "link", attrs: { rel: "canonical", href: url(german && known.has(germanSlug) ? germanSlug : english) } });
    if (known.has(english) && known.has(germanSlug)) {
      route.head.push(
        { tag: "link", attrs: { rel: "alternate", hreflang: "en", href: url(english) } },
        { tag: "link", attrs: { rel: "alternate", hreflang: "de", href: url(germanSlug) } },
        { tag: "link", attrs: { rel: "alternate", hreflang: "x-default", href: url(english) } },
      );
    }
  }
  await next();
});
