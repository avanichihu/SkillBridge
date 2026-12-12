// HTTP routes for the sequential course flow. All of them need a signed-in student.
const fs = require("fs");
const path = require("path");
const auth = require("./auth");
const curriculum = require("./curriculum");
const { createService, HttpError } = require("./progress");

const FILE = path.join(__dirname, "data", "progress.json");
const certificates = require("./certificates").createFileStore();
const courseTitle = (id) => {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, "data", "courses.json"), "utf8"))[id].title; } catch { return id; }
};
const service = createService({
  load: () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return { students: {} }; } },
  save: (d) => fs.writeFileSync(FILE, JSON.stringify(d, null, 2)),
  getAll: curriculum.all,
  certificates,
  getStudent: auth.studentById,
  getCourseTitle: courseTitle,
});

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

// Returns true when it handled the request, false when the route is not one of ours.
async function route(req, res, parts) { // parts = ["api", resource, id, action, ...]
  const [, resource, id, action, extra] = parts;
  const m = req.method;
  let fn = null;
  if (resource === "courses" && id && action === "enroll" && m === "POST") fn = (s) => service.enroll(s, id);
  else if (resource === "courses" && id && action === "progress" && m === "GET") fn = (s) => service.getProgress(s, id);
  else if (resource === "courses" && id && action === "final-quiz" && !extra && m === "GET") fn = (s) => service.getFinalQuiz(s, id);
  else if (resource === "courses" && id && action === "final-quiz" && extra === "submit" && m === "POST") fn = (s, b) => service.submitFinalQuiz(s, id, b);
  else if (resource === "lessons" && id && action === "complete" && m === "POST") fn = (s) => service.completeLesson(s, id);
  else if (resource === "modules" && id && action === "quiz" && m === "GET") fn = (s) => service.getModuleQuiz(s, id);
  else if (resource === "quizzes" && id && action === "submit" && m === "POST") fn = (s, b) => service.submitModuleQuiz(s, id, b);
  if (!fn) return false;
  try {
    const student = auth.studentFromRequest(req);
    if (!student) throw new HttpError(401, "Please sign in first.");
    const body = m === "POST" ? await readBody(req) : {};
    send(res, 200, fn(student.id, body));
  } catch (e) {
    if (e instanceof HttpError) send(res, e.status, { error: e.message, ...e.extra });
    else { console.error(e); send(res, 500, { error: "Server error" }); }
  }
  return true;
}

module.exports = { route, service, certificates };
