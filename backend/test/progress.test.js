const test = require("node:test");
const assert = require("node:assert/strict");
const { createService, HttpError } = require("../progress");
const curriculum = require("../curriculum");
const { createStore: createCertStore } = require("../certificates");

const S = "student-1";
function setup() {
  let data = { students: {} };
  let t = Date.parse("2026-01-01T10:00:00Z");
  const getAll = () => {
    const all = JSON.parse(JSON.stringify(curriculum.all()));
    all.python.settings = { ...all.python.settings, maxAttempts: 3, waitMinutes: 10 };
    return all;
  };
  let certData = { certs: {} };
  const certs = createCertStore({ load: () => JSON.parse(JSON.stringify(certData)), save: (d) => { certData = JSON.parse(JSON.stringify(d)); } });
  const svc = createService({
    load: () => JSON.parse(JSON.stringify(data)),
    save: (d) => { data = JSON.parse(JSON.stringify(d)); },
    getAll, now: () => t,
    certificates: certs, getStudent: (id) => ({ name: id === S ? 'Avani Jain' : 'Other Student' }), getCourseTitle: () => 'Python Programming',
  });
  svc.enroll(S, "python");
  return { svc, certs, all: getAll().python, advance: (min) => { t += min * 60000; } };
}
const forbidden = (status) => (e) => e instanceof HttpError && e.status === status && e.message.length > 10;

function doLessons(env, moduleId) {
  env.all.modules.find((m) => m.id === moduleId).lessons.forEach((l) => env.svc.completeLesson(S, l.id));
}
function takeModuleQuiz(env, moduleId, wrong) {
  const def = env.all.modules.find((m) => m.id === moduleId);
  const quiz = env.svc.getModuleQuiz(S, moduleId);
  const answers = quiz.questions.map((q) => {
    const d = def.quiz[parseInt(q.id.split("-q")[1], 10)];
    const right = d.options[d.correct];
    return { questionId: q.id, choice: wrong ? q.options.findIndex((o) => o !== right) : q.options.indexOf(right) };
  });
  return env.svc.submitModuleQuiz(S, quiz.quizId, { attemptId: quiz.attemptId, answers });
}
function passAllModules(env) {
  env.all.modules.forEach((m) => { doLessons(env, m.id); assert.equal(takeModuleQuiz(env, m.id).passed, true); });
}
function takeFinal(env, rightLevels) {
  const quiz = env.svc.getFinalQuiz(S, "python");
  const bank = Object.fromEntries(env.all.finalBank.map((q) => [q.id, q]));
  const answers = quiz.questions.map((q) => {
    const d = bank[q.id];
    const right = d.options[d.correct];
    const wantRight = rightLevels.includes(d.difficulty);
    return { questionId: q.id, choice: wantRight ? q.options.indexOf(right) : q.options.findIndex((o) => o !== right) };
  });
  return env.svc.submitFinalQuiz(S, "python", { attemptId: quiz.attemptId, answers });
}

test("cannot open module 2 before passing quiz 1", () => {
  const env = setup();
  assert.throws(() => env.svc.completeLesson(S, "py-m2-l1"), forbidden(403));
  assert.throws(() => env.svc.getModuleQuiz(S, "py-m2"), forbidden(403));
  doLessons(env, "py-m1"); // lessons alone are not enough
  assert.throws(() => env.svc.completeLesson(S, "py-m2-l1"), forbidden(403));
  assert.equal(env.svc.getProgress(S, "python").modules[1].status, "LOCKED");
  takeModuleQuiz(env, "py-m1");
  assert.equal(env.svc.getProgress(S, "python").modules[1].status, "UNLOCKED");
  env.svc.completeLesson(S, "py-m2-l1");
});

test("a module quiz needs all lessons of that module first", () => {
  const env = setup();
  env.svc.completeLesson(S, "py-m1-l1");
  assert.throws(() => env.svc.getModuleQuiz(S, "py-m1"), forbidden(403));
});

