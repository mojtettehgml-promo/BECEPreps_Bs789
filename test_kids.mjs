import { createHandler, cleanQuestion, cleanLesson, starsOf } from "./src/core.mjs";
const mem = new Map();
const store = { async get(k) { return mem.has(k) ? JSON.parse(mem.get(k)) : null }, async setJSON(k, v) { mem.set(k, JSON.stringify(v)) }, async delete(k) { mem.delete(k) }, async deletePrefix(p) { for (const k of [...mem.keys()]) if (k.startsWith(p)) mem.delete(k) }, async list({ prefix }) { return { blobs: [...mem.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) } } };
const h = createHandler(() => store, { ADMIN_USERNAME: "Boss", ADMIN_PASSWORD: "S3cret!x", PASSWORD_VAULT_KEY: "vk" });
let n = 0;
const call = async (b, t) => { const r = await h(new Request("http://x/api", { method: "POST", headers: { ...(t ? { authorization: "Bearer " + t } : {}), "cf-connecting-ip": "7.7.7." + (++n) }, body: JSON.stringify(b) })); return { s: r.status, ...(await r.json()) } };
const ok = (c, m) => { if (!c) { console.error("FAIL", m); process.exitCode = 1 } else console.log("ok", m) };
const jpeg = "data:image/jpeg;base64,/9j/4AAQ";

// sign-up
let r = await call({ action: "register", username: "ama", password: "Strong#pass1", phone: "0241234567" }); ok(!r.ok, "full name is required");
r = await call({ action: "register", username: "ama", password: "Strong#pass1", phone: "0241234567", fullName: "Ama Mensah", level: "b9" }); ok(r.ok && r.pending, "learner registers (pending)");
r = await call({ action: "login", username: "ama", password: "Strong#pass1" }); ok(r.s === 403, "pending learner cannot sign in");
const adm = (await call({ action: "login", username: "boss", password: "S3cret!x" })).token; ok(!!adm, "admin signs in");
r = await call({ action: "approveAll" }, adm); ok(r.approved === 1, "approve all");
r = await call({ action: "login", username: "ama", password: "Strong#pass1" }); ok(r.ok && r.theme === "kente" && r.fullName === "Ama Mensah", "learner signs in with kid theme");
const tok = r.token;
r = await call({ action: "listUsers" }, adm); ok(r.users[0].pw === "Strong#pass1" && !("rank" in r.users[0]), "admin sees vault password, no ranks");

// lessons validation
const L1 = { subject: "sci", title: "Living Things", emoji: "🌱", order: 1, pages: [{ title: "What is life?", body: "## Hello\n**Plants** grow." }, { title: "More", body: "Animals move." }], questions: [
  { t: "mcq", q: "Which one is alive?", o: ["Rock", "Tree", "Chair"], c: 1, e: "Trees grow." },
  { t: "fib", q: "Plants make food by ___.", a: "photosynthesis|photo synthesis" },
  { t: "st", q: "About plants", parts: [{ q: "Name two parts of a plant.", m: 2, pts: ["root", "stem", "leaf"] }, { q: "What do roots do?", m: 1, a: "Take in water." }] }] };
r = await call({ action: "lessonSave", ...L1 }, tok); ok(r.s === 403, "learner cannot save lessons");
r = await call({ action: "lessonSave", ...L1, subject: "history" }, adm); ok(!r.ok, "unknown subject refused");
r = await call({ action: "lessonSave", ...L1, pages: [] }, adm); ok(!r.ok, "needs a reading page");
r = await call({ action: "lessonSave", ...L1, kind: "test", pages: [], status: "published", questions: [] }, adm); ok(r.ok, "a lesson can be published before its questions are uploaded"); await call({ action: "lessonDelete", id: r.id }, adm);
r = await call({ action: "lessonSave", ...L1, questions: [{ t: "mcq", q: "x", o: ["a", "a"], c: 0 }] }, adm); ok(!r.ok, "duplicate options refused");
r = await call({ action: "lessonSave", ...L1, questions: [{ t: "fib", q: "no blank", a: "x" }] }, adm); ok(!r.ok, "fill-in needs exactly one blank");
r = await call({ action: "lessonSave", ...L1, questions: [{ t: "tf", q: "True?", a: "t" }] }, adm); ok(!r.ok, "true/false type is not accepted");
r = await call({ action: "lessonSave", ...L1, status: "published", questions: [{ t: "st", q: "s", parts: [{ q: "a", m: 2 }] }] }, adm); ok(!r.ok, "structured part needs a model answer to publish");
r = await call({ action: "lessonSave", ...L1 }, adm); ok(r.ok && r.id, "draft lesson saved"); const id = r.id;
r = await call({ action: "lessonList" }, tok); ok(r.ok && r.lessons.length === 0, "learner does not see drafts");
r = await call({ action: "lessonGet", id }, tok); ok(r.s === 404, "learner cannot open a draft");
r = await call({ action: "lessonList" }, adm); ok(r.lessons.length === 1 && r.lessons[0].np === 2 && r.lessons[0].nq === 3 && r.lessons[0].status === "draft", "admin sees the draft with counts");
r = await call({ action: "lessonStatus", id, status: "published" }, adm); ok(r.ok, "publish");
r = await call({ action: "lessonList" }, tok); ok(r.lessons.length === 1 && r.lessons[0].title === "Living Things", "learner sees the published lesson");
r = await call({ action: "lessonGet", id }, tok); ok(r.ok && r.lesson.pages.length === 2 && r.lesson.questions[2].parts.length === 2, "learner opens it with pages and questions");
r = await call({ action: "subjectQs", subject: "sci", level: "b7" }, tok); ok(r.questions.length === 2 && r.questions.every((q) => q.t !== "st" && q.lid === id), "subject pool has MCQ and fill-in only");
r = await call({ action: "subjectQs", subject: "math" }, tok); ok(r.ok && r.questions.length === 0, "empty subject is empty");
r = await call({ action: "lessonSave", id, ...L1, title: "Living Things 2", status: "published" }, adm); ok(r.ok && r.id === id, "edit keeps the id");
r = await call({ action: "lessonList" }, tok); ok(r.lessons[0].title === "Living Things 2", "index updated");
ok(cleanQuestion({ t: "mcq", q: "x", o: ["a", "b"], c: 5 }).error, "bad correct index refused");

