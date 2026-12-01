# Website build intake (Sean Guillermo)

Public client intake form for website builds, hosted at https://services.seanguillermo.com.

- Also: https://services.seanguillermo.com/website-intake
- Brand: Sean Guillermo, matching www.seanguillermo.com. 14 years in SEO (since 2012). SEO, AI visibility, and automation.
- Submissions are stored in Cloudflare KV on Sean's personal account.
- Review submissions at `/admin` (secret key required). The admin key lives in a mode-600 file on the box at `/home/box/.config/rank-pusher/intake-admin-key`. Do not commit that file.
- JSON export: `/api/export?key=...`

## Verify changes locally

Run these Node.js checks from the repository root.

```sh
node --test tests/intake-pages.test.mjs
node --check src/worker.js
```

The parity test checks that `public/index.html` and `public/website-intake/index.html`
have the same content. Update both copies when editing the intake form.