test("locked modules do not send their lesson text", () => {
  const env = setup();
  const p = env.svc.getProgress(S, "python");
  assert.equal(p.modules[0].lessons[0].content.length > 0, true);
  assert.equal(p.modules[1].lessons[0].content, undefined);
});

test("final quiz is locked until all module quizzes are passed", () => {
  const env = setup();
  assert.throws(() => env.svc.getFinalQuiz(S, "python"), forbidden(403));
  doLessons(env, "py-m1"); takeModuleQuiz(env, "py-m1");
  doLessons(env, "py-m2"); takeModuleQuiz(env, "py-m2");
  doLessons(env, "py-m3"); // quiz 3 not passed yet
  assert.throws(() => env.svc.getFinalQuiz(S, "python"), forbidden(403));
  takeModuleQuiz(env, "py-m3");
  assert.equal(env.svc.getProgress(S, "python").stage, "FINAL_QUIZ");
  assert.equal(env.svc.getFinalQuiz(S, "python").questions.length, 15);
});

test("interview and certificate stay locked until the final quiz is passed", () => {
  const env = setup();
  passAllModules(env);
  let p = env.svc.getProgress(S, "python");
  assert.equal(p.interview.status, "LOCKED");
  assert.equal(p.certificate.status, "LOCKED");
  assert.equal(takeFinal(env, ["EASY", "MEDIUM", "HARD"]).passed, true);
  p = env.svc.getProgress(S, "python");
  assert.equal(p.stage, "INTERVIEW");
  assert.equal(p.interview.status, "UNLOCKED");
  assert.equal(p.certificate.status, "LOCKED");
});

test("quiz payloads never contain correct answers", () => {
  const env = setup();
  doLessons(env, "py-m1");
  const q1 = JSON.stringify(env.svc.getModuleQuiz(S, "py-m1"));
  assert.equal(q1.includes("correct"), false);
  passAllModules(env);
  const fq = JSON.stringify(env.svc.getFinalQuiz(S, "python"));
  assert.equal(/correct|difficulty|EASY|HARD/.test(fq), false);
});

test("failed quiz: 10 minute wait, then retry, max 3 attempts", () => {
  const env = setup();
  doLessons(env, "py-m1");
  const r1 = takeModuleQuiz(env, "py-m1", true);
  assert.equal(r1.passed, false);
  assert.equal(r1.canRetry, true);
  assert.throws(() => env.svc.getModuleQuiz(S, "py-m1"), forbidden(429));
  env.advance(10);
  takeModuleQuiz(env, "py-m1", true);
  env.advance(10);
  const r3 = takeModuleQuiz(env, "py-m1", true);
  assert.equal(r3.canRetry, false);
  env.advance(60);
  assert.throws(() => env.svc.getModuleQuiz(S, "py-m1"), forbidden(403));
});

test("a quiz attempt can only be submitted once", () => {
  const env = setup();
  doLessons(env, "py-m1");
  const quiz = env.svc.getModuleQuiz(S, "py-m1");
  env.svc.submitModuleQuiz(S, quiz.quizId, { attemptId: quiz.attemptId, answers: [] });
  env.advance(10);
  assert.throws(() => env.svc.submitModuleQuiz(S, quiz.quizId, { attemptId: quiz.attemptId, answers: [] }), forbidden(400));
});

test("final quiz needs the hard-level minimum as well as the total", () => {
  const env = setup();
  passAllModules(env);
  const r = takeFinal(env, ["EASY", "MEDIUM"]); // 10 of 15 = 67% but 0% in hard
  assert.equal(r.score, 67);
  assert.equal(r.levels.HARD.percent, 0);
  assert.equal(r.passed, false);
  assert.match(r.reason, /hard/);
  env.advance(10);
  const r2 = takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  assert.equal(r2.passed, true);
  assert.equal(r2.levels.EASY.total, 5);
});

