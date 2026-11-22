const ASSET_INDEX = "asset:index.html";
const ASSET_SUCCESS = "asset:success.html";
const ASSET_LOGO = "asset:logo.jpg";
const ASSET_FAVICON = "asset:favicon.ico";
const INDEX_PREFIX = "sub:";
const META_LIST = "meta:ids";
const ADMIN_KEY_HASH = "e492d0df369c9f25823ae089907bd28afcb32983c0b6c51558f0a69c446cecba";

const REQUIRED = [
  "full_name","email","business_name","business_address","areas_served","signoff",
  "what_you_do","products_services","ideal_customer","why_choose_you","competitors",
  "site_type","main_goals","one_action","pages_needed","has_logo","sites_you_like",
  "brand_feel","photos_videos","who_writes","domain","platform","launch_date","budget"
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      if (request.method === "GET" && (path === "/" || path === "/website-intake" || path === "/index.html")) {
        return await asset(env, ASSET_INDEX, "text/html; charset=utf-8");
      }
      if (request.method === "GET" && (path === "/success" || path === "/success.html")) {
        return await asset(env, ASSET_SUCCESS, "text/html; charset=utf-8");
      }
      if (request.method === "GET" && (path === "/logo.jpg" || path === "/logo.png" || path === "/avatar.jpg")) {
        return await asset(env, ASSET_LOGO, "image/jpeg", 86400);
      }
      if (request.method === "GET" && path === "/favicon.ico") {
        return await asset(env, ASSET_FAVICON, "image/x-icon", 86400);
      }
      if (request.method === "GET" && path.startsWith("/fonts/")) {
        const name = path.slice("/fonts/".length);
        const fonts = {
          "geist-400.woff2": "asset:fonts/geist-400.woff2",
          "geist-600.woff2": "asset:fonts/geist-600.woff2",
          "fraunces-700.woff2": "asset:fonts/fraunces-700.woff2",
          "fraunces-800.woff2": "asset:fonts/fraunces-800.woff2",
        };
        if (!fonts[name]) return new Response("Not found", { status: 404 });
        return await asset(env, fonts[name], "font/woff2", 31536000);
      }
      if (request.method === "POST" && path === "/api/submit") {
        return await handleSubmit(request, env);
      }
      if (path === "/admin") {
        if (!(await isAdmin(request, env))) return deny();
        if (request.method === "GET") return await renderAdmin(env);
        return methodNotAllowed();
      }
      if (path === "/api/export") {
        if (!(await isAdmin(request, env))) return deny();
        if (request.method === "GET") return await exportJson(env);
        return methodNotAllowed();
      }
      if (path === "/api/delete") {
        if (!(await isAdmin(request, env))) return deny();
        if (request.method === "POST") return await deleteOne(request, env);
        return methodNotAllowed();
      }
      if (request.method === "GET" && path === "/robots.txt") {
        return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
      }
      return new Response("Not found", { status: 404 });
    } catch (err) {
      return json({ error: "Server error" }, 500);
    }
  }
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra }
  });
}
function methodNotAllowed() { return json({ error: "Method not allowed" }, 405); }
function deny() { return json({ error: "Unauthorized" }, 401, { "www-authenticate": "Bearer realm=\"admin\"" }); }

async function asset(env, key, type, cacheSec) {
  const val = await env.INTAKE.get(key, { type: "arrayBuffer" });
  if (!val) return new Response("Asset missing", { status: 503 });
  const headers = { "content-type": type };
  if (cacheSec) headers["cache-control"] = "public, max-age=" + cacheSec;
  else headers["cache-control"] = "no-cache";
  return new Response(val, { headers });
}

async function sha256hex(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingEqual(a, b) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

async function isAdmin(request, env) {
  const url = new URL(request.url);
  const header = request.headers.get("x-admin-key") || "";
  const auth = request.headers.get("authorization") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7) : "";
  const provided = (url.searchParams.get("key") || header || bearer || "").trim();
  if (!provided) return false;
  const hash = await sha256hex(provided);
  return timingEqual(hash, ADMIN_KEY_HASH);
}

async function readBody(request) {
  const ctype = request.headers.get("content-type") || "";
  if (ctype.includes("application/json")) {
    const data = await request.json();
    return normalize(data);
  }
  const form = await request.formData();
  const raw = {};
  for (const [k, v] of form.entries()) {
    if (typeof v !== "string") continue;
    if (Object.prototype.hasOwnProperty.call(raw, k)) {
      raw[k] = Array.isArray(raw[k]) ? raw[k].concat(v) : [raw[k], v];
    } else raw[k] = v;
  }
  return normalize(raw);
}

function normalize(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw || {})) {
    if (Array.isArray(v)) out[k] = v.map((x) => String(x).trim()).filter(Boolean);
    else out[k] = String(v ?? "").trim();
  }
  for (const group of ["main_goals", "pages_needed", "features_needed", "setup_already"]) {
    let vals = out[group];
    if (!vals) vals = [];
    else if (!Array.isArray(vals)) vals = [vals];
    const other = out[group + "_other"];
    if (other) {
      vals = vals.filter((x) => x !== "Other").concat(["Other: " + other]);
    }
    out[group] = vals;
    delete out[group + "_other"];
  }
  return out;
}

