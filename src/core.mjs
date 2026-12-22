// BECE Prep Zone (kids app) - API core. Platform-neutral: runs on Cloudflare Workers (D1) and in Node tests.
// Secrets: ADMIN_USERNAME, ADMIN_PASSWORD, PASSWORD_VAULT_KEY
import crypto from "node:crypto";

const SUBJECTS = ["sci", "math", "ga", "comp"];
const LEVELS = ["b7", "b8", "b9"];
// A learner belongs to one year (JHS 1 = b7, JHS 2 = b8, JHS 3 = b9). JHS 3 learners, who are preparing for the exam, may see every year.
const yearOf = (u) => (u && LEVELS.includes(u.year) ? u.year : u && LEVELS.includes(u.level) ? u.level : "b7");
const allowedFor = (me) => (me.role === "admin" || yearOf(me.user) === "b9" ? LEVELS : [yearOf(me.user)]);
const SESSION_MS = 7 * 24 * 3600 * 1000, ADMIN_SESSION_MS = 12 * 3600 * 1000;
const DEFAULT_SETTINGS = { mockq: 30, mockt: 45 };
const THEMES = ["kente", "asante", "ewe", "sankofa", "sunny", "candy", "ocean", "jungle"];
const clientIp = (req) => String(req.headers.get("cf-connecting-ip") || "x").slice(0, 60);

const normQ = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9+\-*\/=<>^%]+/g, " ").trim().slice(0, 200);

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const fail = (msg, status = 400) => json({ ok: false, error: msg }, status);

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const rid = (n = 8) => crypto.randomBytes(n).toString("hex");
const clip = (s, n) => String(s ?? "").trim().slice(0, n);

function hashPw(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, 64);
  return salt.toString("hex") + ":" + h.toString("hex");
}
function checkPw(pw, stored) {
  try {
    const [s, h] = stored.split(":");
    const calc = crypto.scryptSync(pw, Buffer.from(s, "hex"), 64);
    return crypto.timingSafeEqual(calc, Buffer.from(h, "hex"));
  } catch { return false; }
}
function safeEq(a, b) {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}
// Passwords are stored hashed for sign-in AND encrypted (AES-256-GCM) with PASSWORD_VAULT_KEY so the administrator can read them.
// Without PASSWORD_VAULT_KEY nothing readable is stored. Older entries made with the admin-password key can still be read once.
const keyFrom = (label, secret) => (secret ? crypto.createHash("sha256").update(label + secret).digest() : null);
const vaultKey = (env) => keyFrom("ges-vault:", env.PASSWORD_VAULT_KEY);
const legacyKey = (env) => keyFrom("ges-pw:", env.ADMIN_PASSWORD);
function encPw(pw, env) {
  const k = vaultKey(env); if (!k) return null;
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([c.update(String(pw), "utf8"), c.final()]);
  return iv.toString("hex") + ":" + c.getAuthTag().toString("hex") + ":" + enc.toString("hex");
}
function decWith(blob, k) {
  try {
    if (!k || !blob) return null;
    const [iv, tag, enc] = blob.split(":");
    const d = crypto.createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "hex")); d.setAuthTag(Buffer.from(tag, "hex"));
    return Buffer.concat([d.update(Buffer.from(enc, "hex")), d.final()]).toString("utf8");
  } catch { return null; }
}
function decPw(blob, env) { const v = decWith(blob, vaultKey(env)); if (v != null) return { pw: v, legacy: false }; const l = decWith(blob, legacyKey(env)); return l != null ? { pw: l, legacy: true } : { pw: null }; }
// ---- admin two-step login (TOTP, RFC 6238)
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const b32enc = (buf) => { let bits = "", out = ""; for (const b of buf) bits += b.toString(2).padStart(8, "0"); for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; };
const b32dec = (str) => { let bits = ""; for (const ch of str.replace(/=+$/, "")) bits += B32.indexOf(ch).toString(2).padStart(5, "0"); const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
function hotp(secret, counter) { const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(counter)); const h = crypto.createHmac("sha1", b32dec(secret)).update(buf).digest(); const o = h[19] & 15; return String(((h.readUInt32BE(o) & 0x7fffffff) % 1000000)).padStart(6, "0"); }
function totpStep(secret, code) { const now = Math.floor(Date.now() / 30000); for (const d of [0, -1, 1]) if (hotp(secret, now + d) === code) return now + d; return -1; }
const COMMON = new Set(["password", "12345678", "123456789", "1234567890", "qwertyui", "qwerty123", "password1", "password123", "11111111", "00000000", "abcd1234", "iloveyou", "admin123", "welcome1", "letmein1", "ghana123", "ghana2024", "ghana2025", "ghana2026", "godisgood", "jesus123", "godislove", "asdfghjk", "12341234", "123123123", "987654321", "1q2w3e4r"]);
function pwProblem(pw, username, phone) {
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (COMMON.has(pw.toLowerCase())) return "That password is too common. Choose something harder to guess.";
  if (/^(.)\1+$/.test(pw)) return "Password cannot be one repeated character.";
  if (username && pw.toLowerCase().includes(username)) return "Password should not contain your username.";
  if (phone && phoneKey(phone) && pw.replace(/\D/g, "").includes(phoneKey(phone))) return "Password should not contain your phone number.";
  return "";
}
const normUser = (u) => String(u ?? "").trim().toLowerCase();
const validUser = (u) => /^[a-z0-9_.]{3,30}$/.test(u);
function phoneKey(p) {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.startsWith("233")) d = d.slice(3);
  return d.replace(/^0+/, "");
}
const validPhone = (p) => { const d = String(p ?? "").replace(/\D/g, ""); return d.length >= 9 && d.length <= 15; };


// ---------------- learner progress: merge, stars, summary ----------------
// v1.15.0: stars also come from combo bonuses (best per lesson, at most 6 each) and the daily challenge (2 per right answer, marked by the server).
export const starsOf = (p) => { let n = 0; for (const r of Object.values((p && p.lessons) || {})) n += (r.read ? 2 : 0) + ((r.b && r.b.mcq) || 0) + ((r.b && r.b.fib) || 0) + ((r.b && r.b.st) || 0); for (const m of Object.values((p && p.mock) || {})) n += Math.floor((m.best || 0) / 2); for (const v of Object.values((p && p.cb) || {})) n += Math.min(6, Math.max(0, Number(v) || 0)); for (const d of Object.values((p && p.dc) || {})) n += 2 * Math.min(5, Math.max(0, Number(d && d.c) || 0)); return n; };
// ---------------- games (v1.15.0): weeks, streak savers, the weekly score card ----------------
export const isoDay = (t) => new Date(t).toISOString().slice(0, 10);
// The leaderboard week starts on Monday (UTC, which is Ghana time).
export const weekStart = (t) => { const d = new Date(t), dow = (d.getUTCDay() + 6) % 7; return isoDay(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow)); };
const dayGap = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
// A streak is alive if the last active day was today or yesterday, or if the missed days are covered by streak savers.
export const streakLive = (p, now = Date.now()) => { const s = (p && p.streak) || {}; if (!s.d || !s.n || !/^\d{4}-\d{2}-\d{2}$/.test(s.d)) return 0; const g = dayGap(s.d, isoDay(now)); return g <= 1 || g - 1 <= (s.f || 0) ? s.n : 0; };
const DAY_CAP = 300; // stars counted per day on the leaderboard (stops one odd day from dominating the week)
export function weekStars(p, now = Date.now()) { const w0 = weekStart(now); let n = 0; for (const [k, d] of Object.entries((p && p.days) || {})) { const g = dayGap(w0, k); if (g >= 0 && g < 7) n += Math.min(DAY_CAP, Math.max(0, Number(d && d.s) || 0)); } return n; }
export const lbCard = (p, now = Date.now()) => { const ms = {}; for (const [id, m] of Object.entries((p && p.ms) || {})) ms[id] = { v: Number(m && m.v) || 0, done: Number(m && m.done) || 0 }; return { wk: weekStart(now), ws: weekStars(p, now), s: starsOf(p), ms, t: now }; };
export const GAME_DEFAULT = { lb: true, houses: true, dc: true, hn: ["Gold", "Red", "Green", "Blue"] };
const MTYPES = ["stars", "lessons", "tests", "topics", "right", "dc"];
const ymd = (t) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const mx = (a, b) => Math.max(Number(a) || 0, Number(b) || 0);
// Two devices (or an old tab) can both save progress. The server keeps the best of both instead of letting the last save wipe the other.
export function mergeProg(old, inc) {
  old = old && typeof old === "object" ? old : {}; inc = inc && typeof inc === "object" ? inc : {};
  const out = { ...old, ...inc };
  const L = {};
  for (const id of new Set([...Object.keys(old.lessons || {}), ...Object.keys(inc.lessons || {})])) {
    const o = (old.lessons || {})[id] || {}, i = (inc.lessons || {})[id] || {}, r = { ...o, ...i };
    if (o.read || i.read) r.read = true;
    if (o.b || i.b) r.b = { mcq: mx(o.b && o.b.mcq, i.b && i.b.mcq), fib: mx(o.b && o.b.fib, i.b && i.b.fib), st: mx(o.b && o.b.st, i.b && i.b.st) };
    if (o.last || i.last) r.last = mx(o.last, i.last);
    if (o.at || i.at) r.at = Math.min(...[o.at, i.at].filter(Boolean));
    L[id] = r;
  }
  out.lessons = L;
  const M = {};
  for (const sid of new Set([...Object.keys(old.mock || {}), ...Object.keys(inc.mock || {})])) {
    const o = (old.mock || {})[sid], i = (inc.mock || {})[sid]; M[sid] = !o ? i : !i ? o : { best: mx(o.best, i.best), n: (i.best || 0) >= (o.best || 0) ? i.n : o.n, at: mx(o.at, i.at) };
  }
  out.mock = M;
  const D = {};
  for (const k of new Set([...Object.keys(old.days || {}), ...Object.keys(inc.days || {})])) {
    const o = (old.days || {})[k] || {}, i = (inc.days || {})[k] || {}; D[k] = { r: mx(o.r, i.r), q: mx(o.q, i.q), ok: mx(o.ok, i.ok), t: mx(o.t, i.t) };
    if (o.s || i.s) D[k].s = mx(o.s, i.s);
  }
  // v1.15.0 game data. Daily-challenge results (dc) are written only by the server, so a device cannot add its own.
  const CB = {}; for (const k of new Set([...Object.keys(old.cb || {}), ...Object.keys(inc.cb || {})])) CB[k] = Math.min(6, mx((old.cb || {})[k], (inc.cb || {})[k]));
  if (Object.keys(CB).length) out.cb = CB; else delete out.cb;
  if (old.dc) out.dc = old.dc; else delete out.dc;
  const BG = {}; for (const k of new Set([...Object.keys(old.badges || {}), ...Object.keys(inc.badges || {})])) { const a = Number((old.badges || {})[k]) || 0, b = Number((inc.badges || {})[k]) || 0; BG[k] = a && b ? Math.min(a, b) : a || b; }
  if (Object.keys(BG).length) out.badges = BG; else delete out.badges;
  if (old.mb || inc.mb) out.mb = { ...(inc.mb || {}), ...(old.mb || {}) };
  const MS = {}; for (const k of new Set([...Object.keys(old.ms || {}), ...Object.keys(inc.ms || {})])) { const o = (old.ms || {})[k] || {}, i = (inc.ms || {})[k] || {}; MS[k] = { v: mx(o.v, i.v), done: o.done && i.done ? Math.min(o.done, i.done) : o.done || i.done || 0 }; }
  if (Object.keys(MS).length) out.ms = MS; else delete out.ms;
  for (const c of ["fx", "xn", "gn", "cbx"]) if (old[c] != null || inc[c] != null) out[c] = mx(old[c], inc[c]);
  if (out.goal != null) out.goal = [10, 20, 30, 50].includes(Number(out.goal)) ? Number(out.goal) : 20;
  const dk = Object.keys(D).sort(); while (dk.length > 120) delete D[dk.shift()];
  out.days = D;
  const seen = new Set(), H = [];
  for (const h of [...(old.hist || []), ...(inc.hist || [])]) { const k = h.t + "|" + h.k + "|" + (h.id || "") ; if (!seen.has(k)) { seen.add(k); H.push(h); } }
  H.sort((a, b) => a.t - b.t); out.hist = H.slice(-80);
  const so = old.streak || {}, si = inc.streak || {};
  out.streak = (si.d || "") > (so.d || "") ? si : (si.d || "") < (so.d || "") ? so : ((si.n || 0) >= (so.n || 0) ? si : so);
  if (old.bank || inc.bank) out.bank = { ...(old.bank || {}), ...(inc.bank || {}), seen: { ...((old.bank || {}).seen || {}), ...((inc.bank || {}).seen || {}) } };
  out.stars = starsOf(out);
  return out;
}
export function progSummary(p, now = Date.now()) {
  p = p || {};
  const les = Object.values(p.lessons || {}), days = p.days || {};
  const wk = new Set(); for (let k = 0; k < 7; k++) wk.add(new Date(now - k * 864e5).toISOString().slice(0, 10));
  let act7 = 0, sec7 = 0, q7 = 0, ok7 = 0, r7 = 0, qAll = 0, okAll = 0, secAll = 0;
  for (const [k, d] of Object.entries(days)) { qAll += d.q || 0; okAll += d.ok || 0; secAll += d.t || 0; if (wk.has(k)) { act7++; sec7 += d.t || 0; q7 += d.q || 0; ok7 += d.ok || 0; r7 += d.r || 0; } }
  let last = 0; for (const r of les) last = Math.max(last, r.last || 0, r.at || 0); for (const h of p.hist || []) last = Math.max(last, h.t || 0);
  return { readN: les.filter((r) => r.read).length, testsN: les.filter((r) => r.b && ((r.b.mcq || 0) + (r.b.fib || 0) + (r.b.st || 0)) > 0).length + Object.keys(p.mock || {}).length, act7, min7: Math.round(sec7 / 60), q7, ok7, r7, qAll, okAll, minAll: Math.round(secAll / 60), lastAct: last, mistakes: (p.mistakes || []).length };
}

