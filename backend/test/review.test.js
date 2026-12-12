const test = require("node:test");
const assert = require("node:assert/strict");
const { createService } = require("../progress");

function setup() {
  let data = { students: {} };
  const quiz = [0, 1, 2, 3].map((i) => ({ question: "Q" + i, options: ["A", "B", "C", "D"], correct: 1,
    explanation: "EXPLAIN-SECRET" + i, trap: "TRAP" + i, lesson: "m1-l1" }));
  const course = {
    settings: { moduleQuizPassMark: 60, finalPassMark: 60, hardMinPercent: 40, finalPerLevel: 1, interviewPassMark: 60, maxAttempts: 3, waitMinutes: 10, moduleQuizSize: 2 },
    modules: [{ id: "m1", title: "Module 1", lessons: [{ id: "m1-l1", title: "Lesson one", content: "x", video: "" }], quiz }],
    finalBank: [],
  };
  const svc = createService({ load: () => JSON.parse(JSON.stringify(data)), save: (d) => { data = JSON.parse(JSON.stringify(d)); },
    getAll: () => ({ demo: course }), certificates: {} });
  svc.enroll("s1", "demo");
  svc.completeLesson("s1", "m1-l1");
  return svc;
}

test("each attempt uses only the configured number of questions and hides explanations", () => {
  const quiz = setup().getModuleQuiz("s1", "m1");
  assert.equal(quiz.questions.length, 2);
  const text = JSON.stringify(quiz);
  assert.ok(!text.includes("EXPLAIN-SECRET") && !text.includes("TRAP"));
});

test("after submitting, the review explains right and wrong answers", () => {
  const svc = setup();
  const quiz = svc.getModuleQuiz("s1", "m1");
  const answers = quiz.questions.map((q) => ({ questionId: q.id, choice: q.options.indexOf("A") }));
  const res = svc.submitModuleQuiz("s1", "m1-quiz", { attemptId: quiz.attemptId, answers });
  assert.equal(res.review.length, 2);
  assert.ok(res.review.every((r) => !r.correct && r.yourAnswer === "A" && r.correctAnswer === "B"));
  assert.ok(res.review[0].whyWrong.startsWith("TRAP"));
  assert.ok(res.review[0].explanation.includes("EXPLAIN-SECRET"));
  assert.deepEqual(res.revision, [{ lesson: "Lesson one", missed: 2 }]);
});

test("unanswered questions are marked as not answered", () => {
  const svc = setup();
  const quiz = svc.getModuleQuiz("s1", "m1");
  const res = svc.submitModuleQuiz("s1", "m1-quiz", { attemptId: quiz.attemptId, answers: [] });
  assert.ok(res.review.every((r) => r.whyWrong === "You did not answer this question." && r.yourAnswer === null));
});
