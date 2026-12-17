# Security report: Triumphant Geotechnical and Engineering website

**Date:** 17 December 2026  **Scope:** this repository (static site plus Netlify configuration)
**Testing:** run locally against a copy served with the production headers. Nothing was tested against a live site or any third party.

No website can be made unhackable. This report describes the defences in place, how they were tested, and what still depends on settings outside the code.

---

## 1. What the site is (and isn't)

The site is static: plain HTML, CSS and JavaScript files, with no build step.

- **No backend code, database, login or admin area, file uploads, cookies, or analytics/tracking.**
- **No dependencies:** no npm packages and no third-party scripts.
- **The only server-side processing** is Netlify Forms (enquiry form and follow-up popup), plus the form guard described below.

Because of this, **SQL injection, broken authentication, session theft, vulnerable dependencies and exposed database credentials do not apply**. There are no such systems to attack. None were added, because the site doesn't need them.

---

## 2. Findings (most serious first)

| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | High | **No Content Security Policy.** Any script injected into the site (through a compromised file, a supply-chain attack or a browser-side bug) could run, read what people type into the forms, and send it anywhere. | **Fixed:** strict CSP and Trusted Types |
| 2 | High | **Third-party code on every page.** Fonts loaded from Google's servers on every visit. This trusts an outside party, shares every visitor's IP address with Google (a POPIA consideration), and prevents a strict CSP. | **Fixed:** fonts self-hosted (SIL Open Font Licence) |
| 3 | Medium | **No server-side form validation or rate limiting.** Forms were checked only in the browser, which an attacker can skip entirely. | **Fixed:** edge-function form guard |
| 4 | Medium | **No HSTS**, so a first visit over plain HTTP could be intercepted. | **Fixed:** HSTS header (1 year, includeSubDomains) |
| 5 | Medium | **About 150 inline `style=""` attributes**, which force a weaker CSP that also allows injected styles (usable for UI-redress attacks). | **Fixed:** moved to classes; the design is pixel-identical |
| 6 | Low | **HTML built from strings with `innerHTML`** in 5 places. All of it was escaped, so it wasn't exploitable, but it was fragile. | **Fixed:** DOM-only code, so Trusted Types can be enforced |
| 7 | Low | **No length limits on form fields.** | **Fixed:** `maxlength` in the browser, enforced again on the server |
| 8 | Low | **Weak frame protection** (`X-Frame-Options: SAMEORIGIN`). | **Fixed:** `frame-ancestors 'none'` plus `DENY` |
| 9 | Low | **No `security.txt`**, so researchers had no published way to report problems. | **Fixed:** `/.well-known/security.txt` |
| 10 | Info | **Business email shown in plain text** on the site, which invites scraped spam. | Accepted: it's needed for customers |
| 11 | Info | **Form exports opened in Excel could run formulas** (CSV injection) if a submission starts with `=`, `+`, `-` or `@`. | Open: see section 5 |

**Checked and clean:**
- No secrets, keys or passwords anywhere in the code or the git history.
- No `eval`, and no string-built code.
- Browser storage holds only two "popup seen" flags, **never form contents**.
- No tracking scripts.
- Error messages are generic and reveal nothing about the system.

---

## 3. Security controls implemented

### Browser side (`netlify.toml` headers)

| Header | Value / effect |
|---|---|
| Content-Security-Policy | `default-src 'none'`. Scripts, styles, fonts, images and network requests may come **only from this site**. No inline code, no `eval`. Forms may post only to this site. The site can't be framed. Plain-HTTP requests are upgraded to HTTPS. |
| Trusted Types (in CSP) | `require-trusted-types-for 'script'` with no policies allowed. The browser refuses every attempt to inject HTML or script through the DOM. |
| Strict-Transport-Security | `max-age=31536000; includeSubDomains`: browsers use HTTPS only, for a year. |
| X-Content-Type-Options | `nosniff` |
| X-Frame-Options | `DENY` (for older browsers; CSP `frame-ancestors 'none'` covers current ones) |
| Referrer-Policy | `strict-origin-when-cross-origin` |
| Permissions-Policy | Camera, microphone, location, payment, USB, sensors, ad topics and similar features are all switched off. |
| Cross-Origin-Opener-Policy / Resource-Policy | `same-origin`: isolates the site from other tabs and sites. |
| X-Robots-Tag | `noindex, nofollow`: **pre-launch only. Remove it on launch day.** |