// v1.10.0: one sign-up request per phone number and per device
r = await call({ action: "register", username: "ama2", password: "Strong#pass7", phone: "0241234567", fullName: "Ama Again", level: "b9" }); ok(!r.ok && /already been sent/.test(r.error), "same phone cannot request twice");
r = await call({ action: "register", username: "yaw1", password: "Strong#pass8", phone: "0551110001", fullName: "Yaw One", level: "b7", dev: "devAAAAAAAA1" }); ok(r.ok && r.pending, "first request from a device works");
r = await call({ action: "register", username: "yaw2", password: "Strong#pass9", phone: "0551110002", fullName: "Yaw Two", level: "b7", dev: "devAAAAAAAA1" }); ok(!r.ok && /already been sent/.test(r.error), "same device cannot request twice");
await call({ action: "deleteUser", username: "yaw1" }, adm);
r = await call({ action: "register", username: "yaw2", password: "Strong#pass9", phone: "0551110002", fullName: "Yaw Two", level: "b7", dev: "devAAAAAAAA1" }); ok(r.ok, "deleting the request frees the phone and device");
await call({ action: "deleteUser", username: "yaw2" }, adm);
// progress
r = await call({ action: "saveState", progress: { stars: 7, lessons: { [id]: { read: true, b: { mcq: 5 } } } }, theme: "candy", pe: 0 }, tok); ok(r.ok, "progress saved");
r = await call({ action: "me" }, tok); ok(r.progress.stars === 7 && r.theme === "candy" && r.settings.mockq === 30, "progress, theme and settings come back");
// v1.11.0: drag-and-drop order of lessons and topics
const mA = await call({ action: "lessonSave", ...L1, title: "Move A", status: "published" }, adm), mB = await call({ action: "lessonSave", ...L1, title: "Move B", status: "published" }, adm); const L0 = [{ id: mA.id, topic: "" }, { id: mB.id, topic: "" }];
r = await call({ action: "lessonMove", moves: [{ id: L0[0].id, order: 777, topic: "Moved topic" }, { id: L0[1].id, order: 778 }] }, adm); ok(r.ok && r.moved === 2, "admin can move lessons");
r = await call({ action: "lessonList" }, adm); const M0 = r.lessons.find((x) => x.id === L0[0].id), M1 = r.lessons.find((x) => x.id === L0[1].id); ok(M0.order === 777 && M0.topic === "Moved topic" && M1.order === 778 && M1.topic === L0[1].topic, "new order and topic show in the lesson list");
r = await call({ action: "lessonMove", moves: [{ id: L0[0].id, order: 1 }] }, tok); ok(!r.ok, "a learner cannot move lessons");
r = await call({ action: "topicOrder", key: "sci|b7", list: ["Zeta", "Alpha"] }, adm); ok(r.ok, "admin can set the topic order");
r = await call({ action: "topicOrder", key: "bad key", list: ["x"] }, adm); ok(!r.ok, "bad topic group refused");
r = await call({ action: "lessonList" }, tok); ok(r.torder && r.torder["sci|b7"][0] === "Zeta", "learners receive the topic order");
await call({ action: "lessonDelete", id: mA.id }, adm); await call({ action: "lessonDelete", id: mB.id }, adm);
// v1.10.0: activity log, last seen, merge of two devices
const day = new Date().toISOString().slice(0, 10);
r = await call({ action: "saveState", progress: { lessons: { [id]: { read: true, b: { mcq: 2 } }, other: { read: true } }, days: { [day]: { r: 2, q: 10, ok: 7, t: 600 } }, hist: [{ t: 5, k: "read", id: "x", title: "T" }] }, theme: "candy", pe: 0 }, tok);
r = await call({ action: "saveState", progress: { lessons: { [id]: { read: true, b: { mcq: 1, fib: 3 } } }, days: { [day]: { r: 1, q: 12, ok: 8, t: 300 } }, hist: [{ t: 9, k: "check", id: "y", title: "U", n: 5, c: 4 }] }, theme: "candy", pe: 0 }, tok);
r = await call({ action: "me" }, tok); ok(r.progress.lessons[id].b.mcq === 5 && r.progress.lessons[id].b.fib === 3 && r.progress.lessons.other.read, "a second device does not wipe the first device's work");
ok(r.progress.days[day].q === 12 && r.progress.days[day].t === 600 && r.progress.hist.length === 2, "daily activity and history are kept");
r = await call({ action: "listUsers" }, adm); const am = r.users.find((u) => u.username === "ama");
ok(am && am.lastSeen > 0 && am.logins >= 1 && am.sm.readN === 2 && am.sm.qAll === 12 && am.sm.okAll === 8 && am.sm.min7 === 10, "learner list shows last seen, sign-ins and activity totals");
r = await call({ action: "adminLearnerDetail", username: "ama" }, adm); ok(r.ok && r.progress.hist.length === 2 && r.user.logins >= 1 && r.stars === starsOf(r.progress), "admin can open one learner's progress");
r = await call({ action: "adminLearnerDetail", username: "ama" }, tok); ok(!r.ok, "a learner cannot open progress details");
r = await call({ action: "saveState", progress: {}, theme: "savannah", pe: 0 }, tok); r = await call({ action: "me" }, tok); ok(r.theme === "candy", "unknown theme ignored");
r = await call({ action: "adminResetProgress", username: "ama" }, adm); r = await call({ action: "saveState", progress: { stars: 99 }, pe: 0 }, tok); ok(r.stale, "stale device cannot overwrite a reset");

