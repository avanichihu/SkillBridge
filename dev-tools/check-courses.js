// Checks every course for mistakes. Run: node dev-tools/check-courses.js
const curriculum = require("../backend/curriculum");
let bad = 0;
const err = (c, m) => { bad++; console.log("  ✗ [" + c + "] " + m); };
for (const [id, c] of Object.entries(curriculum.all())) {
  console.log(id);
  const per = c.settings.finalPerLevel, ids = new Set();
  const chk = (qq, where) => {
    if (!qq.question || !Array.isArray(qq.options) || qq.options.length < 2) err(id, where + ": needs a question and 2+ options");
    else if (!Number.isInteger(qq.correct) || qq.correct < 0 || qq.correct >= qq.options.length) err(id, where + ": 'correct' is out of range");
    if (!qq.explanation) err(id, where + ": missing explanation");
    if (!qq.trap) err(id, where + ": missing trap (why wrong answers are wrong)");
  };
  const lessonIds = new Set();
  c.modules.forEach((m) => {
    if (ids.has(m.id)) err(id, "duplicate module id " + m.id); ids.add(m.id);
    if (!m.lessons.length) err(id, m.id + ": no lessons");
    m.lessons.forEach((l) => { lessonIds.add(l.id); if (!l.content || l.content.length < 80) err(id, l.id + ": lesson text is too short"); });
    const size = c.settings.moduleQuizSize || m.quiz.length;
    if (m.quiz.length < size) err(id, m.id + ": needs at least " + size + " quiz questions (has " + m.quiz.length + ")");
    m.quiz.forEach((qq, i) => { chk(qq, m.id + " Q" + (i + 1)); if (qq.lesson && !lessonIds.has(qq.lesson)) err(id, m.id + " Q" + (i + 1) + ": unknown lesson " + qq.lesson); });
  });
  ["EASY", "MEDIUM", "HARD"].forEach((lv) => {
    const n = c.finalBank.filter((q) => q.difficulty === lv).length;
    if (n < per) err(id, "final bank needs " + per + "+ " + lv + " questions (has " + n + ")");
  });
  c.finalBank.forEach((qq) => { chk(qq, qq.id); if (ids.has(qq.id)) err(id, "duplicate id " + qq.id); ids.add(qq.id); });
}
console.log(bad ? "\n" + bad + " problem(s) found." : "\nAll courses look good.");
process.exit(bad ? 1 : 0);
