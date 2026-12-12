// Course structure for the sequential flow: modules, lessons, module quizzes, final question bank.
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "data", "curriculum.json");
const DIR = path.join(__dirname, "data", "courses");
// Every .json file in data/courses is one course; the file name is the course id.
const all = () => {
  const base = JSON.parse(fs.readFileSync(FILE, "utf8"));
  try {
    for (const f of fs.readdirSync(DIR))
      if (f.endsWith(".json")) base[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  } catch (e) { /* no extra courses folder */ }
  return base;
};
const get = (courseId) => all()[courseId] || null;

// Safe public view: titles and counts only. No lesson text, questions or answers.
function outline(courseId) {
  const c = get(courseId);
  if (!c) return null;
  return {
    courseId,
    settings: c.settings,
    modules: c.modules.map((m, i) => ({
      id: m.id, order: i + 1, title: m.title,
      lessons: m.lessons.map((l) => ({ id: l.id, title: l.title })),
      quiz: { questions: Math.min(m.quiz.length, c.settings.moduleQuizSize || m.quiz.length) },
    })),
    finalQuiz: { perLevel: c.settings.finalPerLevel, levels: ["EASY", "MEDIUM", "HARD"] },
  };
}

function handle(req, res, parts) { // parts = ["api", "curriculum", courseId]
  const o = parts[2] ? outline(parts[2]) : null;
  res.writeHead(o ? 200 : 404, { "Content-Type": "application/json" });
  res.end(JSON.stringify(o || { error: "Course not found" }));
}

module.exports = { all, get, outline, handle };
