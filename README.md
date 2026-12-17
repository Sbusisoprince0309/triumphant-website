# Triumphant Geotechnical and Engineering — website

A static site (plain HTML, CSS and JavaScript, no build step), ready for Netlify.

```
index.html            Home
expertise/index.html  Expertise (10 services)
about/index.html      About + leadership
contact/index.html    Contact + enquiry form
privacy/index.html    Privacy Policy (POPIA)
terms/index.html      Terms of Use
404.html              Not-found page
assets/css/base.css   Self-hosted fonts + layout helper classes (loads first)
assets/css/site.css   All other styles
assets/js/site.js     Menu, scroll reveals, parallax, forms, follow-up popup
assets/fonts/         Self-hosted fonts (SIL Open Font Licence, licences included)
assets/img/           Photos (JPG + WebP, desktop and mobile sizes)
netlify/edge-functions/form-guard.js   Server-side checks + rate limit for form submissions
netlify.toml          Netlify settings and security headers
.well-known/security.txt  How to report a security problem
SECURITY.md           Security report, monitoring and incident checklist
```

## Security rules for editing

- **No inline code.** The Content Security Policy blocks `style="..."`, `<script>...</script>`, `onclick=` and similar. Put styles in a CSS file (or a class in `base.css`) and scripts in `site.js`.
- **No third-party scripts, fonts or embeds.** Anything loaded from another website is blocked. Adding one (analytics, chat widget, map embed) means deliberately changing the CSP in `netlify.toml`. Think twice.
- **Don't use `innerHTML`.** Trusted Types blocks it. Build elements with `createElement` and `textContent`.
- **Adding a form field** means adding it to `FORMS` in `netlify/edge-functions/form-guard.js` too, or submissions will be rejected.
- See `SECURITY.md` for the full report.

## Deploy (GitHub → Netlify)

1. Create a new GitHub repo, for example `triumphant-website`, and push this folder to it.
2. In Netlify, go to **Add new site → Import an existing project**, then pick the repo.
3. Leave the build command empty and set the publish directory to `.` (netlify.toml already sets this).
4. Deploy.

## Forms (do this after the first deploy)

Netlify finds both forms automatically when it deploys:

- **enquiry**: the project enquiry form on Contact.
- **follow-up**: the email popup.

To get every submission sent to email:
**Site configuration → Forms → Form notifications → Add notification → Email notification**
- Event: *New form submission*
- Form: *Any form* (or add one notification for each form)
- Email: `thokozani7@gmail.com`

Submissions also appear under **Forms** in the Netlify dashboard. Spam is filtered by a hidden honeypot field.

**Check after deploying:** send one test enquiry and one popup email, and confirm both arrive.

## Pre-launch privacy

`netlify.toml` sends `X-Robots-Tag: noindex, nofollow` so search engines don't list the site while it's private. **Delete that line on launch day.**

## Custom domain

**Domain management → Add a domain**, then follow Netlify's DNS steps. HTTPS is set up automatically.

Once the domain is live:
- Add a `sitemap.xml` listing the six pages with the full domain, and add `Sitemap: https://YOURDOMAIN/sitemap.xml` to `robots.txt`.
- Add `<link rel="canonical">` and an `og:image` with full URLs to each page (optional, but it improves link previews).

## Still to add

- **Company registration number** (CIPC). The Companies Act requires it on the website. Add it to the footer line in each HTML file, next to "Est. 2016".
- **PAIA manual.** Every private body must have one. Once written, link it from the footer and the Privacy Policy.

## Behaviour notes

- **Follow-up popup:** opens 5 seconds after the visitor first scrolls. It never appears on the Contact page.
  - "Not now" hides it for the rest of that visit; it can come back on a later visit.
  - After someone sends their email, it never shows again on that browser.
- **Enquiry buttons:** buttons that say "Speak to an engineer" or "Send an enquiry" open Contact, scroll down to the form and put the cursor in the name field.
- **Reduced motion:** visitors who have reduced motion turned on in their device settings see no animation or parallax.
- **Editing text:** to change wording, edit the HTML file for that page. Every page repeats the header, footer and popup, so a change to any of those must be made in all seven HTML files.