### Server side (`netlify/edge-functions/form-guard.js`)

This runs on Netlify's servers for **every form submission**, before Netlify Forms stores it:

- **Rate limit:** 5 submissions per minute per IP address. It applies to POST requests only, so page visits are never slowed.
- **Size limit:** submissions over 16 KB are rejected, whatever the request claims about its own size.
- **Content type:** only normal form submissions are accepted. JSON and file uploads are refused.
- **Allow-list:** only the two real forms (`enquiry`, `follow-up`) and their exact fields are accepted. Unknown forms, extra fields and duplicated fields are rejected.
- **Per-field checks:**
  - required fields present;
  - maximum lengths;
  - valid email;
  - Service must be one of the six options;
  - consent must be ticked;
  - no line breaks in single-line fields (blocks email header injection);
  - no control characters.
- **Bots:** if the honeypot is filled, the bot gets a fake "OK" and the submission is silently dropped, so the bot doesn't adapt.
- **Logging:** each rejection writes one line to Netlify's edge-function logs with the reason. Personal data is never logged.
- **Safe failure:** if the guard itself errors (`onError: "bypass"`), submissions still reach Netlify Forms. A bug here can't take the enquiry form offline.

Netlify Forms still applies its own **Akismet spam filter** and **honeypot** on top of this.

### Code and supply chain
- Fonts and all assets are served from the site itself. **Zero third-party requests** were made during testing.
- There are no packages, so there are none to update or audit, and no `package.json` attack surface. Dependency monitoring isn't needed unless packages are added later.

---

## 4. Test results

All tests ran locally against a copy of the site served with the exact headers in `netlify.toml`.

| Test set | Result |
|---|---|
| Design unchanged: 7 pages × desktop and mobile, pixel comparison before/after | **14/14 identical** |
| Functional suite under the strict policy: all pages, menu, scroll effects, enquiry-button glide, validation, dropdown, location suggestions, submit, popup, no CSP violations, no third-party requests | **68/68 pass** |
| Browser attack tests: injected inline script, HTML injection, external "keylogger" script, sending data to another site, string-compiled code, HTML typed into the location box, oversize input, name echoed back as HTML, framing (clickjacking) | **All blocked** |
| Server-guard tests: 7 legitimate cases plus 20 attack cases (form spoofing, field smuggling, parameter pollution, header injection, control characters, oversize and lying bodies, JSON/multipart uploads, forged consent, honeypot) | **27/27 pass** |
| Secret scan of the code and the full git history | **Clean** |

**Not yet tested (needs the live deploy):**
- Netlify's rate limiter actually triggering.
- Netlify Forms receiving submissions after the guard approves them.
- The HTTPS/TLS setup on the real domain.

See the checklist in section 6.

---

## 5. Remaining risks and limits (honest list)

- **Keyloggers on the visitor's own device can't be stopped by any website.** Malware on someone's computer or phone, or a malicious browser extension, sees keystrokes before the page does. The CSP and Trusted Types protect against scripts *injected into this site*, which is the part a website controls.
- **Akismet and the honeypot catch most spam, but not all.** A determined human, or a bot that renders the page, can still send junk. The rate limit caps the volume.
- **Rate limiting by IP address** can be spread out by attackers who use many addresses (botnets). Stopping that needs Netlify's paid WAF/firewall rules.
- **Account takeover is the biggest real-world risk.** Whoever controls the GitHub, Netlify or Gmail accounts controls the site and its submissions. See section 6.
- **CSV injection:** if form exports are opened in Excel, a submission starting with `=`, `+`, `-` or `@` could act as a formula. Open exports with "Data → From Text/CSV" (which treats everything as text), or just read submissions in the Netlify dashboard or email.
- **Deploy previews:** Netlify's preview toolbar script will be blocked by the CSP on preview links. This is harmless, and the site still displays.