// assignments
r = await call({ action: "asgSave", title: "Ga essay", subject: "bga", max: 20 }, adm); ok(!r.ok, "old subject codes refused");
r = await call({ action: "asgSave", title: "Fractions sheet", subject: "math", max: 20, instructions: "Show working" }, adm); ok(r.ok, "assignment created"); const aid = r.id;
r = await call({ action: "asgList" }, tok); ok(r.assignments.length === 1, "learner sees it");
r = await call({ action: "asgSubmit", aid, pages: [] }, tok); ok(!r.ok, "needs at least one page");
r = await call({ action: "asgSubmit", aid, pages: ["data:image/png;base64,AAAA"] }, tok); ok(!r.ok, "only JPEG pages accepted");
r = await call({ action: "asgSubmit", aid, pages: Array(9).fill(jpeg) }, tok); ok(!r.ok, "max 8 pages per request");
r = await call({ action: "asgSubmit", aid, pages: [jpeg, jpeg] }, tok); ok(r.ok && r.sub.status === "submitted", "learner submits 2 pages");
r = await call({ action: "asgSubs", aid }, adm); ok(r.subs.length === 1 && r.subs[0].fullName === "Ama Mensah", "admin sees the submission with the name");
r = await call({ action: "asgSubGet", aid, username: "ama" }, adm); ok(r.np === 2, "admin opens pages");
r = await call({ action: "asgSubGet", aid, username: "ama", i: 1 }, adm); ok(r.d && r.d.startsWith("data:image/jpeg"), "admin opens one page");
r = await call({ action: "asgMark", aid, username: "ama", score: 25, feedback: "x" }, adm); ok(!r.ok, "score above max refused");
r = await call({ action: "asgMark", aid, username: "ama", score: 17.5, feedback: "Well done, check Q3." }, adm); ok(r.ok, "marked");
r = await call({ action: "me" }, tok); ok(r.asgUnseen === 1, "learner has a new mark");
r = await call({ action: "asgList" }, tok); ok(r.assignments[0].sub.score === 17.5 && r.assignments[0].sub.feedback.startsWith("Well"), "learner sees mark and feedback");
r = await call({ action: "asgSeen", aid }, tok); r = await call({ action: "me" }, tok); ok(r.asgUnseen === 0, "badge cleared");
r = await call({ action: "asgSubmit", aid, pages: [jpeg] }, tok); ok(!r.ok, "marked work is locked");
r = await call({ action: "asgReturn", aid, username: "ama", feedback: "Redo please" }, adm); r = await call({ action: "asgSubmit", aid, pages: [jpeg] }, tok); ok(r.ok, "returned work can be resubmitted");
// ---- v1.12 written papers, typed answers, notices
r = await call({ action: "asgSave", type: "paper", title: "2024 Mock 1 Paper 2", subject: "sci", level: "b7", minutes: 60, mode: "typed", blocks: [{ k: "sec", label: "Section A", text: "", intro: "Answer all" }, { k: "q", id: "q1", label: "1(a)", text: "Define mass", marks: 2, lines: 3 }, { k: "q", id: "q2", label: "1(b)", text: "Define weight", marks: 3, lines: 3 }], scheme: { q1: "Amount of matter" } }, adm); ok(r.ok, "paper saved"); const pid = r.id;
r = await call({ action: "asgList" }, tok); ok(r.assignments.some((a) => a.id === pid && a.type === "paper" && a.max === 5), "paper listed with total marks 5");
r = await call({ action: "notice" }, tok); ok(r.p2.length === 1 && r.exams >= 1, "learner has a new-paper notice");
r = await call({ action: "noticeSeen", kind: "exam", ids: ["p:" + pid] }, tok); r = await call({ action: "notice" }, tok); ok(r.p2.length === 0, "notice cleared once seen");
r = await call({ action: "asgGet", aid: pid }, tok); ok(r.assignment.blocks.length === 0 && !r.started, "timed paper hides questions before Start");
r = await call({ action: "asgSubmit", aid: pid, ans: { q1: "x" } }, tok); ok(!r.ok, "cannot hand in before Start");
r = await call({ action: "examBegin", paper: "P1", subject: "sci", level: "b7", minutes: 30 }, tok); r = await call({ action: "liveList" }, adm); ok(r.live.length === 1 && r.live[0].kind === "Paper 1" && r.live[0].fullName === "Ama Mensah", "admin sees a learner sitting Paper 1");
r = await call({ action: "examEnd" }, tok);
r = await call({ action: "asgStart", aid: pid }, tok); ok(r.ok && r.left > 3500, "clock starts"); r = await call({ action: "liveList" }, adm); ok(r.live.length === 1 && r.live[0].kind === "Paper 2" && r.live[0].end > Date.now(), "admin sees Paper 2 countdown");
r = await call({ action: "asgGet", aid: pid }, tok); ok(r.assignment.blocks.length === 3 && r.scheme === null && r.left > 3500, "after Start learner gets paper without model answers");
r = await call({ action: "asgSubmit", aid: pid, ans: {} }, tok); ok(!r.ok, "typed paper needs an answer");
r = await call({ action: "asgSubmit", aid: pid, ans: { q1: "Matter in a body", qx: "ignored" } }, tok); ok(r.ok, "typed answers handed in"); r = await call({ action: "liveList" }, adm); ok(r.live.length === 0 && r.timeUp.length === 0, "learner leaves the working list after hand-in"); r = await call({ action: "asgSubmit", aid: pid, ans: { q1: "changed" } }, tok); ok(!r.ok, "timed work is locked after hand-in");
r = await call({ action: "asgGet", aid: pid }, tok); ok(r.sub.ans.q1 === "Matter in a body" && !("qx" in r.sub.ans), "answers saved, unknown ids dropped");
r = await call({ action: "asgMark", aid: pid, username: "ama", qm: { q1: 3, q2: 1 } }, adm); ok(!r.ok, "question mark above its maximum refused");
r = await call({ action: "asgMark", aid: pid, username: "ama", qm: { q1: 1.5, q2: 3 }, qf: { q1: "Good" }, feedback: "ok" }, adm); ok(r.ok && r.score === 4.5, "per-question marks add up");
r = await call({ action: "asgGet", aid: pid }, tok); ok(r.sub.qm.q2 === 3 && r.sub.qf.q1 === "Good" && r.scheme.q1 === "Amount of matter", "learner sees marks, comments and model answers after marking");
r = await call({ action: "notice" }, tok); ok(r.marks.p === 1, "new mark counted");
r = await call({ action: "asgSeen", aid: pid }, tok); r = await call({ action: "notice" }, tok); ok(r.marks.p === 0, "mark count cleared");
r = await call({ action: "asgSave", type: "homework", title: "Essay", subject: "ga", level: "b9", max: 10, instructions: "Write an essay" }, adm); const hid = r.id;
r = await call({ action: "asgSave", type: "homework", title: "Essay 2", subject: "sci", max: 10, instructions: "Write an essay" }, adm); const hid2 = r.id;
r = await call({ action: "notice" }, tok); ok(r.hw.some((h) => h.id === hid2) && r.homework >= 1, "new homework noticed");
r = await call({ action: "asgSubmit", aid: hid2, ans: { all: "My essay" } }, tok); ok(r.ok, "free-form homework handed in");
r = await call({ action: "asgSave", type: "homework", title: "Photo hw", subject: "sci", max: 10, instructions: "Do it" }, adm); const phid = r.id;
r = await call({ action: "asgSubmit", aid: phid, pages: ["data:image/jpeg;base64,/9j/4AAQSkZJRg==", "data:image/jpeg;base64,/9j/4AAQSkZJRg=="] }, tok); ok(r.ok, "photos handed in");
r = await call({ action: "asgMark", aid: phid, username: "ama", score: 7, feedback: "good" }, adm); ok(r.ok, "photo homework marked");
r = await call({ action: "asgAnno", aid: phid, username: "ama", pages: { 0: [{ k: "t", c: "#1a9e3f", x: 0.5, y: 0.2, v: 2 }, { k: "x", c: "#d62828", x: 0.1, y: 0.9 }, { k: "n", c: "#1d4ed8", x: 0.3, y: 0.3, s: "check units" }, { k: "p", c: "#111111", w: 3, pts: [[0.1, 0.1], [0.2, 0.2]] }, { k: "zz" }] } }, adm); ok(r.ok, "marks drawn on a page are saved");
r = await call({ action: "asgSubGet", aid: phid, username: "ama" }, adm); ok(r.anno[0] && r.anno[0].length === 4 && r.anno[0][0].v === 2, "page marks come back, junk dropped");
r = await call({ action: "asgPages", aid: phid }, tok); ok(r.anno && r.anno[0].length === 4, "learner sees the teacher's marks on the pages");
r = await call({ action: "photosClear", scope: "downloaded", aid: phid }, adm); ok(r.ok && r.cleared === 0, "photos not removed before the learner downloads");
r = await call({ action: "asgDl", aid: phid }, tok); ok(r.ok, "learner downloaded the script");
r = await call({ action: "storageList" }, adm); ok(r.rows.find((x) => x.id === phid).photos === 2, "storage lists the photos");
r = await call({ action: "photosClear", scope: "downloaded", aid: phid }, adm); ok(r.ok && r.cleared === 1 && r.remaining === 0, "photos removed after download");
r = await call({ action: "asgPages", aid: phid }, tok); ok(r.n === 0, "pages gone");
r = await call({ action: "asgGet", aid: phid }, tok); ok(r.sub.score === 7 && r.sub.cleared === 2 && r.sub.feedback === "good", "marks and feedback kept after photos removed");
r = await call({ action: "storageSet", days: 30 }, adm); ok(r.ok, "auto clean-up setting saved"); r = await call({ action: "storageSet", days: 0 }, adm);
r = await call({ action: "asgSave", type: "homework", title: "Many pages", subject: "sci", max: 10, instructions: "x" }, adm); const mid = r.id;
r = await call({ action: "asgSubmit", aid: mid, pages: Array(8).fill("data:image/jpeg;base64,/9j/4AAQSkZJRg==") }, tok); ok(r.ok && r.sub.pages === 8, "first 8 pages handed in");
r = await call({ action: "asgAddPages", aid: mid, pages: Array(8).fill("data:image/jpeg;base64,/9j/4AAQSkZJRg==") }, tok); ok(r.ok && r.sub.pages === 16, "more pages added to reach 16");
r = await call({ action: "asgMark", aid: mid, username: "ama", score: 6 }, adm); ok(r.ok, "marked with 16 pages");
r = await call({ action: "asgAnno", aid: mid, username: "ama", pages: { 12: [{ k: "t", c: "#1a9e3f", x: 0.5, y: 0.5, v: 1 }] } }, adm); r = await call({ action: "asgAddPages", aid: mid, pages: ["data:image/jpeg;base64,/9j/4AAQSkZJRg=="] }, tok); ok(r.ok && r.sub.pages === 17 && r.sub.added === 1, "pages can be added after marking");
r = await call({ action: "asgSubGet", aid: mid, username: "ama" }, adm); ok(r.sub.score === 6 && r.sub.status === "marked" && r.np === 17 && r.anno[12].length === 1, "marks and ticks on earlier pages are kept");
r = await call({ action: "asgDraft", aid: mid, username: "ama", qm: {}, feedback: "half way", score: 3, src: "t", anno: {} }, adm); ok(r.ok, "marking draft saved");
r = await call({ action: "asgSubGet", aid: mid, username: "ama" }, adm); ok(r.draft && r.draft.feedback === "half way", "draft comes back");
r = await call({ action: "asgSubs", aid: mid }, adm); ok(r.drafts.includes("ama") && r.subs[0].added === 1, "list shows draft and new pages");
r = await call({ action: "asgMark", aid: mid, username: "ama", score: 7 }, adm); r = await call({ action: "asgSubs", aid: mid }, adm); ok(r.drafts.length === 0 && r.subs[0].added === 0, "marking clears the draft and the new-pages flag");
r = await call({ action: "asgDelete", aid: mid }, adm);
r = await call({ action: "asgDelete", aid: phid }, adm);
r = await call({ action: "asgDelete", aid: hid }, adm); r = await call({ action: "asgDelete", aid: hid2 }, adm); ok(r.ok, "homework deleted");
r = await call({ action: "asgDelete", aid: pid }, adm); ok(r.ok, "paper deleted");

