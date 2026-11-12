# ZeroLens Search and AI Discoverability Report

**Review date:** 6 November 2026  
**Domain reviewed:** `https://zerolens.in`  
**Scope:** Homepage, four static industry landing pages, crawler files, and Express fallback behavior.

## Summary

The project now publishes a root `robots.txt`, a sitemap that includes all five public marketing pages, and an `llms.txt` description for AI systems. The homepage has a crawlable no-JavaScript summary. The four static industry pages have clear titles and descriptions, one H1 each, canonical URLs, social card image text, visible breadcrumbs, and matching FAQ content and structured data.

I also removed hidden keyword paragraphs and claims that were not supported by evidence in the site, including a hard-coded 4.8/120 review rating, “first” claims, free-trial schema offers, speed guarantees, and savings/conversion figures. Unknown application URLs now return HTTP 404 with `noindex` rather than the SPA shell.

This work improves crawl access and page clarity. It cannot guarantee a search position, an AI answer citation, or a particular indexing date.

## Checklist from the image

| Item | Result |
|---|---|
| Server-side rendering | The industry landing pages are server-delivered static HTML. The homepage includes descriptive HTML inside `<noscript>` for crawlers that do not execute JavaScript. The interactive application remains a client-rendered React app; full React SSR is not implemented. |
| Generate `sitemap.xml` | Done. Lists `/`, `/food`, `/fashion`, `/real-estate`, and `/cinema`. Stale `lastmod` dates were removed. |
| Submit to Search Console | Not submitted. This requires a verified Google Search Console property. The sitemap is declared in `robots.txt`; submit `https://zerolens.in/sitemap.xml` in the Sitemaps report and inspect the five URLs in URL Inspection after deployment. Google says sitemap submission is a discovery hint and does not guarantee indexing. |
| Unblock Googlebot | `robots.txt` allows all paths by default and explicitly allows `OAI-SearchBot`. Googlebot is covered by the wildcard rule. `GPTBot` is separately disallowed because OpenAI documents it as a training crawler distinct from Search. CDN, firewall, authentication, and rate-limit behavior still needs a live check. |
| Noindex tags | No `noindex` directive is present on the five canonical public pages. Unknown 404 responses intentionally use `noindex, nofollow`. |
| Redirect chains | Industry pages are served before generic static routing so their slash and non-slash paths receive the same page response. The live `www` versus apex redirect policy could not be checked from this workspace. |
| Canonical tags | Present on the homepage and each industry page, all pointing to `https://zerolens.in`. |
| 404s | Unknown non-API app paths now return an actual 404 page and `X-Robots-Tag: noindex, nofollow`; known client routes continue to receive the app shell. |
| Meta descriptions | Present and rewritten to describe the service and page topic in plain language. |
| One H1 per page | Confirmed in the five reviewed HTML entry pages. |
| FAQ schema | Visible, page-specific FAQs and matching `FAQPage` JSON-LD added to each industry landing page. This does not guarantee a Google rich result. |
| Breadcrumbs | Visible breadcrumb navigation and `BreadcrumbList` structured data added to each industry page. |
| Link orphan pages | Homepage links to all four industry pages; each industry page links to the others and includes a Home breadcrumb. Legal/support links remain on the homepage. |
| Image alt text | Social card image alt text is present. The four static landing pages contain no inline `<img>` elements. A full audit of images/video posters inside the interactive studios remains separate work. |
| Images to WebP | Not applied globally. The reviewed static pages do not embed raster images; the shared social preview remains JPEG for broad preview compatibility. User uploads and in-app media require a separate asset pipeline audit. |
| Fix layout shift | The static SEO text is in `<noscript>`, so it does not flash and get replaced in JavaScript-enabled browsers. CLS still needs measurement in a browser session. |
| Load under 2 seconds | Not verified. A production build with the repository’s Vite config completes, but emits a warning for a 731 KB minified JS chunk (204 KB gzip); another studio chunk is 491 KB. No Lighthouse or live network measurement was available, so the 2-second target remains open. |
| AI content | Site copy was edited to remove hidden keyword lists and unsubstantiated statistics/claims. `llms.txt` now gives AI systems a concise product and public-page index. It is discovery guidance, not an indexing guarantee. |
| Author bio | Not added. This is a software product site rather than an author-led publication; I did not invent a person or credentials. |
| Forbes backlink | Not acquired. Editorial backlinks cannot be created by a code change; pursue legitimate press coverage and do not buy or fabricate links. |
| “Rank #1 by Friday” | Not promised. No developer can guarantee a specific ranking or deadline. |

