// SkillBridge backend: serves the frontend and a small JSON API. No dependencies needed.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const FRONTEND = path.join(__dirname, "..", "frontend");
const DATA = path.join(__dirname, "data");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const write = (f, d) => fs.writeFileSync(path.join(DATA, f), JSON.stringify(d, null, 2));

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

function send(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function body(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); } });
  });
}

async function api(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean); // ["api", ...]
  const [, resource, id] = parts;
  if (resource === "health") return send(res, 200, { status: "ok" });
  if (resource === "courses") {
    const courses = read("courses.json");
    if (!id) return send(res, 200, courses);
    return courses[id] ? send(res, 200, courses[id]) : send(res, 404, { error: "Course not found" });
  }
  if (resource === "lessons") {
    const lessons = read("lessons.json");
    if (!id) return send(res, 200, lessons);
    return lessons[id] ? send(res, 200, lessons[id]) : send(res, 404, { error: "Lessons not found" });
  }
  if (resource === "quiz") return send(res, 200, read("quiz.json"));
  if (resource === "profile") {
    const db = read("db.json");
    if (req.method === "GET") return send(res, 200, db.profile);
    if (req.method === "PUT") { db.profile = await body(req); write("db.json", db); return send(res, 200, db.profile); }
  }
  if (resource === "enrollments") {
    const db = read("db.json");
    if (req.method === "GET") return send(res, 200, db.enrollments);
    if (req.method === "POST") {
      const { courseId } = await body(req);
      if (!courseId) return send(res, 400, { error: "courseId required" });
      if (!db.enrollments.includes(courseId)) db.enrollments.push(courseId);
      write("db.json", db);
      return send(res, 201, db.enrollments);
    }
    if (req.method === "DELETE" && id) {
      db.enrollments = db.enrollments.filter((c) => c !== id);
      write("db.json", db);
      return send(res, 200, db.enrollments);
    }
  }
  return send(res, 404, { error: "Not found" });
}

function serveStatic(res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.normalize(path.join(FRONTEND, rel));
  if (!file.startsWith(FRONTEND)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("404 Not Found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) return api(req, res, url).catch(() => send(res, 500, { error: "Server error" }));
  serveStatic(res, url);
}).listen(PORT, () => console.log(`SkillBridge running at http://localhost:${PORT}`));
