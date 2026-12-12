// Testing helper: signs a student through the real course rules by answering every quiz correctly.
// Usage: node dev-tools/fast-forward.js you@example.com [python]
const fs = require("fs");
const path = require("path");
const curriculum = require("../backend/curriculum");
const { service } = require("../backend/progressApi");

const email = (process.argv[2] || "").toLowerCase();
const courseId = process.argv[3] || "python";
let students = {};
try { students = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "backend", "data", "students.json"), "utf8")).students; } catch {}
const st = Object.values(students).find((s) => s.email === email);
if (!st) { console.log("No student with that email. Sign in once first, then run this again."); process.exit(1); }
const course = curriculum.get(courseId);
if (!course) { console.log("Unknown course: " + courseId); process.exit(1); }

service.enroll(st.id, courseId);
for (const m of course.modules) {
  const p = service.getProgress(st.id, courseId).modules.find((x) => x.id === m.id);
  if (p.status === "COMPLETED") continue;
  m.lessons.forEach((l) => service.completeLesson(st.id, l.id));
  const quiz = service.getModuleQuiz(st.id, m.id);
  const answers = quiz.questions.map((q) => {
    const d = m.quiz[parseInt(q.id.split("-q")[1], 10)];
    return { questionId: q.id, choice: q.options.indexOf(d.options[d.correct]) };
  });
  service.submitModuleQuiz(st.id, quiz.quizId, { attemptId: quiz.attemptId, answers });
}
if (!service.getProgress(st.id, courseId).finalQuiz.passed) {
  const quiz = service.getFinalQuiz(st.id, courseId);
  const bank = Object.fromEntries(course.finalBank.map((q) => [q.id, q]));
  const answers = quiz.questions.map((q) => ({ questionId: q.id, choice: q.options.indexOf(bank[q.id].options[bank[q.id].correct]) }));
  service.submitFinalQuiz(st.id, courseId, { attemptId: quiz.attemptId, answers });
}
// Testing only: with --with-interview the interview is recorded as passed (score 80) so you can see the certificate.
if (process.argv.includes("--with-interview") && service.getProgress(st.id, courseId).interview.status === "UNLOCKED")
  service.recordInterviewResult(st.id, courseId, { score: 80, passed: true, feedback: "Recorded by the testing helper." });
console.log("Done. " + service.getProgress(st.id, courseId).nextStep);