// backup, settings, delete
r = await call({ action: "exportAll" }, adm); ok(r.ok && r.lessons.length === 1 && r.assignments.length === 1 && r.users.length === 1 && !JSON.stringify(r).includes("scrypt") && !r.users[0].pass, "backup has lessons, work, users and no password hashes");
const backup = r.lessons;
// v1.1: levels, topics, computing, pictures, idea-scored structured questions
r = await call({ action: "lessonSave", subject: "comp", level: "b8", topic: "1.1 Hardware", title: "Parts of a computer", pages: [{ title: "a", body: "b" }], status: "published" }, adm); ok(r.ok, "Computing lesson (reading only) can be published, Basic 8");
r = await call({ action: "lessonSave", subject: "comp", level: "b99", title: "x", pages: [{ body: "b" }] }, adm); ok(r.ok, "unknown level falls back to Basic 7"); const odd = r.id;
r = await call({ action: "lessonList" }, tok); const cl = r.lessons.find((l) => l.subject === "comp" && l.level === "b8"); ok(cl && cl.topic === "1.1 Hardware" && cl.kind === "learn", "list carries level, topic and kind");
r = await call({ action: "lessonDelete", id: odd }, adm);
const IDEA = { t: "test", kind: "test", subject: "sci", level: "b7", topic: "1.1 Materials", title: "Topic test", status: "published", questions: [{ t: "st", q: "States of matter", parts: [{ q: "Name the three states.", m: 2, a: "Solid, liquid and gas.", ideas: [{ t: "solid", k: ["solid"] }, { t: "liquid", k: ["liquid", "fluid"] }, { t: "gas", k: ["gas", "vapour"] }] }] }] };
r = await call({ action: "lessonSave", ...IDEA }, adm); ok(r.ok, "test lesson with key ideas saved"); const tid2 = r.id;
r = await call({ action: "lessonGet", id: tid2 }, tok); ok(r.lesson.questions[0].parts[0].ideas.length === 3 && r.lesson.questions[0].parts[0].ideas[1].k[1] === "fluid", "key ideas and key words come back");
r = await call({ action: "lessonSave", ...IDEA, questions: [{ t: "st", q: "q", parts: [{ q: "p", m: 1, ideas: [{ t: "idea", k: [] }] }] }] }, adm); ok(!r.ok, "publishing an idea with no key word is refused");
r = await call({ action: "lessonSave", ...IDEA, status: "draft", questions: [{ t: "st", q: "q", parts: [{ q: "p", m: 1 }] }] }, adm); ok(r.ok, "a draft may keep a part that still needs its answer"); await call({ action: "lessonDelete", id: r.id }, adm);
r = await call({ action: "lessonSave", ...IDEA, questions: [{ t: "st", q: "q", parts: [{ q: "p", m: 1 }] }] }, adm); ok(!r.ok, "publishing a part with no answer is refused");
r = await call({ action: "imgSave", d: "data:image/png;base64,iVBORw0KGgo=" }, tok); ok(r.s === 403, "learner cannot upload pictures");
r = await call({ action: "imgSave", d: "data:image/svg+xml;base64,AAAA" }, adm); ok(!r.ok, "only jpeg/png/webp pictures");
r = await call({ action: "imgSave", d: "data:image/png;base64,iVBORw0KGgo=" }, adm); ok(r.ok && r.id, "admin uploads a picture"); const imgId = r.id;
r = await call({ action: "imgGet", id: imgId }, tok); ok(r.ok && r.d.startsWith("data:image/png"), "learner can load it");
r = await call({ action: "setLevel", level: "b9" }, tok); r = await call({ action: "me" }, tok); ok(r.level === "b9", "learner changes level");
r = await call({ action: "setLevel", level: "b1" }, tok); ok(!r.ok, "bad level refused");
r = await call({ action: "subjectQs", subject: "sci", level: "b8" }, tok); ok(r.ok && r.questions.length === 0, "challenge questions filter by level");
r = await call({ action: "exportAll" }, adm); ok(r.images.length === 1 && r.images[0].id === imgId, "backup includes pictures");
r = await call({ action: "setSettings", mockq: 20, mockt: 30 }, adm); ok(r.settings.mockq === 20, "settings saved");
r = await call({ action: "lessonDelete", id }, adm); r = await call({ action: "lessonList" }, adm); ok(!r.lessons.some((l) => l.id === id), "lesson deleted");
r = await call({ action: "importLessons", lessons: backup }, adm); r = await call({ action: "lessonList" }, tok); ok(r.lessons.some((l) => l.id === id), "lessons restore from backup");
r = await call({ action: "deleteUser", username: "ama" }, adm); r = await call({ action: "asgSubs", aid }, adm); ok(r.subs.length === 0, "deleting a learner removes their work");
r = await call({ action: "login", username: "ama", password: "Strong#pass1" }); ok(r.s === 401, "deleted learner cannot sign in");
r = await call({ action: "content" }, adm); ok(r.s === 404, "promotion endpoints are gone");