// ---------------- lessons ----------------
const QTYPES = ["mcq", "fib", "st"];
export function cleanQuestion(p, draft = false) {
  if (!p || typeof p !== "object") return { error: "Bad question." };
  const t = QTYPES.includes(p.t) ? p.t : "", q = clip(p.q, 1200);
  if (!t) return { error: "Unknown question type." };
  if (!q) return { error: "A question cannot be empty." };
  if (t === "mcq") {
    const o = (Array.isArray(p.o) ? p.o : []).map((x) => clip(x, 300));
    if (o.length < 2 || o.length > 5 || o.some((x) => !x)) return { error: "A multiple-choice question needs 2 to 5 options, none empty." };
    if (new Set(o.map((x) => x.replace(/\s+/g, " ").trim())).size !== o.length) return { error: "Two options are the same." };
    const c = Number(p.c); if (!Number.isInteger(c) || c < 0 || c >= o.length) return { error: "Mark the correct option." };
    return { out: { t, q, o, c, e: clip(p.e, 600) } };
  }
  if (t === "fib") {
    if ((q.match(/___/g) || []).length !== 1) return { error: "A fill-in question must contain exactly one blank written as ___" };
    const a = clip(p.a, 200); if (!a || a.split("|").every((x) => !x.trim())) return { error: "Enter the answer for the blank." };
    return { out: { t, q, a, e: clip(p.e, 600) } };
  }
  const cleanIdeas = (v) => (Array.isArray(v) ? v : []).slice(0, 10).map((y) => ({ t: clip(y && y.t, 240), k: (Array.isArray(y && y.k) ? y.k : []).slice(0, 10).map((z) => clip(z, 40)).filter(Boolean) })).filter((y) => y.t);
  const parts = (Array.isArray(p.parts) ? p.parts : []).slice(0, 8).map((x) => ({ q: clip(x && x.q, 600), m: Math.floor(Number(x && x.m)), a: clip(x && x.a, 1500), pts: (Array.isArray(x && x.pts) ? x.pts : []).slice(0, 8).map((y) => clip(y, 200)).filter(Boolean), ideas: cleanIdeas(x && x.ideas) }));
  if (!parts.length) return { error: "A structured question needs at least one part." };
  for (const x of parts) { if (!x.q) return { error: "Every part needs its question." }; if (!(x.m >= 1 && x.m <= 20)) return { error: "Marks for each part must be 1 to 20." }; if (!draft && !x.a && !x.pts.length && !x.ideas.length) return { error: "Every part needs a model answer or key ideas." }; if (!draft && x.ideas.some((y) => !y.k.length)) return { error: "Every key idea needs at least one key word." }; }
  return { out: { t, q, parts } };
}
export function cleanLesson(b, old) {
  const subject = SUBJECTS.includes(b.subject) ? b.subject : ""; if (!subject) return { error: "Choose a subject." };
  const title = clip(b.title, 120); if (!title) return { error: "Enter a title." };
  const kind = b.kind === "test" ? "test" : b.kind === "bank" ? "bank" : b.kind === "exam" ? "exam" : "learn", level = LEVELS.includes(b.level) ? b.level : "b7";
  const pages = (Array.isArray(b.pages) ? b.pages : []).slice(0, 8).map((x) => ({ title: clip(x && x.title, 120), body: clip(x && x.body, 12000) })).filter((x) => x.body);
  if (kind === "learn" && !pages.length) return { error: "Add at least one reading page." };
  const qs = [], raw = Array.isArray(b.questions) ? b.questions : [];
  if (raw.length > 80) return { error: "At most 80 questions per lesson." };
  for (let i = 0; i < raw.length; i++) { const r = cleanQuestion(raw[i], b.status !== "published"); if (r.error) return { error: "Question " + (i + 1) + ": " + r.error }; qs.push(r.out); }
  const status = b.status === "published" ? "published" : "draft";
  const L = { id: old ? old.id : clip(b.id, 40) || "l" + rid(5), subject, level, topic: clip(b.topic, 80), kind, title, emoji: clip(b.emoji, 4) || "📘", order: Math.max(0, Math.min(9999, Math.floor(Number(b.order)) || 0)), status, pages, questions: qs, source: clip(b.source, 200), updatedAt: Date.now() };
  if (JSON.stringify(L).length > 400000) return { error: "This lesson is too large." };
  return { out: L };
}
const lmeta = (l) => ({ id: l.id, subject: l.subject, level: l.level || "b7", topic: l.topic || "", kind: l.kind || "learn", title: l.title, emoji: l.emoji, order: l.order, status: l.status, np: l.pages.length, nq: l.questions.length, mins: l.minutes || 0, updatedAt: l.updatedAt });

