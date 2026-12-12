// SkillBridge accounts + onboarding: login, resume skills, pretest, course recommendations.
// No dependencies. Users are kept in backend/data/users.json (keep that file out of Git).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA = path.join(__dirname, "data");
const USERS_FILE = path.join(DATA, "users.json");
const cfg = JSON.parse(fs.readFileSync(path.join(DATA, "onboarding.json"), "utf8"));
const sessions = new Map(); // pretest sessions

function loadUsers() {
  try { return JSON.parse(fs.readFileSync(USERS_FILE, "utf8")); }
  catch {
    const fresh = { secret: crypto.randomBytes(32).toString("hex"), users: {} };
    fs.writeFileSync(USERS_FILE, JSON.stringify(fresh, null, 2));
    return fresh;
  }
}
const saveUsers = (d) => fs.writeFileSync(USERS_FILE, JSON.stringify(d, null, 2));
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString("hex");

// Signed token: base64(payload).hmac, valid for 7 days
function sign(email) {
  const p = Buffer.from(JSON.stringify({ e: email, x: Date.now() + 7 * 864e5 })).toString("base64url");
  const mac = crypto.createHmac("sha256", loadUsers().secret).update(p).digest("base64url");
  return p + "." + mac;
}
function whoIs(req) {
  const h = req.headers.authorization || "";
  const [p, mac] = (h.startsWith("Bearer ") ? h.slice(7) : "").split(".");
  if (!p || !mac) return null;
  const db = loadUsers();
  const want = crypto.createHmac("sha256", db.secret).update(p).digest("base64url");
  const a = Buffer.from(mac), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(p, "base64url").toString());
    return d.x > Date.now() && db.users[d.e] ? d.e : null;
  } catch { return null; }
}
const publicUser = (u) => ({ name: u.name, email: u.email, onboarded: !!(u.onboarding && u.onboarding.complete) });
const emptyOnboarding = () => ({ skills: [], catCounts: {}, goal: null, goalNote: "", levels: {}, scores: {}, recommendations: [], gaps: [], complete: false });

