# The Rank Pusher: website build intake

Public client intake form for website builds.

- Live host: https://services.seanguillermo.com
- Also: https://services.seanguillermo.com/website-intake
- Submissions are stored in Cloudflare KV on Sean's personal account.
- Review submissions at `/admin` (secret key required). The admin key lives in a mode-600 file on the box at `/home/box/.config/rank-pusher/intake-admin-key`. Do not commit that file.
- JSON export: `/api/export?key=...`