export function createHandler(getS, env = {}) {
  return async function handler(req) {
    try { return await inner(req); } catch (e) { console.error(e); return fail("The server had a problem: " + (e && e.message ? e.message : "unknown error") + ". Please try again.", 500); }
  };
  async function inner(req) {
    if (req.method !== "POST") return fail("Method not allowed", 405);
    let body;
    try { body = await req.json(); } catch { return fail("Invalid request"); }
    const store = getS();
    const action = String(body.action || "");
    const adminName = normUser(env.ADMIN_USERNAME || "");
    const get = (k) => store.get(k, { type: "json" });
    const set = (k, v) => store.setJSON(k, v);
    // every value under a prefix, read in one go: [{ key, v }]
    const vals = async (prefix) => { const { blobs } = await store.list({ prefix, values: true }); const out = []; for (const b of blobs) { const v = "value" in b ? b.value : await get(b.key); if (v != null) out.push({ key: b.key, v }); } return out; };

    const gameCfg = async () => { const g = (await get("gamecfg")) || {}; return { ...GAME_DEFAULT, ...g, hn: GAME_DEFAULT.hn.map((d, i) => clip((g.hn || [])[i], 24) || d) }; };

    // ---- rate limiting helpers
    async function limited(key, max, lockMs) {
      const r = await get("rl:" + key);
      return r && r.until && r.until > Date.now();
    }
    async function bump(key, max, lockMs) {
      const r = (await get("rl:" + key)) || { n: 0 };
      r.n = (r.n || 0) + 1;
      if (r.n >= max) { r.until = Date.now() + lockMs; r.n = 0; }
      await set("rl:" + key, r);
    }
    const clearRl = (key) => store.delete("rl:" + key);

    async function newSession(username, role) {
      const token = rid(32);
      await set("session:" + sha(token), { username, role, exp: Date.now() + (role === "admin" ? ADMIN_SESSION_MS : SESSION_MS) });
      return token;
    }
    async function auth() {
      const h = req.headers.get("authorization") || "";
      const token = h.startsWith("Bearer ") ? h.slice(7) : "";
      if (!token) return null;
      const s = await get("session:" + sha(token));
      if (!s || s.exp < Date.now()) return null;
      if (s.role === "admin") return { username: s.username, role: "admin", token };
      const u = await get("user:" + s.username);
      if (!u || u.status !== "active") return null;
      return { username: s.username, role: "user", user: u, token };
    }

    // ---------- public actions
    if (action === "register") {
      const username = normUser(body.username), password = String(body.password || ""), phone = clip(body.phone, 20);
      const fullName = clip(body.fullName, 60), level = LEVELS.includes(body.level) ? body.level : "b7";
      if (fullName.length < 2) return fail("Enter the learner's full name.");
      if (!validUser(username)) return fail("Username must be 3-30 characters: letters, numbers, dot or underscore.");
      const pp = pwProblem(password, username, phone); if (pp) return fail(pp);
      const ip = clientIp(req);
      if ((await limited("regip:" + ip)) || (await limited("reg:all"))) return fail("Too many sign-ups right now. Please try again later.", 429);
      await bump("regip:" + ip, 6, 3600000); await bump("reg:all", 80, 3600000);
      if (!validPhone(phone)) return fail("Enter a valid phone number (9 to 15 digits).");
      // one request only: a phone number and a device can each ask for an account once (the teacher can free them by deleting the request)
      const dev = String(body.dev || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40), pk = phoneKey(phone);
      if ((await get("regone:ph:" + pk)) || (dev.length >= 8 && (await get("regone:dv:" + dev)))) return fail("A sign-up request has already been sent from this phone number or device. Please wait for your teacher to approve it, or ask your teacher for help.", 409);
      if (username === adminName) return fail("That username is not available.");
      if (await get("user:" + username)) return fail("That username is already taken.");
      const user = { username, phone, phoneKey: phoneKey(phone), pass: hashPw(password), pwEnc: encPw(password, env), pe: 0, status: "active", createdAt: Date.now(), lastLogin: Date.now(), theme: "kente", fullName, level, year: level };
      user.status = "pending"; if (dev.length >= 8) user.dev = dev;
      await set("user:" + username, user);
      await set("regone:ph:" + pk, { username, at: Date.now() }); if (dev.length >= 8) await set("regone:dv:" + dev, { username, at: Date.now() });
      return json({ ok: true, pending: true });
    }

    if (action === "login") {
      const username = normUser(body.username), password = String(body.password || "");
      if (!username || !password) return fail("Enter your username and password.");
      if (await limited("login:" + username)) return fail("Too many failed attempts. Try again in 15 minutes.", 429);
      if (adminName && username === adminName) {
        if (!env.ADMIN_PASSWORD) return fail("Admin is not configured.", 500);
        if (!safeEq(password, env.ADMIN_PASSWORD)) { await bump("login:" + username, 8, 15 * 60000); return fail("Incorrect username or password.", 401); }
        const t2 = await get("admin2fa");
        if (t2 && t2.enabled) {
          const code = String(body.code || "").replace(/\s/g, "");
          if (!code) return json({ ok: false, needCode: true, error: "Enter the 6-digit code from your authenticator app." }, 401);
          const st = totpStep(t2.secret, code);
          if (st < 0 || st <= (t2.last || 0)) { await bump("login:" + username, 8, 15 * 60000); return fail("Incorrect code.", 401); }
          t2.last = st; await set("admin2fa", t2);
        }
        await clearRl("login:" + username);
        return json({ ok: true, token: await newSession(username, "admin"), role: "admin", username, theme: "kente" });
      }
      const u = await get("user:" + username);
      if (!u || !checkPw(password, u.pass)) { await bump("login:" + username, 8, 15 * 60000); return fail("Incorrect username or password.", 401); }
      if (u.status === "pending") return fail("Your account is awaiting approval by the administrator.", 403);
      if (u.status === "rejected") return fail("Your registration was not approved.", 403);
      if (u.status !== "active") return fail("This account has been deactivated. Contact the administrator.", 403);
      await clearRl("login:" + username);
      u.lastLogin = Date.now(); u.lastSeen = u.lastLogin; u.logins = (u.logins || 0) + 1; if (!u.pwEnc) u.pwEnc = encPw(password, env); await set("user:" + username, u);
      return json({ ok: true, token: await newSession(username, "user"), role: "user", username, theme: u.theme || "kente", fullName: u.fullName || "" });
    }

    if (action === "requestReset") {
      const username = normUser(body.username), ip = clientIp(req);
      if (!(await limited("rrip:" + ip)) && !(await limited("rr:" + username)) && username && username !== adminName) {
        await bump("rrip:" + ip, 12, 3600000); await bump("rr:" + username, 3, 3600000);
        const u = await get("user:" + username);
        if (u && u.status === "active") { u.resetReq = Date.now(); await set("user:" + username, u); }
      }
      return json({ ok: true });
    }

    // ---------- authenticated actions
    const me = await auth();
    if (!me) return fail("Please sign in again.", 401);


    if (action === "logout") { await store.delete("session:" + sha(me.token)); return json({ ok: true }); }

    if (action === "me") {
      if (me.role === "user" && Date.now() - (me.user.lastSeen || 0) > 180000) { me.user.lastSeen = Date.now(); await set("user:" + me.username, me.user); }
      const progress = me.role === "user" ? (await get("progress:" + me.username)) || {} : {};
      let pending = 0;
      if (me.role === "admin") { for (const { v: u } of await vals("user:")) if (u.status === "pending") pending++; }
      const t2 = me.role === "admin" ? await get("admin2fa") : null;
      let asgUnseen = 0;
      if (me.role === "user") { const { blobs } = await store.list({ prefix: "sub:" + me.username + ":" }); for (const b of blobs) { const m = await get(b.key); if (m && m.status === "marked" && !m.seen) asgUnseen++; } }
      return json({ ok: true, username: me.username, role: me.role, fullName: me.user?.fullName || "", level: (me.role === "admin" ? (me.user?.level || "b7") : (allowedFor(me).includes(me.user?.level) ? me.user.level : yearOf(me.user))), year: me.role === "admin" ? "b9" : yearOf(me.user), theme: me.user?.theme || "kente", progress, pe: me.user?.pe || 0, pending, asgUnseen, twoStep: !!(t2 && t2.enabled), vaultSet: !!vaultKey(env), settings: { ...DEFAULT_SETTINGS, ...((await get("settings")) || {}) }, game: await gameCfg(), house: me.role === "user" && Number.isInteger(me.user.house) ? me.user.house : null });
    }

    if (action === "saveState" && me.role === "user") {
      if ((Number(body.pe) || 0) !== (me.user.pe || 0)) return json({ ok: true, stale: true, progress: {}, pe: me.user.pe || 0 });
      const p = body.progress && typeof body.progress === "object" ? body.progress : {};
      if (JSON.stringify(p).length > 300000) return fail("Progress too large.");
      const merged = mergeProg(await get("progress:" + me.username), p);
      if (JSON.stringify(merged).length > 300000) return fail("Progress too large.");
      await set("progress:" + me.username, merged);
      await set("lb:" + me.username, lbCard(merged));
      let dirty = false;
      if (THEMES.includes(body.theme) && body.theme !== me.user.theme) { me.user.theme = body.theme; dirty = true; }
      if (Date.now() - (me.user.lastSeen || 0) > 60000) { me.user.lastSeen = Date.now(); dirty = true; }
      if (dirty) await set("user:" + me.username, me.user);
      return json({ ok: true });
    }

    // ---------- lessons (everyone signed in reads; only the administrator writes)
    const lidx = async () => (await get("lidx")) || [];
    // Incremental index: only the lessons that changed are touched (a full rescan reads every lesson and gets too heavy with ~1,000 lessons).
    const idxApply = async (put = [], del = []) => {
      const cur = await lidx(); if (!cur.length) return reindex();
      const m = new Map(cur.map((x) => [x.id, x])); for (const id of del) m.delete(id); for (const l of put) m.set(l.id, lmeta(l));
      const out = [...m.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)); await set("lidx", out); return out;
    };
    const reindex = async () => { const out = []; for (const { v: l } of await vals("lesson:")) out.push(lmeta(l)); out.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)); await set("lidx", out); return out; };
    if (action === "lessonList") {
      const all = await lidx();
      const okL = allowedFor(me);
      const torder = (await get("torder")) || {};
      return json({ ok: true, torder, lessons: me.role === "admin" ? all : all.filter((x) => x.status === "published" && x.kind !== "exam" && okL.includes(x.level || "b7")) });
    }
    if (action === "lessonGet") {
      const l = await get("lesson:" + clip(body.id, 40));
      if (!l || (me.role !== "admin" && (l.status !== "published" || l.kind === "exam" || !allowedFor(me).includes(l.level || "b7")))) return fail("Lesson not found.", 404);
      return json({ ok: true, lesson: l });
    }
    if (action === "setLevel" && me.role === "user") {
      if (!allowedFor(me).includes(body.level)) return fail("That year is not open to you."); me.user.level = body.level; await set("user:" + me.username, me.user); return json({ ok: true });
    }
    if (action === "imgGet") { const m = await get("img:" + clip(body.id, 40)); return m ? json({ ok: true, d: m.d }) : fail("Picture not found.", 404); }
    if (action === "subjectQs") {
      const sub = SUBJECTS.includes(body.subject) ? body.subject : ""; if (!sub) return fail("Choose a subject.");
      const okQ = allowedFor(me), lvQ = LEVELS.includes(body.level) && okQ.includes(body.level) ? body.level : (me.role === "admin" ? "" : yearOf(me.user));
      const out = [], want = new Set((await lidx()).filter((x) => x.subject === sub && x.status === "published" && (body.bank ? true : x.kind !== "bank") && (!lvQ || x.level === lvQ)).map((x) => x.id));
      for (const { v: l } of await vals("lesson:")) { if (want.has(l.id)) l.questions.forEach((q, i) => { if (l.kind === "exam") { if (q.t !== "st") out.push({ ...q, lid: l.id, qi: i, topic: "Exam questions", ex: 1, paper: l.topic || "" }); } else if (body.bank || q.t !== "st") out.push({ ...q, lid: l.id, qi: i, topic: l.topic || "" }); }); }
      return json({ ok: true, questions: out });
    }

    if (action === "examList") {
      const okL = allowedFor(me);
      return json({ ok: true, papers: (await lidx()).filter((x) => x.kind === "exam" && x.status === "published" && okL.includes(x.level || "b7")).map((x) => ({ id: x.id, subject: x.subject, level: x.level, paper: x.topic, n: x.nq, mins: x.mins || 0 })) });
    }
    if (action === "examQs") {
      const sub = SUBJECTS.includes(body.subject) ? body.subject : ""; if (!sub) return fail("Choose a subject.");
      const okL = allowedFor(me), lv = LEVELS.includes(body.level) && okL.includes(body.level) ? body.level : yearOf(me.user), paper = clip(body.paper, 80), out = []; let mins = 0;
      for (const { v: l } of await vals("lesson:ex-")) { if (l.kind === "exam" && l.status === "published" && l.subject === sub && (l.level || "b7") === lv && (!paper || l.topic === paper)) { mins = Math.max(mins, l.minutes || 0); l.questions.forEach((q, i) => out.push({ ...q, lid: l.id, qi: i, topic: l.topic || "" })); } }
      return json({ ok: true, questions: out, minutes: mins });
    }

    // ---------- assignments (learner side)

    const subKey = (u, a) => "sub:" + u + ":" + a, pgKey = (u, a, i) => "subp:" + u + ":" + a + ":" + i, ansKey = (u, a) => "suba:" + u + ":" + a;
    async function purgeSubs(u) {
      for (const pre of ["sub:" + u + ":", "subp:" + u + ":", "suba:" + u + ":", "astart:" + u + ":", "anno:" + u + ":"]) await store.deletePrefix(pre);
      await store.delete("seen:" + u);
    }
    const asgPub = (a) => ({ id: a.id, type: a.type || "homework", title: a.title, subject: a.subject, level: a.level || "", instructions: a.instructions || "", max: a.max, due: a.due || "", closed: !!a.closed, minutes: a.minutes || 0, mode: a.mode || "both", nq: a.nq || 0, showScheme: a.showScheme || "marked", createdAt: a.createdAt });
    const metaPub = (m) => m ? { status: m.status, pages: m.pages || 0, at: m.at, late: !!m.late, score: m.status === "marked" ? m.score : null, feedback: m.status === "marked" || m.status === "returned" ? m.feedback || "" : "", markedAt: m.markedAt || null, seen: !!m.seen, took: m.took || 0, dl: !!m.dl, cleared: m.cleared || 0, added: m.added || 0 } : null;
    const allAsg = async () => (await vals("asg:")).map((x) => x.v).sort((x, y) => y.createdAt - x.createdAt);
    const mySubs = async (u) => { const o = new Map(); for (const { v: m } of await vals("sub:" + u + ":")) o.set(m.aid, m); return o; };
    // What is new for this learner: homework, exam papers (Paper 1 and Paper 2) and marks they have not opened yet.
    const noticeOf = async () => {
      const sn = (await get("seen:" + me.username)) || { a: [], x: [] }, okL = allowedFor(me), subs = await mySubs(me.username), asgs = await allAsg();
      const open = asgs.filter((a) => !a.closed && (!a.level || okL.includes(a.level))), sa = new Set(sn.a || []), sx = new Set(sn.x || []);
      const lite = (a) => ({ id: a.id, title: a.title, subject: a.subject });
      const hw = open.filter((a) => (a.type || "homework") === "homework" && !subs.has(a.id) && !sa.has(a.id)).map(lite);
      const p2 = open.filter((a) => a.type === "paper" && !subs.has(a.id) && !sx.has("p:" + a.id)).map(lite);
      const p1 = new Map();
      for (const x of await lidx()) if (x.kind === "exam" && x.status === "published" && okL.includes(x.level || "b7")) { const k = "e:" + x.subject + "|" + (x.level || "b7") + "|" + x.topic; if (!sx.has(k) && !p1.has(k)) p1.set(k, { key: k, title: x.topic, subject: x.subject }); }
      const typeOf = new Map(asgs.map((a) => [a.id, a.type || "homework"])); let mh = 0, mp = 0;
      for (const m of subs.values()) if ((m.status === "marked" || m.status === "returned") && !m.seen) (typeOf.get(m.aid) === "paper" ? mp++ : mh++);
      return { hw, p1: [...p1.values()], p2, marks: { hw: mh, p: mp }, homework: hw.length + mh, exams: p1.size + p2.length + mp };
    };
    if (me.role === "user" && action === "notice") return json({ ok: true, ...(await noticeOf()) });
    if (me.role === "user" && action === "noticeSeen") {
      const sn = (await get("seen:" + me.username)) || { a: [], x: [] }, ids = (Array.isArray(body.ids) ? body.ids : []).map((x) => clip(x, 200)).filter(Boolean).slice(0, 300);
      const key = body.kind === "hw" ? "a" : "x"; sn[key] = [...new Set([...(sn[key] || []), ...ids])].slice(-400);
      await set("seen:" + me.username, sn); return json({ ok: true });
    }
    if (me.role === "user" && action === "examBegin") {
      const mins = Math.max(1, Math.min(300, Math.floor(Number(body.minutes)) || 0)); if (!mins) return json({ ok: true });
      await set("pstart:" + me.username, { title: clip(body.paper, 80) || "Exam paper", subject: SUBJECTS.includes(body.subject) ? body.subject : "", level: LEVELS.includes(body.level) ? body.level : "", at: Date.now(), minutes: mins }); return json({ ok: true });
    }
    if (me.role === "user" && action === "examEnd") { await store.delete("pstart:" + me.username); return json({ ok: true }); }

    // ---------- games (v1.15.0): leaderboard, houses, missions, daily challenge
    const firstOf = (u) => String(u.fullName || u.username).trim().split(/\s+/)[0].slice(0, 20);
    const initialOf = (u) => { const w = String(u.fullName || "").trim().split(/\s+/); return w.length > 1 ? w[w.length - 1][0].toUpperCase() + "." : ""; };
    const cleanMission = (m) => ({ id: m.id, title: m.title, emoji: m.emoji, type: m.type, n: m.n, subject: m.subject || "", level: m.level || "", from: m.from, to: m.to, badge: m.badge || m.title });
    // Ranks with ties shared (1, 2, 2, 4).
    const ranked = (rows) => { rows.sort((a, b) => b.ws - a.ws || a.name.localeCompare(b.name)); let r = 0; rows.forEach((x, i) => { if (i === 0 || x.ws !== rows[i - 1].ws) r = i + 1; x.rank = r; }); return rows; };
    if (me.role === "user" && action === "game") {
      const cfg = await gameCfg(), now = Date.now(), wk = weekStart(now), today = isoDay(now), yr = yearOf(me.user);
      const users = (await vals("user:")).map((x) => x.v).filter((u) => u && u.status === "active");
      const cards = new Map((await vals("lb:")).map((x) => [x.key.slice(3), x.v]));
      const wsOf = (u) => { const c = cards.get(u.username); return c && c.wk === wk ? Number(c.ws) || 0 : 0; };
      let board = null;
      if (cfg.lb) {
        const rows = ranked(users.filter((u) => yearOf(u) === yr).map((u) => ({ u, name: firstOf(u), ws: wsOf(u), h: Number.isInteger(u.house) ? u.house : null })).filter((x) => x.ws > 0));
        const top = rows.slice(0, 10), dup = new Map(); top.forEach((x) => dup.set(x.name, (dup.get(x.name) || 0) + 1));
        const mine = rows.find((x) => x.u.username === me.username);
        board = { top: top.map((x) => ({ rank: x.rank, name: x.name + (dup.get(x.name) > 1 ? " " + initialOf(x.u) : ""), ws: x.ws, h: cfg.houses ? x.h : null, me: x.u.username === me.username })), me: mine ? { rank: mine.rank, ws: mine.ws } : { rank: 0, ws: 0 }, n: rows.length };
      }
      let houses = null;
      if (cfg.houses) { houses = cfg.hn.map((name, h) => ({ h, name, n: 0, ws: 0, s: 0 })); for (const u of users) if (Number.isInteger(u.house) && houses[u.house]) { const c = cards.get(u.username), x = houses[u.house]; x.n++; x.ws += wsOf(u); x.s += (c && Number(c.s)) || 0; } }
      const missions = (await vals("mis:")).map((x) => x.v).filter((m) => m && (!m.level || m.level === yr) && m.from <= today && m.to >= today).sort((a, b) => a.to.localeCompare(b.to)).map(cleanMission);
      const p = (await get("progress:" + me.username)) || {};
      const dcReady = !!cfg.dc && (await lidx()).some((x) => x.status === "published" && x.kind !== "exam" && (x.level || "b7") === yr && x.nq > 0);
      return json({ ok: true, cfg, week: wk, today, board, houses, dcReady, myHouse: Number.isInteger(me.user.house) ? me.user.house : null, missions, dcToday: (p.dc || {})[today] || null });
    }
    if (me.role === "user" && action === "houseJoin") {
      const cfg = await gameCfg(); if (!cfg.houses) return fail("Houses are switched off.");
      if (Number.isInteger(me.user.house)) return fail("You are already in a house. Ask your teacher if you need to move.");
      const h = Number(body.h); if (!Number.isInteger(h) || h < 0 || h > 3) return fail("Choose a house.");
      me.user.house = h; await set("user:" + me.username, me.user); return json({ ok: true, house: h });
    }
    // Daily challenge: the same 5 multiple-choice questions for every learner in a year on a given day, one from each of 5 lessons,
    // spread over the subjects. The set is built once a day and kept. Answers stay on the server until the learner hands in.
    const dcSet = async (yr, today) => {
      const key = "dcq:" + today + ":" + yr, have = await get(key); if (have) return have;
      let seed = 0; for (const ch of today + "|" + yr) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
      const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) | 0; return ((seed >>> 8) & 0xffffff) / 0x1000000; };
      const shuf = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const bySub = new Map(); for (const x of await lidx()) if (x.status === "published" && x.kind !== "exam" && (x.level || "b7") === yr && x.nq > 0) { if (!bySub.has(x.subject)) bySub.set(x.subject, []); bySub.get(x.subject).push(x.id); }
      const lists = shuf([...bySub.values()].map(shuf)), order = []; for (let i = 0; order.length < 12 && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && order.length < 12) order.push(l[i]);
      const qs = [];
      for (const id of order) { if (qs.length >= 5) break; const l = await get("lesson:" + id); if (!l) continue; const mc = (l.questions || []).filter((q) => q.t === "mcq" && !/\b(all|none) of the above\b/i.test(q.o.join(" "))); if (!mc.length) continue; const q = mc[Math.floor(rnd() * mc.length)]; qs.push({ q: q.q, o: q.o, c: q.c, e: q.e || "", lid: l.id, sid: l.subject, topic: l.topic || "" }); }
      if (qs.length < 3) return null;
      const out = { date: today, level: yr, qs }; await set(key, out); return out;
    };
    if (me.role === "user" && (action === "dcGet" || action === "dcSubmit")) {
      const cfg = await gameCfg(); if (!cfg.dc) return fail("The daily challenge is switched off.");
      const today = isoDay(Date.now()), yr = yearOf(me.user), p = (await get("progress:" + me.username)) || {}, done = (p.dc || {})[today];
      const set_ = await dcSet(yr, today); if (!set_) return fail("There are not enough questions for a daily challenge yet. Come back soon!");
      const review = () => set_.qs.map((q) => ({ c: q.c, e: q.e }));
      if (action === "dcGet") return json({ ok: true, date: today, questions: set_.qs.map((q) => ({ q: q.q, o: q.o, sid: q.sid, topic: q.topic })), done: done || null, review: done ? review() : null });
      if (done) return fail("You have already done today's challenge. Come back tomorrow!", 409);
      if (body.date && body.date !== today) return fail("A new day has started. Open the new daily challenge.", 409);
      const a = (Array.isArray(body.answers) ? body.answers : []).slice(0, set_.qs.length).map((x) => (Number.isInteger(x) ? x : -1));
      const c = set_.qs.filter((q, i) => a[i] === q.c).length, n = set_.qs.length;
      p.dc = p.dc || {}; p.dc[today] = { c, n, a, t: Date.now() };
      const dk = Object.keys(p.dc).sort(); while (dk.length > 120) delete p.dc[dk.shift()];
      p.days = p.days || {}; const d = (p.days[today] = p.days[today] || { r: 0, q: 0, ok: 0, t: 0 }); d.s = (Number(d.s) || 0) + 2 * c;
      p.stars = starsOf(p); await set("progress:" + me.username, p); await set("lb:" + me.username, lbCard(p));
      return json({ ok: true, c, n, stars: 2 * c, result: p.dc[today], review: review() });
    }
    if (me.role === "user" && ["asgList", "asgGet", "asgStart", "asgSubmit", "asgAddPages", "asgPages", "asgSeen", "asgDl"].includes(action)) {
      const okL = allowedFor(me);
      if (action === "asgList") {
        const mine = await mySubs(me.username), out = [];
        for (const a of await allAsg()) { if (a.level && !okL.includes(a.level)) continue; const m = mine.get(a.id); if (a.closed && !m) continue; out.push({ ...asgPub(a), instructions: undefined, sub: metaPub(m) }); }
        return json({ ok: true, assignments: out });
      }
      const a = await get("asg:" + clip(body.aid, 40)); if (!a || (a.level && !okL.includes(a.level))) return fail("Not found.", 404);
      const m = await get(subKey(me.username, a.id));
      const stKey = "astart:" + me.username + ":" + a.id, timed = (a.minutes || 0) > 0;
      if (action === "asgStart") {
        if (!timed || m) return json({ ok: true });
        if (a.closed) return fail("This is closed.");
        let st = await get(stKey); if (!st) { st = { t: Date.now() }; await set(stKey, st); } return json({ ok: true, left: Math.max(0, a.minutes * 60 - Math.floor((Date.now() - st.t) / 1000)) });
      }
      if (action === "asgGet") {
        const st = timed && !m ? await get(stKey) : null, left = st ? Math.max(0, a.minutes * 60 - Math.floor((Date.now() - st.t) / 1000)) : null;
        if (timed && !m && (!st || left <= 0)) return json({ ok: true, assignment: { ...asgPub(a), blocks: [] }, sub: null, scheme: null, started: !!st, expired: !!st && left <= 0, left: left || 0 });
        const b = (await get("asgb:" + a.id)) || { blocks: [], scheme: {} }, ans = m ? ((await get(ansKey(me.username, a.id))) || {}).ans || {} : {};
        const sh = a.showScheme || "marked", showS = sh === "submit" ? !!m : sh === "marked" ? !!m && m.status === "marked" : false, done = m && m.status === "marked";
        return json({ ok: true, assignment: { ...asgPub(a), blocks: b.blocks || [] }, sub: m ? { ...metaPub(m), ans, qm: done ? m.qm || {} : {}, qf: done ? m.qf || {} : {} } : null, scheme: showS ? b.scheme || {} : null, started: true, expired: false, left });
      }
      if (action === "asgPages") { if (!m) return json({ ok: true, n: 0, anno: null }); if (body.i !== undefined) { const k = Math.floor(Number(body.i)); const p = k >= 0 && k < (m.pages || 0) ? await get(pgKey(me.username, a.id, k)) : null; return json({ ok: true, d: p ? p.d : "" }); } const an = m.status === "marked" && m.pages ? await get("anno:" + me.username + ":" + a.id) : null; return json({ ok: true, n: m.pages || 0, anno: an ? an.pages : null }); }
      if (action === "asgAddPages") {
        if (!m) return fail("Hand in your work first, then add more pages."); if (a.closed) return fail("This is closed.");
        if (timed && Date.now() > m.at + 15 * 60000) return fail("The time for adding pages has passed.");
        const pgs = Array.isArray(body.pages) ? body.pages : []; if (!pgs.length) return fail("Choose at least one page."); if (pgs.length > 8) return fail("Send at most 8 pages at a time.");
        if ((m.pages || 0) + pgs.length > 40) return fail("A hand-in can have at most 40 pages.");
        let tot2 = 0; for (const d of pgs) { if (typeof d !== "string" || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d)) return fail("Only photos or scans (JPEG) can be uploaded."); if (d.length > 1_100_000) return fail("One page is too large. Retake it a little further away or with less detail."); tot2 += d.length; }
        if (tot2 > 6_000_000) return fail("These pages are too large together. Send fewer at a time.");
        const at0 = m.pages || 0; for (let i = 0; i < pgs.length; i++) await set(pgKey(me.username, a.id, at0 + i), { d: pgs[i] });
        m.pages = at0 + pgs.length; m.bytes = (m.bytes || 0) + tot2; m.added = (m.added || 0) + pgs.length; m.addedAt = Date.now(); await set(subKey(me.username, a.id), m);
        return json({ ok: true, sub: metaPub(m) });
      }
      if (action === "asgDl") { if (m && !m.dl) { m.dl = true; await set(subKey(me.username, a.id), m); } return json({ ok: true }); }
      if (action === "asgSeen") { if (m && (m.status === "marked" || m.status === "returned") && !m.seen) { m.seen = true; await set(subKey(me.username, a.id), m); } return json({ ok: true }); }
      // asgSubmit: typed answers and/or photos
      if (a.closed) return fail("This is closed.");
      if (m && m.status === "marked") return fail("This has already been marked.");
      if (timed && !m && !(await get(stKey))) return fail("Press Start first.");
      if (timed && m && m.status === "submitted") return fail("You have already handed this in. Your answers are locked.");
      const b = (await get("asgb:" + a.id)) || { blocks: [] }, qids = new Set((b.blocks || []).filter((x) => x.k === "q").map((x) => x.id)); qids.add("all");
      const raw = body.ans && typeof body.ans === "object" ? body.ans : {}, ans = {}; let size = 0;
      for (const [k, v] of Object.entries(raw)) { if (!qids.has(k) || typeof v !== "string" || !v.trim()) continue; ans[k] = v.slice(0, 8000); size += ans[k].length; }
      if (size > 150000) return fail("The answers are too long.");
      const keep = !!(body.keep && m && (m.pages || 0) > 0), pages = Array.isArray(body.pages) ? body.pages : [], mode = a.mode || "both";
      if (pages.length > 8) return fail("Send at most 8 pages at a time.");
      let total = 0;
      for (const d of pages) { if (typeof d !== "string" || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d)) return fail("Only photos or scans (JPEG) can be uploaded."); if (d.length > 1_100_000) return fail("One page is too large. Retake it a little further away or with less detail."); total += d.length; }
      if (total > 6_000_000) return fail("These pages are too large together. Send fewer at a time.");
      const st1 = timed ? await get(stKey) : null, expiredNow = !!(st1 && Date.now() > st1.t + a.minutes * 60000);
      if (!expiredNow && !keep && !pages.length && !Object.keys(ans).length) return fail(mode === "photo" ? "Add at least one photo of your work." : "Write at least one answer first.");
      if (!expiredNow && !keep && mode === "photo" && !pages.length) return fail("Add at least one photo of your work.");
      if (!keep && m && (m.pages || 0) > 0) await store.deletePrefix("subp:" + me.username + ":" + a.id + ":");
      for (let i = 0; !keep && i < pages.length; i++) await set(pgKey(me.username, a.id, i), { d: pages[i] });
      await set(ansKey(me.username, a.id), { ans });
      const st0 = timed ? await get(stKey) : null, over = !!(st0 && Date.now() > st0.t + a.minutes * 60000 + 120000);
      const late = !!(a.due && Date.now() > new Date(a.due + "T23:59:59").getTime() + 86400000), took = Math.max(0, Math.min(86400, Math.floor(Number(body.took)) || 0));
      const nm = { aid: a.id, username: me.username, fullName: me.user.fullName || "", status: "submitted", pages: keep ? m.pages : pages.length, at: Date.now(), late, over, bytes: keep ? m.bytes || 0 : total, added: keep ? m.added || 0 : 0, cleared: m ? m.cleared : undefined, dl: m ? m.dl : undefined, took: st0 ? Math.min(a.minutes * 60 + 120, Math.floor((Date.now() - st0.t) / 1000)) : took, na: Object.keys(ans).length, feedback: m ? m.feedback || "" : "" };
      await set(subKey(me.username, a.id), nm); if (timed) await store.delete(stKey);
      return json({ ok: true, sub: metaPub(nm) });
    }


    // ---------- admin actions
    if (me.role !== "admin") return fail("Not allowed.", 403);

    // ---------- admin actions
    if (me.role !== "admin") return fail("Not allowed.", 403);

    // ---- homework and written papers (administrator side)
    const cleanBlocks = (raw) => {
      const out = []; let tot = 0;
      for (const x of (Array.isArray(raw) ? raw : []).slice(0, 250)) {
        const k = x && (x.k === "sec" || x.k === "q" ? x.k : "t"), text = clip(x && x.text, 6000), label = clip(x && x.label, 30), id = clip(x && x.id, 12).replace(/[^A-Za-z0-9_-]/g, "");
        if (!text && !label) continue; tot += text.length;
        const o = { k, text, label };
        if (k === "sec") o.intro = clip(x.intro, 1500);
        if (k === "q") { o.id = id || "q" + out.length; const mk = Number(x.marks) || 0; o.marks = mk >= 0 && mk <= 100 && Math.round(mk * 2) === mk * 2 ? mk : 0; o.lines = Math.max(1, Math.min(40, Math.floor(Number(x.lines)) || 4)); }
        out.push(o);
      }
      const seen = new Set(); for (const o of out) if (o.k === "q") { while (seen.has(o.id)) o.id += "x"; seen.add(o.id); }
      return tot > 120000 ? null : out;
    };
    if (action === "liveList") {
      const now = Date.now(), out = [], users = new Map((await vals("user:")).map((x) => [x.v.username, x.v])), asgs = new Map((await allAsg()).map((x) => [x.id, x]));
      for (const { key, v } of await vals("astart:")) { const [, u, aid] = key.split(":"), a = asgs.get(aid), us = users.get(u); if (!a || !us) { await store.delete(key); continue; } out.push({ username: u, fullName: us.fullName || "", title: a.title, kind: a.type === "paper" ? "Paper 2" : "Homework", subject: a.subject, level: a.level || us.level || "", end: v.t + a.minutes * 60000 }); }
      for (const { key, v } of await vals("pstart:")) { const u = key.slice(7), us = users.get(u); if (!us || now > v.at + v.minutes * 60000 + 6 * 3600000) { await store.delete(key); continue; } out.push({ username: u, fullName: us.fullName || "", title: v.title, kind: "Paper 1", subject: v.subject, level: v.level, end: v.at + v.minutes * 60000 }); }
      out.sort((x, y) => x.end - y.end); return json({ ok: true, now, live: out.filter((x) => x.end > now), timeUp: out.filter((x) => x.end <= now && now - x.end < 6 * 3600000) });
    }
    const clearPhotos = async (m) => { await store.deletePrefix("subp:" + m.username + ":" + m.aid + ":"); await store.delete("anno:" + m.username + ":" + m.aid); m.cleared = (m.cleared || 0) + (m.pages || 0); m.pages = 0; m.bytes = 0; m.clearedAt = Date.now(); await set(subKey(m.username, m.aid), m); };
    const autoClean = async (subs) => {
      const days = (await get("cfg:photoKeep")) || 0; if (!days) return 0; let n = 0;
      for (const m of subs) { if (n >= 8) break; if (m.status === "marked" && m.pages > 0 && m.markedAt && Date.now() - m.markedAt > days * 864e5) { await clearPhotos(m); n++; } }
      return n;
    };
    if (action === "storageList") {
      const subs = (await vals("sub:")).map((x) => x.v); await autoClean(subs); const asgs = await allAsg(), days = (await get("cfg:photoKeep")) || 0, est = (m) => m.bytes || (m.pages || 0) * 300000;
      const rows = asgs.map((a) => { const mine = subs.filter((m) => m.aid === a.id), withP = mine.filter((m) => m.pages > 0), mk = withP.filter((m) => m.status === "marked"); return { id: a.id, title: a.title, type: a.type || "homework", subject: a.subject, level: a.level || "", subs: mine.length, photos: withP.reduce((t, m) => t + m.pages, 0), bytes: withP.reduce((t, m) => t + est(m), 0), markedWith: mk.length, markedDl: mk.filter((m) => m.dl).length, cleared: mine.filter((m) => m.cleared).length }; });
      return json({ ok: true, rows, days, totalBytes: rows.reduce((t, r) => t + r.bytes, 0) });
    }
    if (action === "storageSet") { const d = Math.floor(Number(body.days)); if (![0, 14, 30, 60, 90].includes(d)) return fail("Choose 0, 14, 30, 60 or 90 days."); await set("cfg:photoKeep", d); return json({ ok: true }); }
    if (action === "photosClear") {
      const scope = ["downloaded", "marked", "one"].includes(body.scope) ? body.scope : "downloaded", aid = clip(body.aid, 40), u = normUser(body.username);
      let todo = (await vals("sub:")).map((x) => x.v).filter((m) => m.pages > 0 && (!aid || m.aid === aid) && (scope === "one" ? m.username === u && m.aid === aid : m.status === "marked" && (scope === "marked" || m.dl)));
      const left = Math.max(0, todo.length - 20); for (const m of todo.slice(0, 20)) await clearPhotos(m);
      return json({ ok: true, cleared: Math.min(20, todo.length), remaining: left });
    }
    if (action === "asgAdminList") {
      await autoClean((await vals("sub:")).map((x) => x.v));
      const subs = (await vals("sub:")).map((x) => x.v), out = [];
      for (const a of await allAsg()) { const mine = subs.filter((m) => m.aid === a.id); out.push({ ...asgPub(a), submitted: mine.filter((m) => m.status === "submitted").length, marked: mine.filter((m) => m.status === "marked").length, returned: mine.filter((m) => m.status === "returned").length }); }
      return json({ ok: true, assignments: out });
    }
    if (action === "asgAdminGet") {
      const a = await get("asg:" + clip(body.aid, 40)); if (!a) return fail("Not found.", 404);
      const b = (await get("asgb:" + a.id)) || { blocks: [], scheme: {} };
      return json({ ok: true, assignment: { ...asgPub(a), blocks: b.blocks || [], scheme: b.scheme || {} } });
    }
    if (action === "asgSave") {
      const title = clip(body.title, 120); if (!title) return fail("Enter a name.");
      const subject = SUBJECTS.includes(body.subject) ? body.subject : ""; if (!subject) return fail("Choose a subject.");
      const type = body.type === "paper" ? "paper" : "homework", level = LEVELS.includes(body.level) ? body.level : "";
      const blocks = cleanBlocks(body.blocks); if (!blocks) return fail("The text is too long. Split it into two.");
      const qs = blocks.filter((x) => x.k === "q"), sum = qs.reduce((t, q) => t + q.marks, 0);
      let max = Math.floor(Number(body.max)); if (sum > 0) max = sum; if (!(max >= 1 && max <= 1000)) return fail("Maximum score must be between 1 and 1000.");
      const due = /^\d{4}-\d{2}-\d{2}$/.test(String(body.due || "")) ? String(body.due) : "";
      const mode = ["typed", "photo", "both"].includes(body.mode) ? body.mode : "both", showScheme = ["marked", "submit", "never"].includes(body.showScheme) ? body.showScheme : "marked";
      const minutes = Math.max(0, Math.min(300, Math.floor(Number(body.minutes)) || 0));
      const scheme = {}; for (const q of qs) { const t = clip(body.scheme && body.scheme[q.id], 3000); if (t) scheme[q.id] = t; }
      const id = clip(body.id, 40) || "a" + rid(5), old = await get("asg:" + id);
      if (clip(body.id, 40) && !old) return fail("Not found.", 404);
      if (!blocks.length && !clip(body.instructions, 4000)) return fail("Add the questions or some instructions.");
      const a = { id, type, title, subject, level, instructions: clip(body.instructions, 4000), max, due, closed: !!body.closed, minutes, mode, showScheme, nq: qs.length, createdAt: old ? old.createdAt : Date.now() };
      await set("asg:" + id, a); await set("asgb:" + id, { blocks, scheme }); return json({ ok: true, id });
    }
    if (action === "asgDelete") {
      const id = clip(body.aid, 40); if (!(await get("asg:" + id))) return fail("Not found.", 404);
      for (const { v: m } of await vals("sub:")) if (m.aid === id) { await store.deletePrefix("subp:" + m.username + ":" + id + ":"); await store.deletePrefix("draft:" + id + ":"); await store.delete("anno:" + m.username + ":" + id); await store.delete(ansKey(m.username, id)); await store.delete(subKey(m.username, id)); }
      for (const { v: u } of await vals("user:")) if (u && u.username) await store.delete("astart:" + u.username + ":" + id);
      await store.delete("asg:" + id); await store.delete("asgb:" + id); return json({ ok: true });
    }
    if (action === "asgSubs") {
      const id = clip(body.aid, 40), a = await get("asg:" + id); if (!a) return fail("Not found.", 404);
      const subs = [], have = new Set();
      for (const { v: m } of await vals("sub:")) if (m.aid === id) { have.add(m.username); subs.push({ username: m.username, fullName: m.fullName || "", status: m.status, pages: m.pages || 0, na: m.na || 0, at: m.at, late: !!m.late, added: m.added || 0, score: m.score ?? null, markedAt: m.markedAt || null }); }
      const drafts = (await store.list({ prefix: "draft:" + id + ":" })).blobs.map((x) => x.key.split(":")[2]);
      const missing = []; for (const { v: u } of await vals("user:")) if (u && u.status === "active" && !have.has(u.username) && (!a.level || allowedFor({ role: "user", user: u }).includes(a.level))) missing.push({ username: u.username, fullName: u.fullName || "" });
      subs.sort((x, y) => (x.status === "submitted" ? 0 : 1) - (y.status === "submitted" ? 0 : 1) || x.at - y.at);
      return json({ ok: true, assignment: asgPub(a), subs, missing, drafts });
    }
    if (action === "asgDraft") {
      const id = clip(body.aid, 40), u = normUser(body.username); if (!(await get(subKey(u, id)))) return fail("Submission not found.", 404);
      const d = { qm: body.qm && typeof body.qm === "object" ? body.qm : {}, qf: body.qf && typeof body.qf === "object" ? body.qf : {}, feedback: clip(body.feedback, 3000), score: body.score === "" || body.score == null ? "" : Number(body.score) || 0, src: ["q", "t", "qt"].includes(body.src) ? body.src : "q", anno: body.anno && typeof body.anno === "object" ? body.anno : {}, at: Date.now() };
      if (JSON.stringify(d).length > 480000) return fail("Too many marks to save as a draft."); await set("draft:" + id + ":" + u, d); return json({ ok: true, at: d.at });
    }
    if (action === "asgAnno") {
      const id = clip(body.aid, 40), u = normUser(body.username), m = await get(subKey(u, id)); if (!m) return fail("Submission not found.", 404);
      const out = {}, num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0)), COL = /^#[0-9a-fA-F]{6}$/;
      for (const [pi, arr] of Object.entries(body.pages && typeof body.pages === "object" ? body.pages : {})) { const i = Math.floor(Number(pi)); if (!(i >= 0 && i < (m.pages || 0)) || !Array.isArray(arr)) continue; out[i] = arr.slice(0, 300).map((x) => { const k = ["p", "h", "t", "x", "n"].includes(x && x.k) ? x.k : null; if (!k) return null; const o = { k, c: COL.test(x.c) ? x.c : "#d62828" }; if (k === "p" || k === "h") { o.w = num(x.w, 1, 30); o.pts = (Array.isArray(x.pts) ? x.pts : []).slice(0, 400).map((q) => [Math.round(num(q && q[0], 0, 1) * 10000) / 10000, Math.round(num(q && q[1], 0, 1) * 10000) / 10000]); } else { o.x = num(x.x, 0, 1); o.y = num(x.y, 0, 1); if (k === "t") o.v = Math.round(num(x.v, 0, 100) * 2) / 2; if (k === "n") o.s = clip(x.s, 80); } return o; }).filter(Boolean); }
      if (JSON.stringify(out).length > 400000) return fail("Too many marks on these pages.");
      await set("anno:" + u + ":" + id, { pages: out }); return json({ ok: true });
    }
    if (action === "asgSubGet" || action === "asgMark" || action === "asgReturn" || action === "asgSubDelete") {
      const id = clip(body.aid, 40), u = normUser(body.username), a = await get("asg:" + id), m = await get(subKey(u, id));
      if (!a || !m) return fail("Submission not found.", 404);
      const b = (await get("asgb:" + id)) || { blocks: [], scheme: {} };
      if (action === "asgSubGet") { if (body.i !== undefined) { const k = Math.floor(Number(body.i)); const p = k >= 0 && k < (m.pages || 0) ? await get(pgKey(u, id, k)) : null; return json({ ok: true, d: p ? p.d : "" }); } const ans = ((await get(ansKey(u, id))) || {}).ans || {}; const an = await get("anno:" + u + ":" + id), dr = await get("draft:" + id + ":" + u); return json({ ok: true, assignment: { ...asgPub(a), blocks: b.blocks || [], scheme: b.scheme || {} }, sub: { ...m, pages: undefined, n: m.pages || 0 }, np: m.pages || 0, ans, anno: an ? an.pages : {}, draft: dr || null }); }
      if (action === "asgSubDelete") { await store.deletePrefix("subp:" + u + ":" + id + ":"); await store.delete("anno:" + u + ":" + id); await store.delete("draft:" + id + ":" + u); await store.delete(ansKey(u, id)); await store.delete(subKey(u, id)); await store.delete("astart:" + u + ":" + id); return json({ ok: true }); }
      if (action === "asgReturn") { m.status = "returned"; m.feedback = clip(body.feedback, 3000); m.seen = false; delete m.score; delete m.qm; delete m.qf; await set(subKey(u, id), m); return json({ ok: true }); }
      const qs = (b.blocks || []).filter((x) => x.k === "q" && x.marks > 0);
      let score;
      if (body.qm && typeof body.qm === "object" && qs.length) {
        const qm = {}, qf = {}; let tot = 0;
        for (const q of qs) { const v = body.qm[q.id]; if (v === "" || v == null) continue; const n = Number(v); if (!(n >= 0 && n <= q.marks) || Math.round(n * 2) !== n * 2) return fail("Mark for " + (q.label || q.id) + " must be from 0 to " + q.marks + " (halves allowed)."); qm[q.id] = n; tot += n; }
        for (const q of (b.blocks || []).filter((x) => x.k === "q")) { const f = clip(body.qf && body.qf[q.id], 600); if (f) qf[q.id] = f; }
        const bonus = Number(body.bonus) || 0; if (!(bonus >= 0 && bonus <= a.max) || Math.round(bonus * 2) !== bonus * 2) return fail("The ticks total must be from 0 to " + a.max + " (halves allowed)."); if (tot + bonus > a.max) return fail("The total (" + (tot + bonus) + ") is more than the maximum (" + a.max + ").");
        score = tot + bonus; m.qm = qm; m.qf = qf; m.tick = bonus;
      } else {
        score = Number(body.score);
        if (!(score >= 0 && score <= a.max) || Math.round(score * 2) !== score * 2) return fail("Score must be from 0 to " + a.max + " (halves allowed).");
      }
      m.status = "marked"; m.score = score; m.feedback = clip(body.feedback, 3000); m.markedAt = Date.now(); m.seen = false; m.added = 0; await set(subKey(u, id), m); await store.delete("draft:" + id + ":" + u); return json({ ok: true, score });
    }


    // ---------- lessons (administrator side)
    if (action === "lessonSave") {
      const id = clip(body.id, 40), old = id ? await get("lesson:" + id) : null;
      if (id && !old) return fail("Lesson not found.", 404);
      const r = cleanLesson(body, old); if (r.error) return fail(r.error);
      await set("lesson:" + r.out.id, r.out); await idxApply([r.out]); return json({ ok: true, id: r.out.id });
    }
    if (action === "lessonDelete") {
      const id = clip(body.id, 40); if (!(await get("lesson:" + id))) return fail("Lesson not found.", 404);
      await store.delete("lesson:" + id);
      if (/^b[789]-/.test(id)) { const g = (await get("seedgone")) || []; if (!g.includes(id)) { g.push(id); await set("seedgone", g.slice(-3000)); } }
      await idxApply([], [id]); return json({ ok: true });
    }
    if (action === "lessonMove") {
      // drag-and-drop: change the order and/or topic of up to 20 lessons per request (keeps each request inside the database-query allowance)
      const mv = (Array.isArray(body.moves) ? body.moves : []).slice(0, 20), put = [], ids = [];
      for (const m of mv) {
        const id = clip(m && m.id, 40), l = id ? await get("lesson:" + id) : null; if (!l) continue;
        if (Number.isFinite(Number(m.order))) l.order = Math.max(0, Math.min(1e6, Math.round(Number(m.order))));
        if (typeof m.topic === "string") l.topic = clip(m.topic, 120);
        l.updatedAt = Date.now(); await set("lesson:" + id, l); put.push(l); ids.push(id);
      }
      if (put.length) { const c = new Set((await get("lcustom")) || []); ids.forEach((i) => c.add(i)); await set("lcustom", [...c].slice(-6000)); await idxApply(put); }
      return json({ ok: true, moved: put.length });
    }
    if (action === "topicOrder") {
      const key = clip(body.key, 60); if (!/^[a-z]+\|b[789]$/.test(key)) return fail("Bad topic group.");
      const list = (Array.isArray(body.list) ? body.list : []).map((x) => clip(x, 120)).filter(Boolean).slice(0, 300);
      const t = (await get("torder")) || {}; t[key] = list; await set("torder", t); return json({ ok: true });
    }
    if (action === "lessonStatus") {
      const id = clip(body.id, 40), l = await get("lesson:" + id); if (!l) return fail("Lesson not found.", 404);
      const st = body.status === "published" ? "published" : "draft";
      l.status = st; l.updatedAt = Date.now(); await set("lesson:" + id, l); await idxApply([l]); return json({ ok: true });
    }

    // ---- admin two-step login
    if (action === "totpSetup") { const secret = b32enc(crypto.randomBytes(20)); await set("admin2fa", { secret, enabled: false, last: 0 }); return json({ ok: true, secret, uri: `otpauth://totp/BECE%20Prep%20Zone:${encodeURIComponent(adminName)}?secret=${secret}&issuer=BECE%20Prep%20Zone` }); }
    if (action === "totpEnable" || action === "totpDisable") {
      const t2 = await get("admin2fa"); if (!t2) return fail("Start the setup first.");
      const st = totpStep(t2.secret, String(body.code || "").replace(/\s/g, "")); if (st < 0) return fail("That code is not right. Check the time on your phone and try again.");
      if (action === "totpEnable") { t2.enabled = true; t2.last = st; await set("admin2fa", t2); } else await store.delete("admin2fa");
      return json({ ok: true });
    }

    if (action === "listUsers") {
      const { blobs } = await store.list({ prefix: "user:" });
      const users = [];
      for (const b of blobs) {
        const u = await get(b.key); if (!u) continue;
        const p = (await get("progress:" + u.username)) || {}, sm = progSummary(p);
        const dp = decPw(u.pwEnc, env); if (dp.legacy && vaultKey(env)) { u.pwEnc = encPw(dp.pw, env); await set(b.key, u); }
        users.push({ username: u.username, fullName: u.fullName || "", phone: u.phone, pw: dp.pw, resetReq: u.resetReq || null, status: u.status, createdAt: u.createdAt, lastLogin: u.lastLogin, theme: u.theme, level: u.level || "b7", year: yearOf(u), stars: starsOf(p), lessonsDone: sm.readN, streak: streakLive(p), house: Number.isInteger(u.house) ? u.house : null, badges: Object.keys(p.badges || {}).length + Object.keys(p.mb || {}).length, lastSeen: u.lastSeen || u.lastLogin || 0, logins: u.logins || 0, sm });
      }
      users.sort((a, b) => b.createdAt - a.createdAt);
      return json({ ok: true, users, vaultSet: !!vaultKey(env), settings: { ...DEFAULT_SETTINGS, ...((await get("settings")) || {}) } });
    }

    if (action === "adminLearnerDetail") {
      const username = normUser(body.username), u = await get("user:" + username);
      if (!u) return fail("User not found.", 404);
      const p = (await get("progress:" + username)) || {};
      return json({ ok: true, user: { username: u.username, fullName: u.fullName || "", phone: u.phone, level: u.level || "b7", year: yearOf(u), status: u.status, createdAt: u.createdAt, lastLogin: u.lastLogin || 0, lastSeen: u.lastSeen || u.lastLogin || 0, logins: u.logins || 0 }, progress: p, sm: progSummary(p), stars: starsOf(p) });
    }
    if (action === "setStatus" || action === "deleteUser" || action === "adminResetPassword") {
      const username = normUser(body.username);
      const u = await get("user:" + username);
      if (!u) return fail("User not found.", 404);
      if (action === "setStatus") {
        if (!["active", "deactivated", "rejected", "pending"].includes(body.status)) return fail("Invalid status.");
        u.status = body.status; await set("user:" + username, u); return json({ ok: true });
      }
      if (action === "deleteUser") {
        await store.delete("user:" + username); await store.delete("progress:" + username); await store.delete("lb:" + username); if (u.phoneKey) await store.delete("regone:ph:" + u.phoneKey); if (u.dev) await store.delete("regone:dv:" + u.dev); await purgeSubs(username); return json({ ok: true });
      }
      const np = String(body.newPassword || "");
      const pp2 = pwProblem(np, username, ""); if (pp2) return fail(pp2);
      u.pass = hashPw(np); u.pwEnc = encPw(np, env); delete u.resetReq; await set("user:" + username, u); return json({ ok: true, vault: !!vaultKey(env) });
    }

    if (action === "adminResetProgress") {
      const username = normUser(body.username); const u = await get("user:" + username);
      if (!u) return fail("User not found.", 404);
      u.pe = (u.pe || 0) + 1; await set("user:" + username, u); await set("progress:" + username, {}); await store.delete("lb:" + username);
      return json({ ok: true });
    }
    if (action === "adminResetAllProgress") {
      const { blobs } = await store.list({ prefix: "user:" }); let n = 0;
      for (const b of blobs) { const u = await get(b.key); if (!u) continue; u.pe = (u.pe || 0) + 1; await set(b.key, u); await set("progress:" + u.username, {}); n++; }
      await store.deletePrefix("lb:");
      return json({ ok: true, reset: n });
    }

    if (action === "approveAll") {
      const { blobs } = await store.list({ prefix: "user:" }); let n = 0;
      for (const b of blobs) { const u = await get(b.key); if (u && u.status === "pending") { u.status = "active"; await set(b.key, u); n++; } }
      return json({ ok: true, approved: n });
    }


    if (action === "exportAll") {
      const { blobs } = await store.list({ prefix: "user:" }); const users = [];
      for (const b of blobs) { const u = await get(b.key); if (!u) continue; const { pass, pwEnc, ...rest } = u; users.push({ ...rest, progress: (await get("progress:" + u.username)) || {} }); }
      const asg = (await vals("asg:")).map((x) => x.v);
      const subs = (await vals("sub:")).map((x) => x.v);
      const lessons = (await vals("lesson:")).map((x) => x.v);
      const images = (await vals("img:")).map((x) => ({ id: x.key.slice(4), d: x.v.d }));
      return json({ ok: true, exportedAt: Date.now(), lessons, images, assignments: asg, submissions: subs, users, settings: (await get("settings")) || DEFAULT_SETTINGS, game: await gameCfg(), missions: (await vals("mis:")).map((x) => x.v) });
    }
    if (action === "imgSave") {
      const d = String(body.d || ""); if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d)) return fail("Only JPEG, PNG or WebP pictures.");
      if (d.length > 900000) return fail("That picture is too large. Use a smaller one.");
      const id = clip(body.id, 40).replace(/[^a-z0-9]/gi, "") || "i" + rid(5); await set("img:" + id, { d }); return json({ ok: true, id });
    }
    if (action === "imgDelete") { await store.delete("img:" + clip(body.id, 40)); return json({ ok: true }); }
    if (action === "seedList") {
      const sd = env.SEED; if (!sd) return json({ ok: true, parts: [] });
      return json({ ok: true, parts: sd.index.map((x, n) => ({ n, title: x.title, lessons: x.lessons })) });
    }
    if (action === "seedAdd") {
      // Built-in lessons: add only the ones that are not there yet. Never touch an existing lesson,
      // and (unless asked) do not bring back a built-in lesson the admin deleted on purpose.
      // Works in small batches so that a single request stays well inside the Worker's database-query allowance.
      const sd = env.SEED, part = sd && sd.parts[parseInt(body.n, 10)]; if (!part) return fail("That part of the built-in lessons was not found.", 404);
      const from = Math.max(0, parseInt(body.from, 10) || 0), STEP = 10, chunk = part.lessons.slice(from, from + STEP);
      const have = new Set((await store.list({ prefix: "lesson:" })).blobs.map((x) => x.key.slice(7)));
      const gone = new Set(body.includeDeleted ? [] : ((await get("seedgone")) || [])), custom = new Set(body.replace ? ((await get("lcustom")) || []) : []);
      let n = 0, already = 0, del = 0, upd = 0; const added = [], need = new Set(), wrote = [];
      for (const x of chunk) {
        const exists = have.has(x.id);
        if (exists && !body.replace) { already++; continue; }
        if (gone.has(x.id)) { del++; continue; }
        const r = cleanLesson({ ...x }, null); if (r.out) { r.out.id = x.id; if (exists && custom.has(x.id)) { const ex = await get("lesson:" + x.id); if (ex) { r.out.order = ex.order; r.out.topic = ex.topic; } } await set("lesson:" + x.id, r.out); wrote.push(r.out); if (exists) upd++; else { n++; added.push(x.id); } for (const pg of x.pages || []) for (const m of String(pg.body || "").matchAll(/\[\[img:([A-Za-z0-9]+)/g)) need.add(m[1]); }
      }
      if (added.length && body.includeDeleted) { const g = ((await get("seedgone")) || []).filter((i) => !added.includes(i)); await set("seedgone", g); }
      if (need.size) { const haveImg = new Set((await store.list({ prefix: "img:" })).blobs.map((x) => x.key.slice(4))); for (const im of part.images || []) if (need.has(im.id) && !haveImg.has(im.id)) await set("img:" + im.id, { d: im.d }); }
      // repair: lessons that were saved by an interrupted run but never reached the index are indexed here (a few at a time)
      const known = new Set((await lidx()).map((x) => x.id)), orphans = [];
      for (const id of have) { if (orphans.length >= 8) break; if (!known.has(id) && !wrote.some((w) => w.id === id)) { const l = await get("lesson:" + id); if (l) orphans.push(l); } }
      if (wrote.length || orphans.length) await idxApply([...wrote, ...orphans]);
      return json({ ok: true, added: n, updated: upd, already, deleted: del, next: from + STEP < part.lessons.length ? from + STEP : null });
    }
    if (action === "questionsAdd") {
      // Prepared questions are filed into the question bank of the right class, subject and strand/topic.
      // They are stored in bank lessons (at most 80 questions each); duplicates are skipped.
      const subject = SUBJECTS.includes(body.subject) ? body.subject : "", level = LEVELS.includes(body.level) ? body.level : "";
      const topic = clip(body.topic, 80); if (!subject || !level || !topic) return fail("Choose the class, the subject and the strand or topic.");
      const raw = (Array.isArray(body.questions) ? body.questions : []).slice(0, 60), good = [], rejected = [];
      for (let i = 0; i < raw.length; i++) { const r = cleanQuestion(raw[i], false); if (r.error) rejected.push(clip(raw[i] && raw[i].q, 50) + ": " + r.error); else good.push(r.out); }
      const isExam = !!body.exam, slug = topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "topic", pre = (isExam ? "ex-" : "bk-") + level + "-" + subject + "-" + slug + "-";
      const banks = (await vals("lesson:" + pre)).map((x) => x.v).sort((a, b) => a.id.localeCompare(b.id));
      const seen = new Set(); for (const b of banks) for (const q of b.questions) seen.add(normQ(q.q));
      const fresh = []; let dup = 0; for (const q of good) { const k = normQ(q.q); if (seen.has(k)) { dup++; continue; } seen.add(k); fresh.push(q); }
      let last = banks[banks.length - 1];
      const mk = (n) => ({ id: pre + String(n).padStart(2, "0"), subject, level, topic, kind: isExam ? "exam" : "bank", title: (isExam ? "Exam: " : "Question bank: ") + topic + (n > 1 ? " (" + n + ")" : ""), emoji: isExam ? "📝" : "🎯", order: 900 + n, status: "published", pages: [], questions: [], source: "Uploaded questions" });
      const touched = new Map(); if (last) touched.set(last.id, last);
      for (const q of fresh) {
        if (!last || last.questions.length >= 80) { const n = last ? parseInt(last.id.slice(pre.length), 10) + 1 : 1; if (n > 99) break; last = mk(n); }
        last.questions.push(q); touched.set(last.id, last);
      }
      const mins = isExam ? Math.max(0, Math.min(300, Math.floor(Number(body.minutes)) || 0)) : 0;
      const outs = []; for (const b of touched.values()) { const r = cleanLesson({ ...b }, null); if (r.out) { r.out.id = b.id; if (isExam) r.out.minutes = mins || b.minutes || 0; await set("lesson:" + b.id, r.out); outs.push(r.out); } }
      if (outs.length) await idxApply(outs);
      return json({ ok: true, added: fresh.length, duplicates: dup, rejected });
    }
    if (action === "userSetYear" && me.role === "admin") {
      const u = await get("user:" + normUser(body.username)); if (!u) return fail("Learner not found.", 404);
      if (!LEVELS.includes(body.year)) return fail("Choose JHS 1, 2 or 3."); u.year = body.year; u.level = body.year; await set("user:" + u.username, u); return json({ ok: true });
    }
    if (action === "importLessons") {
      for (const im of (Array.isArray(body.images) ? body.images : []).slice(0, 400)) { const id = clip(im && im.id, 40).replace(/[^a-z0-9]/gi, ""); if (id && /^data:image\/(jpeg|png|webp);base64,/.test(String(im.d || "")) && String(im.d).length <= 900000) await set("img:" + id, { d: im.d }); }
      const arr = Array.isArray(body.lessons) ? body.lessons : []; let n = 0; const outs = [];
      for (const x of arr.slice(0, 300)) { const r = cleanLesson({ ...x, id: x.id }, null); if (r.out) { if (x.id) r.out.id = clip(x.id, 40) || r.out.id; await set("lesson:" + r.out.id, r.out); outs.push(r.out); n++; } }
      if (outs.length) await idxApply(outs); return json({ ok: true, imported: n });
    }
    // ---------- games (teacher)
    if (action === "gameAdmin") {
      const now = Date.now(), wk = weekStart(now), cards = new Map((await vals("lb:")).map((x) => [x.key.slice(3), x.v]));
      const users = (await vals("user:")).map((x) => x.v).filter((u) => u && u.status === "active").map((u) => { const c = cards.get(u.username) || {}; return { username: u.username, fullName: u.fullName || "", year: yearOf(u), house: Number.isInteger(u.house) ? u.house : null, ws: c.wk === wk ? Number(c.ws) || 0 : 0, s: Number(c.s) || 0, ms: c.ms || {} }; });
      const missions = (await vals("mis:")).map((x) => cleanMission(x.v)).sort((a, b) => b.from.localeCompare(a.from));
      return json({ ok: true, cfg: await gameCfg(), week: wk, today: isoDay(now), users, missions });
    }
    if (action === "gameSettings") {
      const hn = (Array.isArray(body.hn) ? body.hn : []).slice(0, 4).map((x, i) => clip(x, 24) || GAME_DEFAULT.hn[i]);
      const g = { lb: !!body.lb, houses: !!body.houses, dc: !!body.dc, hn: GAME_DEFAULT.hn.map((d, i) => hn[i] || d) };
      await set("gamecfg", g); return json({ ok: true, cfg: g });
    }
    if (action === "missionSave") {
      const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");
      const title = clip(body.title, 80); if (!title) return fail("Give the mission a name.");
      const type = MTYPES.includes(body.type) ? body.type : ""; if (!type) return fail("Choose what learners must do.");
      const n = Math.floor(Number(body.n)); if (!(n >= 1 && n <= 1000)) return fail("The target must be a number from 1 to 1000.");
      const from = day(body.from), to = day(body.to); if (!from || !to) return fail("Choose the start and end dates."); if (to < from) return fail("The end date is before the start date.");
      const old = body.id ? await get("mis:" + clip(body.id, 20)) : null;
      const m = { id: old ? old.id : "m" + rid(4), title, emoji: clip(body.emoji, 4) || "🎯", type, n, subject: ["lessons", "tests", "topics"].includes(type) && SUBJECTS.includes(body.subject) ? body.subject : "", level: LEVELS.includes(body.level) ? body.level : "", from, to, badge: clip(body.badge, 40) || title, createdAt: old ? old.createdAt : Date.now() };
      await set("mis:" + m.id, m); return json({ ok: true, mission: cleanMission(m) });
    }
    if (action === "missionDelete") { await store.delete("mis:" + clip(body.id, 20)); return json({ ok: true }); }
    if (action === "userSetHouse") {
      const u = await get("user:" + normUser(body.username)); if (!u) return fail("Learner not found.", 404);
      const h = Number(body.h); if (h === -1) delete u.house; else if (Number.isInteger(h) && h >= 0 && h <= 3) u.house = h; else return fail("Choose a house.");
      await set("user:" + u.username, u); return json({ ok: true });
    }
    if (action === "setSettings") {
      const n = (v, lo, hi, d) => Math.min(hi, Math.max(lo, parseInt(v, 10) || d));
      const st = { mockq: n(body.mockq, 5, 100, 30), mockt: n(body.mockt, 5, 180, 45) };
      await set("settings", st); return json({ ok: true, settings: st });
    }

    return fail("Unknown action.", 404);
  }
}
