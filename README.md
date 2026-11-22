# Website build intake (Sean Guillermo)

Public client intake form for website builds, hosted at https://services.seanguillermo.com.

- Also: https://services.seanguillermo.com/website-intake
- Brand: Sean Guillermo, matching www.seanguillermo.com. 14 years in SEO (since 2012). SEO, AI visibility, and automation.
- Submissions are stored in Cloudflare KV on Sean's personal account.
- Review submissions at `/admin` (secret key required). The admin key lives in a mode-600 file on the box at `/home/box/.config/rank-pusher/intake-admin-key`. Do not commit that file.
- JSON export: `/api/export?key=...`