async function handleSubmit(request, env) {
  const data = await readBody(request);
  if (data.company_website) {
    return json({ ok: true, redirect: "/success" });
  }
  const missing = REQUIRED.filter((k) => {
    const v = data[k];
    if (Array.isArray(v)) return v.length === 0;
    return !v;
  });
  if (missing.length) {
    return json({ error: "Missing required fields: " + missing.join(", ") }, 400);
  }
  const email = String(data.email || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Please enter a valid email." }, 400);
  }
  const id = crypto.randomUUID();
  const record = {
    id,
    created_at: new Date().toISOString(),
    ip: request.headers.get("cf-connecting-ip") || "",
    country: request.headers.get("cf-ipcountry") || "",
    user_agent: request.headers.get("user-agent") || "",
    answers: data
  };
  await env.INTAKE.put(INDEX_PREFIX + id, JSON.stringify(record));
  let ids = [];
  const existing = await env.INTAKE.get(META_LIST);
  if (existing) {
    try { ids = JSON.parse(existing); } catch { ids = []; }
  }
  ids.unshift(id);
  if (ids.length > 2000) ids = ids.slice(0, 2000);
  await env.INTAKE.put(META_LIST, JSON.stringify(ids));
  return json({ ok: true, id, redirect: "/success" });
}

async function loadAll(env) {
  const raw = await env.INTAKE.get(META_LIST);
  const ids = raw ? JSON.parse(raw) : [];
  const items = [];
  for (const id of ids) {
    const row = await env.INTAKE.get(INDEX_PREFIX + id);
    if (row) items.push(JSON.parse(row));
  }
  return items;
}

async function exportJson(env) {
  const items = await loadAll(env);
  return json({ count: items.length, submissions: items });
}

async function deleteOne(request, env) {
  const url = new URL(request.url);
  let id = url.searchParams.get("id") || "";
  const ctype = request.headers.get("content-type") || "";
  if (!id && ctype.includes("application/json")) {
    const body = await request.json();
    id = body.id || "";
  } else if (!id) {
    try {
      const form = await request.formData();
      id = String(form.get("id") || "");
    } catch {}
  }
  id = id.trim();
  if (!id) return json({ error: "Missing id" }, 400);
  await env.INTAKE.delete(INDEX_PREFIX + id);
  const raw = await env.INTAKE.get(META_LIST);
  const ids = raw ? JSON.parse(raw) : [];
  await env.INTAKE.put(META_LIST, JSON.stringify(ids.filter((x) => x !== id)));
  return json({ ok: true, deleted: id });
}

function cell(v) {
  if (Array.isArray(v)) return escapeHtml(v.join(", "));
  return escapeHtml(String(v ?? ""));
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function renderAdmin(env) {
  const items = await loadAll(env);
  const cards = items.map((row) => {
    const a = row.answers || {};
    const rows = Object.keys(a).filter((k) => k !== "company_website").map((k) => "<tr><th>" + escapeHtml(k) + "</th><td>" + cell(a[k]) + "</td></tr>").join("");
    const testFlag = /TEST/i.test(JSON.stringify(a)) ? " <em>(possible TEST)</em>" : "";
    return "<article class=\"card\"><h2>" + escapeHtml(a.business_name || a.full_name || row.id) + testFlag + "</h2><p class=\"meta\">" + escapeHtml(row.created_at) + " · " + escapeHtml(a.email || "") + " · id " + escapeHtml(row.id) + "</p><table>" + rows + "</table><form method=\"post\" action=\"/api/delete\" onsubmit=\"return del(event, '" + escapeHtml(row.id) + "')\"><button type=\"submit\">Delete this submission</button></form></article>";
  }).join("") || "<p>No submissions yet.</p>";
  const html = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Intake submissions | Sean Guillermo</title><style>body{font-family:system-ui,sans-serif;background:#03040b;color:#fff;margin:0}header{background:#0f172a;color:#fff;padding:20px;border-bottom:1px solid rgba(255,255,255,.08)}.wrap{max-width:900px;margin:0 auto;padding:0 16px}.card{background:#0f172a;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:16px;margin:16px auto;max-width:900px}table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;width:220px;vertical-align:top;padding:6px 8px 6px 0;color:#fcd34d}td{padding:6px 0;white-space:pre-wrap;color:#cbd5e1}.meta{color:#cbd5e1;font-size:13px}button{background:#eab308;color:#03040b;border:0;border-radius:8px;padding:8px 12px;font-weight:600;cursor:pointer}a{color:#fcd34d}</style></head><body><header><div class=\"wrap\"><h1>Website build intake submissions</h1><p>" + items.length + ' stored. <a href="/api/export">Download JSON</a></p></div></header>' + cards + "<script>async function del(e, id){e.preventDefault();if(!confirm('Delete this submission?')) return false;const key = new URLSearchParams(location.search).get('key') || '';const res = await fetch('/api/delete?key=' + encodeURIComponent(key), {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({id})});const j = await res.json();if(!res.ok){ alert(j.error || 'Delete failed'); return false;}location.reload();return false;}document.querySelectorAll('a[href=\"/api/export\"]').forEach(a => {const key = new URLSearchParams(location.search).get('key') || '';a.href = '/api/export?key=' + encodeURIComponent(key);});</script></body></html>";
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
