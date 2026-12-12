// Student identity: simple sign-in with name + email. Gives each student an ID and a token.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const FILE = path.join(__dirname, "data", "students.json");
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return { students: {}, sessions: {} }; } };
const save = (d) => fs.writeFileSync(FILE, JSON.stringify(d, null, 2));

function send(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); } });
  });
}
function tokenOf(req) {
  const h = req.headers.authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7) : "";
}
// Other server files call this to find out who is making the request (null = not signed in).
function studentFromRequest(req) {
  const t = tokenOf(req);
  if (!t) return null;
  const d = load();
  const id = d.sessions[t];
  return id ? d.students[id] || null : null;
}

async function handle(req, res, parts) { // parts = ["api", "auth", action]
  const action = parts[2];
  if (action === "login" && req.method === "POST") {
    const { name, email } = await readBody(req);
    const cleanName = String(name || "").trim().slice(0, 60);
    const cleanEmail = String(email || "").trim().toLowerCase().slice(0, 120);
    if (cleanName.length < 2) return send(res, 400, { error: "Please enter your name (at least 2 letters)." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return send(res, 400, { error: "Please enter a valid email address." });
    const d = load();
    let student = Object.values(d.students).find((s) => s.email === cleanEmail);
    if (!student) {
      student = { id: crypto.randomUUID(), name: cleanName, email: cleanEmail, createdAt: new Date().toISOString() };
      d.students[student.id] = student;
    }
    const token = crypto.randomBytes(24).toString("hex");
    d.sessions[token] = student.id;
    save(d);
    return send(res, 200, { token, student: { id: student.id, name: student.name, email: student.email } });
  }
  if (action === "me" && req.method === "GET") {
    const s = studentFromRequest(req);
    if (!s) return send(res, 401, { error: "Please sign in first." });
    return send(res, 200, { id: s.id, name: s.name, email: s.email });
  }
  if (action === "logout" && req.method === "POST") {
    const t = tokenOf(req);
    const d = load();
    if (t && d.sessions[t]) { delete d.sessions[t]; save(d); }
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "Not found" });
}

const studentById = (id) => load().students[id] || null;


// Used by the new login (onboarding.js) so both systems share one token.
function createSession(name, email) {
  const d = load();
  let student = Object.values(d.students).find((x) => x.email === email);
  if (!student) {
    student = { id: crypto.randomUUID(), name, email, createdAt: new Date().toISOString() };
    d.students[student.id] = student;
  }
  const token = crypto.randomBytes(24).toString("hex");
  d.sessions[token] = student.id;
  save(d);
  return { token, student: { id: student.id, name: student.name, email: student.email } };
}

module.exports = { handle, studentFromRequest, studentById, createSession };