## Files changed

- `index.html` — clearer title, description, social metadata and software schema; semantic no-JavaScript homepage summary.
- `.gitignore` — explicitly includes the crawler text files that were previously excluded by the repository-wide `*.txt` rule.
- `public/robots.txt` — permits crawling and declares the sitemap; explicitly permits ChatGPT Search’s crawler.
- `public/sitemap.xml` — lists the five public marketing URLs.
- `public/llms.txt` — concise ZeroLens and public-page summary for AI systems.
- `public/{food,fashion,cinema,real-estate}/index.html` — clearer copy, valid shared social image, breadcrumbs, FAQs, FAQ/Breadcrumb schema, removed unsupported claims and hidden keyword text.
- `server.js` — serves the four SEO pages consistently and gives unknown client-side paths a real 404 response.
- `src/components/landing/landingConstants.js` — removed unverified “world’s first,” fixed-time, and “infinite scale” hero claims.
- `src/components/pages/LandingPage.jsx`, `src/components/landing/components/{PipelineSection,StackSection,AnimatedStats}.jsx` — follow-up repair for the pasted console output: wired the shared `VCell` gallery into its callers and restored missing React, Framer Motion, video, poster, and `Reveal` imports.

## Validation performed

- Parsed every JSON-LD block in the five reviewed HTML pages as JSON.
- Confirmed one H1 and a canonical URL per page; each industry page has FAQ markup.
- Confirmed the sitemap contains the five intended URLs.
- `node --check server.js` and `node --check vite.config.js` passed.
- Vite production build completed using the imported repository Vite config and a temporary output directory. The build reports large-chunk warnings noted above.
- Targeted ESLint passed for the landing page and its extracted landing components.
- A fresh browser smoke test was unavailable: this sandbox denied binding a local Vite server port (`EACCES`).
- A direct HTTP request from the workspace to `zerolens.in` could not connect. A web lookup returned the homepage title but no readable body, so live response codes, headers, redirects, crawler firewall access and Core Web Vitals remain unverified.
- No automated test suite was run.

## Console follow-up

The pasted browser log showed `VCell is not defined` in the landing gallery. The component had been extracted to `PipelineSection.jsx` but was not imported by `LandingPage.jsx`; `StackSection.jsx` also used it without importing it. The split file was missing hooks and video-poster dependencies. `AnimatedStats.jsx` also lacked `Reveal` and `motion` imports. After wiring these dependencies, targeted lint and production build passed. A local browser confirmation could not be run because the sandbox refused the dev server's localhost bind.

## Owner actions after deploy

1. Deploy the code and verify `https://zerolens.in/robots.txt`, `https://zerolens.in/sitemap.xml`, and each listed URL return successful responses.
2. In Google Search Console, submit the sitemap and run Live URL Inspection for the homepage and four industry pages. Request indexing where eligible.
3. Check the chosen canonical host (`zerolens.in` or `www.zerolens.in`) and ensure the other host redirects directly to it in one hop.
4. Check hosting/CDN/WAF logs or bot testing for Googlebot and OAI-SearchBot; `robots.txt` cannot override a firewall block.
5. Run Lighthouse/PageSpeed against the deployed homepage and the application route. Reduce the large JS chunks and assess LCP, CLS and mobile load time before claiming the 2-second target.
6. Add substantive, original examples or case studies with permission and real evidence. Then consider legitimate press and partner coverage for earned backlinks.

## References

- [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots) — OAI-SearchBot controls discovery for ChatGPT Search; it is distinct from GPTBot.
- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) — sitemap submission is a hint, not an indexing guarantee.
- [Google Search Console URL Inspection](https://support.google.com/webmasters/answer/9012289) — use Live Test and Request indexing after deployment.