// v1.5.0: JHS years and exam papers
await call({ action: "register", username: "esi", password: "Strong#pass3", phone: "0241234569", fullName: "Esi B", level: "b9" }); await call({ action: "approveAll" }, adm);
const tok9 = (await call({ action: "login", username: "esi", password: "Strong#pass3" })).token;
r = await call({ action: "register", username: "kofi", password: "Strong#pass2", phone: "0241234568", fullName: "Kofi A", level: "b7" }); ok(r.ok, "JHS 1 learner registers");
await call({ action: "approveAll" }, adm);
r = await call({ action: "login", username: "kofi", password: "Strong#pass2" }); const k1 = r.token; r = await call({ action: "me" }, k1); ok(r.ok && r.year === "b7" && r.level === "b7", "JHS 1 account carries its year");
await call({ action: "lessonSave", subject: "sci", level: "b7", topic: "1.1 A", title: "Year one", pages: [{ title: "a", body: "b" }], status: "published" }, adm);
r = await call({ action: "lessonSave", subject: "sci", level: "b8", topic: "1.1 A", title: "Year two", pages: [{ title: "a", body: "b" }], status: "published" }, adm); const y2 = r.id;
r = await call({ action: "lessonList" }, k1); ok(r.lessons.length >= 1 && r.lessons.every((l) => l.level === "b7") && r.lessons.some((l) => l.title === "Year one"), "JHS 1 sees only JHS 1 lessons");
r = await call({ action: "lessonGet", id: y2 }, k1); ok(r.s === 404, "JHS 1 cannot open a JHS 2 lesson");
r = await call({ action: "setLevel", level: "b8" }, k1); ok(!r.ok, "JHS 1 cannot switch to JHS 2");
const ex = [{ t: "mcq", q: "Pick one", o: ["a", "b", "c", "d"], c: 2 }];
r = await call({ action: "questionsAdd", exam: true, level: "b8", subject: "sci", topic: "2024 Mock 1", questions: ex }, adm); ok(r.ok && r.added === 1, "exam questions filed for JHS 2");
r = await call({ action: "examList" }, k1); ok(r.ok && r.papers.length === 0, "JHS 1 sees no JHS 2 papers");
r = await call({ action: "lessonList" }, tok9); ok(!r.lessons.some((l) => l.kind === "exam"), "exam papers are not in the lesson list");
r = await call({ action: "examList" }, tok9); ok(r.papers.length === 1 && r.papers[0].level === "b8", "JHS 3 learner sees the JHS 2 paper");
r = await call({ action: "examQs", subject: "sci", level: "b8" }, tok9); ok(r.ok && r.questions.length === 1, "JHS 3 learner gets exam questions");
r = await call({ action: "examQs", subject: "sci", level: "b8" }, k1); ok(!r.ok || r.questions.length === 0, "JHS 1 cannot fetch JHS 2 exam questions");
r = await call({ action: "userSetYear", username: "kofi", year: "b8" }, adm); ok(r.ok, "admin moves a learner up a year");
r = await call({ action: "examList" }, k1); ok(r.papers.length === 1, "moved learner now sees JHS 2 papers");