// ---- resume skills ----
function detectSkills(text) {
  const t = " " + String(text).toLowerCase().replace(/[^a-z0-9+#.\s]/g, " ").replace(/\.(?=\s|$)/g, " ").replace(/\s+/g, " ") + " ";
  const skills = cfg.skills.filter((s) => s.aliases.some((a) => t.includes(" " + a + " ")));
  const catCounts = {};
  skills.forEach((s) => (catCounts[s.cat] = (catCounts[s.cat] || 0) + 1));
  return { skills: skills.map(({ id, name, cat }) => ({ id, name, cat })), catCounts };
}

// ---- pretest ----
const levelOf = (pct) => (pct >= 80 ? "Advanced" : pct >= 50 ? "Intermediate" : "Beginner");

function buildPretest(ob) {
  // Test the goal's areas first (if the resume shows them), then other detected areas, then the goal's remaining areas
  const detected = Object.entries(ob.catCounts).sort((a, b) => b[1] - a[1]).map((e) => e[0]);
  const goalCats = (cfg.goals[ob.goal] || {}).cats || ["programming"];
  const cats = [...new Set([...goalCats.filter((c) => detected.includes(c)), ...detected, ...goalCats])].slice(0, 3);
  const have = new Set(ob.skills.map((s) => s.id));
  const qs = [];
  cats.forEach((cat) => {
    const pool = cfg.questions.filter((q) => q.cat === cat)
      .sort((a, b) => (have.has(b.skill) ? 1 : 0) - (have.has(a.skill) ? 1 : 0));
    qs.push(...pool.slice(0, 5));
  });
  return qs;
}

// ---- recommendations ----
function recommend(ob, courses) {
  const goal = cfg.goals[ob.goal] || cfg.goals.software;
  const rank = { Beginner: 0, Intermediate: 1, Advanced: 2 };
  const have = new Set(ob.skills.map((s) => s.id));
  const recs = goal.path.map((id, order) => {
    const c = courses[id]; if (!c) return null;
    const cat = cfg.courseCategory[id];
    const user = ob.levels[cat] || "Beginner";
    const tested = !!ob.levels[cat];
    const cl = rank[c.level] || 0, ul = rank[user];
    let status = "recommended", reason = `Fits your goal: ${goal.title}.`;
    if (ul >= 2) { status = "skip"; reason = `Your ${cfg.categories[cat]} pretest was Advanced. Skip, or just take the final interview.`; }
    else if (ul >= 1 && cl === 0) { status = "optional"; reason = `You scored Intermediate in ${cfg.categories[cat]}. Take it as revision.`; }
    else if (cl > ul) { status = "later"; reason = `Build the basics first, then take this ${c.level} course.`; }
    else if (tested) reason = `Pretest level: ${user}. Matches your goal: ${goal.title}.`;
    return { id, title: c.title, category: c.category, level: c.level, duration: c.duration, status, reason, order };
  }).filter(Boolean);
  const weight = { recommended: 0, later: 1, optional: 2, skip: 3 };
  recs.sort((a, b) => weight[a.status] - weight[b.status] || a.order - b.order);
  const first = recs.find((r) => r.status === "recommended");
  if (first) first.startHere = true;
  const gaps = goal.skills.filter((id) => !have.has(id)).map((id) => cfg.skills.find((s) => s.id === id).name);
  return { recommendations: recs, gaps };
}

async function handle(req, res, parts, h) {
  const [resource, action] = parts.slice(parts.indexOf("api") + 1);
  const { send, body, read } = h;

  // ----- auth -----
  if (resource === "auth" && req.method === "POST") {
    const { name = "", email = "", password = "" } = await body(req);
    const mail = String(email).trim().toLowerCase();
    const db = loadUsers();
    if (action === "register") {
      if (!String(name).trim() || !/^\S+@\S+\.\S+$/.test(mail)) return send(res, 400, { error: "Enter your name and a valid email." });
      if (String(password).length < 6) return send(res, 400, { error: "Password must be at least 6 characters." });
      if (db.users[mail]) return send(res, 409, { error: "An account with this email already exists." });
      const salt = crypto.randomBytes(16).toString("hex");
      db.users[mail] = { name: String(name).trim().slice(0, 60), email: mail, salt, hash: hashPw(String(password), salt),
        createdAt: new Date().toISOString(), onboarding: emptyOnboarding() };
      saveUsers(db);
      return send(res, 200, { token: require("./auth").createSession(db.users[mail].name, mail).token, user: publicUser(db.users[mail]) });
    }
    if (action === "login") {
      const u = db.users[mail];
      const ok = u && crypto.timingSafeEqual(Buffer.from(hashPw(String(password), u.salt), "hex"), Buffer.from(u.hash, "hex"));
      if (!ok) return send(res, 401, { error: "Wrong email or password." });
      return send(res, 200, { token: require("./auth").createSession(u.name, mail).token, user: publicUser(u) });
    }
    return send(res, 404, { error: "Not found" });
  }

  // ----- everything below needs a logged-in user -----
  const sStudent = require("./auth").studentFromRequest(req);
  const email = sStudent && loadUsers().users[sStudent.email] ? sStudent.email : null;
  if (!email) return send(res, 401, { error: "Please log in." });
  const db = loadUsers();
  const user = db.users[email];
  user.onboarding = user.onboarding || emptyOnboarding();
  const ob = user.onboarding;

  if (resource === "me") return send(res, 200, { ...publicUser(user), onboarding: ob });
  if (resource !== "onboarding") return send(res, 404, { error: "Not found" });

  if (action === "goals" && req.method === "GET")
    return send(res, 200, Object.entries(cfg.goals).map(([id, g]) => ({ id, title: g.title })));

  if (action === "resume" && req.method === "POST") {
    const { text = "" } = await body(req);
    if (String(text).trim().length < 20) return send(res, 400, { error: "The resume looks empty. Try another file or paste the text." });
    Object.assign(ob, detectSkills(String(text).slice(0, 60000)), { complete: false });
    saveUsers(db); // only the detected skills are kept, never the resume text
    return send(res, 200, { skills: ob.skills, categories: cfg.categories });
  }

  if (action === "goal" && req.method === "POST") {
    const { goal = "", note = "" } = await body(req);
    if (!cfg.goals[goal]) return send(res, 400, { error: "Choose a goal." });
    ob.goal = goal; ob.goalNote = String(note).slice(0, 200);
    saveUsers(db);
    return send(res, 200, { ok: true });
  }

  if (action === "pretest" && req.method === "GET") {
    if (!ob.goal) return send(res, 400, { error: "Choose your goal first." });
    const qs = buildPretest(ob);
    const sessionId = crypto.randomUUID();
    sessions.set(sessionId, { email, qs });
    return send(res, 200, { sessionId, questions: qs.map(({ id, cat, q, options }) => ({ id, cat, label: cfg.categories[cat], q, options })) });
  }

  if (action === "pretest" && req.method === "POST") {
    const { sessionId, answers = {} } = await body(req);
    const s = sessions.get(sessionId);
    if (!s || s.email !== email) return send(res, 400, { error: "Pretest expired. Please start again." });
    sessions.delete(sessionId);
    const tally = {};
    s.qs.forEach((q) => {
      const t = (tally[q.cat] = tally[q.cat] || { right: 0, total: 0 });
      t.total++; if (Number(answers[q.id]) === q.a) t.right++;
    });
    ob.levels = {}; ob.scores = {};
    Object.entries(tally).forEach(([cat, t]) => { ob.scores[cat] = Math.round((t.right / t.total) * 100); ob.levels[cat] = levelOf(ob.scores[cat]); });
    Object.assign(ob, recommend(ob, read("courses.json")), { complete: true, date: new Date().toISOString() });
    saveUsers(db);
    return send(res, 200, { levels: ob.levels, scores: ob.scores, categories: cfg.categories, goal: cfg.goals[ob.goal].title, ...pick(ob) });
  }

  if (action === "recommendations" && req.method === "GET")
    return send(res, 200, { levels: ob.levels, scores: ob.scores, categories: cfg.categories, goal: (cfg.goals[ob.goal] || {}).title, ...pick(ob) });

  if (action === "restart" && req.method === "POST") {
    user.onboarding = emptyOnboarding(); saveUsers(db);
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "Not found" });
}
const pick = (ob) => ({ recommendations: ob.recommendations, gaps: ob.gaps, skills: ob.skills });

module.exports = { handle };