test("students are separate from each other", () => {
  const env = setup();
  assert.equal(env.svc.getProgress("other", "python").enrolled, false);
  assert.throws(() => env.svc.completeLesson("other", "py-m1-l1"), forbidden(403));
});

test("interview is locked until the final quiz is passed", () => {
  const env = setup();
  passAllModules(env);
  assert.throws(() => env.svc.assertInterviewAccess(S, "python"), forbidden(403));
  assert.throws(() => env.svc.recordInterviewResult(S, "python", { score: 90, passed: true }), forbidden(403));
  takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  env.svc.assertInterviewAccess(S, "python"); // now allowed
});

test("a failed interview can be retried and does not finish the course", () => {
  const env = setup();
  passAllModules(env);
  takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  const p = env.svc.recordInterviewResult(S, "python", { score: 40, passed: false, feedback: "Needs more detail." });
  assert.equal(p.interview.result, "FAILED");
  assert.equal(p.stage, "INTERVIEW");
  assert.equal(p.certificate.status, "LOCKED");
  env.svc.assertInterviewAccess(S, "python"); // can try again
});

test("the interview pass mark is checked again when the result is saved", () => {
  const env = setup();
  passAllModules(env);
  takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  const p = env.svc.recordInterviewResult(S, "python", { score: 30, passed: true });
  assert.equal(p.interview.result, "FAILED");
});

test("passing the interview completes the course and issues the certificate", () => {
  const env = setup();
  passAllModules(env);
  takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  const p = env.svc.recordInterviewResult(S, "python", { score: 85, passed: true, feedback: "Good answers." });
  assert.equal(p.interview.result, "PASSED");
  assert.equal(p.stage, "COMPLETED");
  assert.equal(p.certificate.status, "ISSUED");
  assert.equal(p.percent, 100);
  assert.throws(() => env.svc.assertInterviewAccess(S, "python"), forbidden(409));
});

test("certificate is refused unless every step is passed", () => {
  const env = setup();
  assert.throws(() => env.svc.issueCertificate(S, "python"), forbidden(403));
  passAllModules(env);
  assert.throws(() => env.svc.issueCertificate(S, "python"), forbidden(403)); // final quiz not passed
  takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  assert.throws(() => env.svc.issueCertificate(S, "python"), forbidden(403)); // interview not passed
  env.svc.recordInterviewResult(S, "python", { score: 30, passed: false });
  assert.throws(() => env.svc.issueCertificate(S, "python"), forbidden(403)); // interview failed
  assert.equal(env.svc.getProgress(S, "python").certificate.status, "LOCKED");
  assert.equal(env.certs.listFor(S).length, 0);
});

test("the certificate is issued when the interview is passed, with a unique code", () => {
  const env = setup();
  passAllModules(env);
  takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  const p = env.svc.recordInterviewResult(S, "python", { score: 85, passed: true });
  assert.equal(p.certificate.status, "ISSUED");
  assert.match(p.certificate.code, /^SB-[A-Z2-9]{10}$/);
  const cert = env.certs.get(p.certificate.code);
  assert.equal(cert.studentName, "Avani Jain");
  assert.equal(cert.courseTitle, "Python Programming");
  assert.equal(env.certs.get("SB-AAAAAAAAAA"), null); // unknown code is invalid
});

test("the certificate is issued once only", () => {
  const env = setup();
  passAllModules(env);
  takeFinal(env, ["EASY", "MEDIUM", "HARD"]);
  const p = env.svc.recordInterviewResult(S, "python", { score: 85, passed: true });
  const again = env.svc.issueCertificate(S, "python");
  assert.equal(again.code, p.certificate.code);
  assert.equal(env.certs.listFor(S).length, 1);
  const other = env.certs.issue({ studentId: "s2", studentName: "B", courseId: "python", courseTitle: "Python Programming" });
  assert.notEqual(other.code, again.code);
  assert.equal(env.certs.issue({ studentId: "s2", studentName: "B", courseId: "python", courseTitle: "x" }).code, other.code);
});