// ---------- v1.15.0 games: leaderboard, houses, daily challenge, missions, streak savers ----------
{
  const { isoDay, weekStart, weekStars, streakLive, mergeProg } = await import("./src/core.mjs");
  const today = isoDay(Date.now()), dayAgo = (k) => isoDay(Date.now() - k * 864e5);
  const mk = async (u, name, lv, ph) => { await call({ action: "register", username: u, password: "Strong#pass9", phone: ph, fullName: name, level: lv }); await call({ action: "approveAll" }, adm); return (await call({ action: "login", username: u, password: "Strong#pass9" })).token; };
  const yaa = await mk("yaa", "Yaa Owusu", "b7", "0201111111"), kwa = await mk("kwame", "Kwame Boateng", "b7", "0202222222"), yaa2 = await mk("yaa2", "Yaa Darko", "b7", "0203333333"), zed = await mk("zed", "Zed Quaye", "b7", "0204444444");
  r = await call({ action: "me" }, yaa); ok(r.ok && r.game && r.game.lb && r.game.houses && r.game.dc && r.game.hn.length === 4 && r.house === null, "me carries game settings and no house yet");
  // weekly stars come from the days log
  r = await call({ action: "saveState", pe: 0, progress: { days: { [today]: { r: 1, q: 0, ok: 0, t: 0, s: 40 } } } }, yaa); ok(r.ok, "learner saves stars for today");
  await call({ action: "saveState", pe: 0, progress: { days: { [today]: { r: 1, q: 0, ok: 0, t: 0, s: 25 } } } }, kwa);
  await call({ action: "saveState", pe: 0, progress: { days: { [today]: { r: 1, q: 0, ok: 0, t: 0, s: 25 } } } }, yaa2);
  r = await call({ action: "game" }, kwa);
  ok(r.ok && r.board.top[0].name === "Yaa O." && r.board.top[0].ws === 40 && r.board.top[0].rank === 1, "top of the week shown by first name (initial added when two share a name)");
  ok(r.board.top.length === 3 && r.board.top[1].rank === 2 && r.board.top[2].rank === 2, "equal stars share a rank");
  ok(r.board.me.rank === 2 && r.board.me.ws === 25 && r.board.n === 3, "learner sees own rank");
  ok(!r.board.top.some((x) => x.name.startsWith("Zed")), "learners with no stars this week are not listed");
  r = await call({ action: "game" }, zed); ok(r.board.me.rank === 0, "learner with no stars has no rank yet");
  r = await call({ action: "game" }, k1); ok(!r.board.top.some((x) => x.name.startsWith("Yaa")), "leaderboard is per year");
  // weeks and caps
  const wk = weekStart(Date.now()), prevWeekDay = isoDay(Date.parse(wk + "T12:00:00Z") - 864e5);
  ok(weekStars({ days: { [prevWeekDay]: { s: 50 }, [today]: { s: 500 } } }) === 300, "last week's stars are left out and one day counts at most 300");
  ok(new Date(wk + "T00:00:00Z").getUTCDay() === 1, "the week starts on Monday");
  // streak savers
  ok(streakLive({ streak: { d: dayAgo(1), n: 4 } }) === 4, "streak alive from yesterday");
  ok(streakLive({ streak: { d: dayAgo(3), n: 4 } }) === 0, "streak lost after two missed days with no saver");
  ok(streakLive({ streak: { d: dayAgo(3), n: 4, f: 2 } }) === 4, "two streak savers cover two missed days");
  // a device cannot give itself daily-challenge stars; combo bonus is capped
  const m1 = mergeProg({}, { dc: { [today]: { c: 5, n: 5 } }, cb: { a: 99 } });
  ok(!m1.dc && m1.cb.a === 6 && m1.stars === 6, "daily-challenge results only come from the server; combo bonus at most 6 per lesson");
  const m2 = mergeProg({ badges: { first: 200 }, ms: { m1: { v: 2 } }, fx: 4 }, { badges: { first: 100, b2: 300 }, ms: { m1: { v: 5, done: 9 } }, fx: 3 });
  ok(m2.badges.first === 100 && m2.badges.b2 === 300 && m2.ms.m1.v === 5 && m2.ms.m1.done === 9 && m2.fx === 4, "badges, missions and counters merge from two devices");
  // daily challenge
  r = await call({ action: "dcGet" }, yaa); ok(!r.ok, "no daily challenge without questions");
  for (const [sid, t] of [["sci", "Cells"], ["math", "Fractions"], ["comp", "Mouse"], ["sci", "Plants"]]) await call({ action: "lessonSave", subject: sid, level: "b7", topic: "1.1 " + t, title: t, pages: [{ title: "a", body: "b" }], status: "published", questions: [{ t: "mcq", q: t + " question one?", o: ["w", "x", "y", "z"], c: 1, e: "Because x." }, { t: "mcq", q: t + " question two?", o: ["p", "q"], c: 0 }] }, adm);
  r = await call({ action: "dcGet" }, yaa); const dq = r.questions;
  ok(r.ok && dq.length === 5 && dq.every((q) => !("c" in q) && !("e" in q)) && !r.done, "daily challenge questions come without answers");
  ok(new Set(dq.map((q) => q.q.split(" ")[0])).size === 5 && new Set(dq.map((q) => q.sid)).size === 3, "each question comes from a different lesson, across the subjects");
  r = await call({ action: "dcGet" }, kwa); ok(JSON.stringify(r.questions) === JSON.stringify(dq), "every learner in the year gets the same set today");
  const right = dq.map((q) => (/one\?|alive/.test(q.q) ? 1 : 0));
  r = await call({ action: "dcSubmit", date: today, answers: [right[0], right[1], 9, 9, 9] }, yaa); ok(r.ok && r.c === 2 && r.n === 5 && r.stars === 4 && r.review.length === 5, "server marks the daily challenge");
  r = await call({ action: "dcSubmit", date: today, answers: right }, yaa); ok(r.s === 409, "only one try a day");
  r = await call({ action: "dcGet" }, yaa); ok(r.done && r.done.c === 2 && r.review && r.review[0].c != null, "after the try the answers can be reviewed");
  r = await call({ action: "game" }, kwa); ok(r.board.top[0].ws === 44, "daily-challenge stars count on the leaderboard");
  r = await call({ action: "saveState", pe: 0, progress: { days: { [today]: { r: 1, q: 0, ok: 0, t: 0, s: 40 } } } }, yaa);
  r = await call({ action: "me" }, yaa); ok(r.progress.dc[today].c === 2 && r.progress.days[today].s === 44, "a later save from an old copy keeps the daily-challenge result");
  r = await call({ action: "listUsers" }, adm); ok(r.users.find((u) => u.username === "yaa").stars === 4, "daily-challenge stars appear in the teacher's list");
  // houses
  r = await call({ action: "houseJoin", h: 2 }, yaa); ok(r.ok && r.house === 2, "learner joins a house");
  r = await call({ action: "houseJoin", h: 0 }, yaa); ok(!r.ok, "a learner cannot change house alone");
  await call({ action: "houseJoin", h: 2 }, kwa);
  r = await call({ action: "game" }, zed); ok(r.houses[2].n === 2 && r.houses[2].ws === 69 && r.houses[0].n === 0 && r.houses[2].name === "Green", "house totals add up the members' stars");
  r = await call({ action: "userSetHouse", username: "kwame", h: 0 }, adm); ok(r.ok, "teacher moves a learner to another house");
  r = await call({ action: "game" }, zed); ok(r.houses[0].ws === 25 && r.houses[2].n === 1, "house totals follow the move");
  // missions
  r = await call({ action: "missionSave", title: "Science week", type: "topics", n: 2, subject: "sci", level: "b7", from: today, to: "2099-01-01" }, adm); ok(r.ok && r.mission.id, "teacher sets a mission"); const mid = r.mission.id;
  r = await call({ action: "missionSave", title: "Bad", type: "stars", n: 5, from: today, to: dayAgo(3) }, adm); ok(!r.ok, "end date before start refused");
  r = await call({ action: "missionSave", title: "Bad", type: "dance", n: 5, from: today, to: today }, adm); ok(!r.ok, "unknown mission type refused");
  r = await call({ action: "game" }, yaa); ok(r.missions.length === 1 && r.missions[0].subject === "sci" && r.missions[0].badge === "Science week", "JHS 1 learner sees the mission");
  r = await call({ action: "game" }, k1); ok(r.missions.length === 0, "a JHS 2 learner does not see a JHS 1 mission");
  await call({ action: "saveState", pe: 0, progress: { ms: { [mid]: { v: 1 } } } }, yaa);
  r = await call({ action: "gameAdmin" }, adm); ok(r.ok && r.users.find((u) => u.username === "yaa").ms[mid].v === 1 && r.missions.length === 1, "teacher sees each learner's mission progress");
  r = await call({ action: "gameAdmin" }, yaa); ok(r.s === 403, "learners cannot open the teacher's game page");
  // switches
  r = await call({ action: "gameSettings", lb: false, houses: false, dc: true, hn: ["Sika", "", "Green", "Blue"] }, adm); ok(r.ok && r.cfg.hn[0] === "Sika" && r.cfg.hn[1] === "Red", "teacher renames houses and switches features");
  r = await call({ action: "game" }, yaa); ok(r.board === null && r.houses === null, "leaderboard and houses hidden when switched off");
  r = await call({ action: "houseJoin", h: 1 }, zed); ok(!r.ok, "cannot join a house when houses are off");
  await call({ action: "gameSettings", lb: true, houses: true, dc: false }, adm);
  r = await call({ action: "dcGet" }, yaa); ok(!r.ok, "daily challenge hidden when switched off");
  await call({ action: "gameSettings", lb: true, houses: true, dc: true }, adm);
  r = await call({ action: "missionDelete", id: mid }, adm); r = await call({ action: "game" }, yaa); ok(r.missions.length === 0, "teacher deletes a mission");
  // clean-up
  r = await call({ action: "adminResetProgress", username: "kwame" }, adm); r = await call({ action: "game" }, zed); ok(!r.board.top.some((x) => x.name === "Kwame"), "reset progress takes the learner off this week's table");
  await call({ action: "deleteUser", username: "yaa2" }, adm); ok(!mem.has("lb:yaa2"), "deleting a learner deletes the score card");
}