---

## 6. Actions that need your approval or a login (I couldn't do these)

**Before or at first deploy:**
1. **Project visibility → Private** in Netlify (Project configuration → General → Visitor access), so only you can see the site until launch.
2. **Turn on two-factor authentication** on GitHub, Netlify and thokozani7@gmail.com. This is the single most important step on this list.
3. **Form notifications:** Netlify → Forms → Form notifications → Email to thokozani7@gmail.com.

**After first deploy, check:**
4. Send one real enquiry and one popup email. Both should appear under Netlify → Forms.
   - **If they don't arrive:** look at Logs → Edge Functions for `[form-guard]` lines.
   - **As a last resort:** delete the `netlify/edge-functions` folder to fall back to Netlify Forms alone.
5. Run the live headers through https://securityheaders.com and https://observatory.mozilla.org (expect A/A+).

**At launch:**
6. Delete the `X-Robots-Tag` line in `netlify.toml`.
7. Add the custom domain in Netlify. HTTPS and TLS 1.2+ certificates are automatic.
8. *(Optional, needs your decision)* Add `; preload` to HSTS and submit the domain at hstspreload.org.
   - This hard-codes HTTPS-only into browsers for the domain **and all its subdomains**, and is slow to undo.
   - Only do this once everything on the domain runs on HTTPS.

**Housekeeping:**
- In the GitHub repo, enable **branch protection** on `main` and **secret scanning** (Settings → Code security).
- Keep the repo **private**.

---

## 7. Ongoing monitoring

| What | Where | How often |
|---|---|---|
| Rejected or abusive submissions | Netlify → Logs → Edge Functions (`[form-guard]` lines) | Weekly, or when spam rises |
| Spam caught by Akismet | Netlify → Forms → each form → Spam submissions | Weekly (rescue any real enquiry flagged by mistake) |
| Unexpected changes | GitHub commit history; Netlify → Deploys (each deploy is listed with its commit) | After any change, and monthly |
| Who has access | Netlify → Team members; GitHub → repo Settings → Collaborators | Quarterly |
| Header health | securityheaders.com scan | Quarterly, and after any change to `netlify.toml` |
| `security.txt` expiry | `/.well-known/security.txt` (expires 17 Dec 2027) | Renew yearly |

---

## 8. Incident-response checklist (if the site is compromised)

1. **Contain.** In Netlify → Deploys, open the last known-good deploy and click **Publish deploy**. This rolls the live site back in seconds. If needed, set Project visibility → Private.
2. **Lock accounts.**
   - Change the passwords on GitHub, Netlify and the Gmail account, and check 2FA is on.
   - Sign out all sessions.
   - Revoke any unfamiliar OAuth apps or personal access tokens.
3. **Find the change.**
   - Compare the bad deploy's commit with the last good one in GitHub.
   - Check Netlify's audit log (team settings) for unexpected settings changes: build hooks, environment variables, new team members, new form notifications.
4. **Clean.** Revert the malicious commit, push, and confirm the new deploy matches the clean code.
5. **Assess data exposure.** Form submissions live in Netlify Forms and the notification inbox. If those accounts were accessed, enquiries (names, emails, phone numbers) may have been exposed.
6. **Notify if personal information was exposed.** POPIA section 22 requires notifying the **Information Regulator** and **affected people** as soon as reasonably possible.
   - Information Regulator: POPIAComplaints@inforegulator.org.za, 0800 017 160.
7. **Learn.** Note what happened and what changed. Re-run the checks in section 6.
