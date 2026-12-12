// Sequential course flow rules. Every rule is enforced here on the server.
// Flow: modules (lessons + quiz) -> final quiz -> AI interview -> certificate.
const crypto = require("crypto");

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra || {}; }
}
const LEVELS = ["EASY", "MEDIUM", "HARD"];
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function createService({ load, save, getAll, certificates, getStudent = () => null, getCourseTitle = (id) => id, now = () => Date.now(), random = Math.random }) {
  const iso = () => new Date(now()).toISOString();
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // ---------- lookups ----------
  function getCourse(courseId) {
    const c = getAll()[courseId];
    if (!c) throw new HttpError(404, "This course has no sequential curriculum yet.");
    return c;
  }
  function findModule(moduleId) {
    for (const [courseId, course] of Object.entries(getAll())) {
      const index = course.modules.findIndex((m) => m.id === moduleId);
      if (index >= 0) return { courseId, course, module: course.modules[index], index };
    }
    throw new HttpError(404, "Module not found.");
  }
  function findLesson(lessonId) {
    for (const [courseId, course] of Object.entries(getAll())) {
      for (let index = 0; index < course.modules.length; index++) {
        const lesson = course.modules[index].lessons.find((l) => l.id === lessonId);
        if (lesson) return { courseId, course, module: course.modules[index], index, lesson };
      }
    }
    throw new HttpError(404, "Lesson not found.");
  }
  const recordOf = (data, studentId, courseId) => (data.students[studentId] || {})[courseId] || null;
  function needRecord(data, studentId, courseId) {
    const rec = recordOf(data, studentId, courseId);
    if (!rec) throw new HttpError(403, "Please enroll in this course first.");
    return rec;
  }
  const modRec = (rec, moduleId) => (rec.modules[moduleId] = rec.modules[moduleId] || { attempts: [], passed: false, open: null });

  // ---------- status ----------
  function compute(course, rec) {
    let prevDone = true;
    const modules = course.modules.map((m, i) => {
      const lessonsDone = m.lessons.filter((l) => rec.lessonsDone.includes(l.id)).length;
      const quizPassed = !!(rec.modules[m.id] && rec.modules[m.id].passed);
      const done = lessonsDone === m.lessons.length && quizPassed;
      const status = done ? "COMPLETED" : prevDone ? "UNLOCKED" : "LOCKED";
      prevDone = done;
      return { m, order: i + 1, status, lessonsDone, quizPassed };
    });
    const allModulesDone = modules.every((x) => x.status === "COMPLETED");
    const finalPassed = !!rec.final.passed;
    const interviewPassed = !!(rec.interview && rec.interview.status === "PASSED");
    const stage = !allModulesDone ? "IN_MODULES" : !finalPassed ? "FINAL_QUIZ" : !interviewPassed ? "INTERVIEW" : "COMPLETED";
    return {
      modules, allModulesDone, finalPassed, interviewPassed, stage,
      finalStatus: finalPassed ? "COMPLETED" : allModulesDone ? "UNLOCKED" : "LOCKED",
      interviewStatus: interviewPassed ? "COMPLETED" : finalPassed ? "UNLOCKED" : "LOCKED",
      certificateStatus: rec.certificate ? "ISSUED" : interviewPassed ? "READY" : "LOCKED",
    };
  }

  function attemptInfo(attempts, passed, s) {
    const used = attempts.length;
    const left = Math.max(0, s.maxAttempts - used);
    const last = attempts[used - 1];
    let nextRetryAt = null;
    if (last && !passed && left > 0) {
      const t = Date.parse(last.at) + s.waitMinutes * 60000;
      if (t > now()) nextRetryAt = new Date(t).toISOString();
    }
    return { attemptsUsed: used, attemptsLeft: left, nextRetryAt };
  }
  function guardAttempts(attempts, s) {
    if (attempts.length >= s.maxAttempts)
      throw new HttpError(403, `You have used all ${s.maxAttempts} attempts for this quiz. Please ask your instructor to reset it.`);
    const last = attempts[attempts.length - 1];
    if (last) {
      const retryAt = Date.parse(last.at) + s.waitMinutes * 60000;
      if (now() < retryAt) {
        const mins = Math.ceil((retryAt - now()) / 60000);
        throw new HttpError(429, `Please wait ${mins} more minute(s) before trying again.`, { retryAt: new Date(retryAt).toISOString() });
      }
    }
  }

  function view(courseId, course, rec) {
    const c = compute(course, rec);
    const s = course.settings;
    const modules = c.modules.map(({ m, order, status, lessonsDone, quizPassed }) => {
      const open = status !== "LOCKED"; // lesson text is only sent for unlocked modules
      const attempts = (rec.modules[m.id] || {}).attempts || [];
      return {
        id: m.id, order, title: m.title, status, lessonsDone, lessonsTotal: m.lessons.length, quizPassed,
        quiz: { id: m.id + "-quiz", ...attemptInfo(attempts, quizPassed, s) },
        lessons: m.lessons.map((l) => {
          const done = rec.lessonsDone.includes(l.id);
          return open ? { id: l.id, title: l.title, content: l.content, video: l.video, done } : { id: l.id, title: l.title, done: false };
        }),
      };
    });
    const totalLessons = course.modules.reduce((n, m) => n + m.lessons.length, 0);
    const doneLessons = c.modules.reduce((n, x) => n + x.lessonsDone, 0);
    const doneSteps = doneLessons + c.modules.filter((x) => x.quizPassed).length + (c.finalPassed ? 1 : 0) + (c.interviewPassed ? 1 : 0);
    const totalSteps = totalLessons + course.modules.length + 2;

    let nextStep;
    if (c.stage === "IN_MODULES") {
      const cur = c.modules.find((x) => x.status === "UNLOCKED");
      nextStep = cur.lessonsDone < cur.m.lessons.length ? `Finish the lessons in ${cur.m.title}.` : `Pass the quiz for ${cur.m.title}.`;
    } else if (c.stage === "FINAL_QUIZ") nextStep = "Take the final quiz.";
    else if (c.stage === "INTERVIEW") nextStep = "Complete the AI proctored interview.";
    else nextStep = c.certificateStatus === "ISSUED" ? "Course complete. Your certificate is ready." : "Course complete. Get your certificate.";

    const firstOpen = c.modules.find((x) => x.status !== "COMPLETED");
    const finalAttempts = rec.final.attempts;
    return {
      courseId, enrolled: true, stage: c.stage,
      currentModuleOrder: firstOpen ? firstOpen.order : course.modules.length,
      percent: pct(doneSteps, totalSteps), nextStep, modules,
      finalQuiz: { status: c.finalStatus, passed: c.finalPassed, bestScore: finalAttempts.reduce((b, a) => Math.max(b, a.score), 0),
        ...attemptInfo(finalAttempts, c.finalPassed, s) },
      interview: { status: c.interviewStatus, result: rec.interview ? rec.interview.status : null,
        score: rec.interview ? rec.interview.score : null, feedback: rec.interview ? rec.interview.feedback : null },
      certificate: { status: c.certificateStatus, code: rec.certificate || null },
    };
  }

  // ---------- quiz helpers ----------
  function present(items) { // items: [{id,text,options}] -> shuffled options + a server-side record of the shuffle
    const open = { id: crypto.randomUUID(), startedAt: iso(), questions: [] };
    const shown = items.map((it) => {
      const perm = shuffle(it.options.map((_, i) => i));
      open.questions.push({ id: it.id, perm });
      return { id: it.id, text: it.text, options: perm.map((p) => it.options[p]) };
    });
    return { open, shown };
  }
  function grade(open, answers, correctById) {
    const list = Array.isArray(answers) ? answers : [];
    const result = {};
    for (const q of open.questions) {
      const a = list.find((x) => x && x.questionId === q.id);
      const choice = a && Number.isInteger(a.choice) ? a.choice : -1;
      result[q.id] = choice >= 0 && choice < q.perm.length && q.perm[choice] === correctById[q.id];
    }
    return result;
  }
  function checkOpen(open, attemptId) {
    if (!open || open.id !== attemptId)
      throw new HttpError(400, "This quiz attempt is not valid or was already submitted. Please start the quiz again.");
  }

  // Question-by-question review. Built only after a submit, so it never reaches the page before the attempt is locked.
  function buildReview(course, open, answers, byId, marks) {
    const list = Array.isArray(answers) ? answers : [];
    const titles = {};
    course.modules.forEach((m) => m.lessons.forEach((l) => (titles[l.id] = l.title)));
    const review = open.questions.map((q) => {
      const d = byId[q.id];
      const a = list.find((x) => x && x.questionId === q.id);
      const choice = a && Number.isInteger(a.choice) && a.choice >= 0 && a.choice < q.perm.length ? a.choice : -1;
      const ok = !!marks[q.id];
      const item = {
        id: q.id, question: d.question, difficulty: d.difficulty || null, correct: ok,
        options: q.perm.map((p) => d.options[p]), choice, correctChoice: q.perm.indexOf(d.correct),
        yourAnswer: choice >= 0 ? d.options[q.perm[choice]] : null, correctAnswer: d.options[d.correct],
        explanation: d.explanation || "", lesson: d.lesson ? titles[d.lesson] || null : null,
      };
      if (!ok) item.whyWrong = choice < 0 ? "You did not answer this question." : d.trap || "This option does not match what the lesson teaches.";
      return item;
    });
    const missed = {};
    review.filter((r) => !r.correct && r.lesson).forEach((r) => (missed[r.lesson] = (missed[r.lesson] || 0) + 1));
    const revision = Object.keys(missed).map((t) => ({ lesson: t, missed: missed[t] })).sort((a, b) => b.missed - a.missed);
    return { review, revision };
  }

  // ---------- public methods ----------
  function enroll(studentId, courseId) {
    const course = getCourse(courseId);
    const data = load();
    data.students[studentId] = data.students[studentId] || {};
    if (!data.students[studentId][courseId])
      data.students[studentId][courseId] = { enrolledAt: iso(), lessonsDone: [], modules: {}, final: { attempts: [], passed: false, open: null }, interview: null, certificate: null };
    save(data);
    return view(courseId, course, data.students[studentId][courseId]);
  }

  function getProgress(studentId, courseId) {
    const course = getCourse(courseId);
    const rec = recordOf(load(), studentId, courseId);
    if (!rec) return { courseId, enrolled: false, nextStep: "Enroll to start Module 1." };
    return view(courseId, course, rec);
  }

  function moduleAccess(course, rec, index) {
    const m = compute(course, rec).modules[index];
    if (m.status === "LOCKED") {
      const prev = course.modules[index - 1];
      throw new HttpError(403, `${m.m.title} is locked. Finish the lessons and pass the quiz of ${prev.title} first.`);
    }
    return m;
  }

  function completeLesson(studentId, lessonId) {
    const { courseId, course, index, lesson } = findLesson(lessonId);
    const data = load();
    const rec = needRecord(data, studentId, courseId);
    moduleAccess(course, rec, index);
    if (!rec.lessonsDone.includes(lesson.id)) rec.lessonsDone.push(lesson.id);
    save(data);
    return view(courseId, course, rec);
  }

  function moduleItems(m) {
    return m.quiz.map((q, i) => ({ id: `${m.id}-q${i}`, text: q.question, options: q.options }));
  }

  function moduleQuizAccess(course, rec, index) {
    const m = moduleAccess(course, rec, index);
    if (m.lessonsDone < m.m.lessons.length)
      throw new HttpError(403, `Finish all ${m.m.lessons.length} lessons of ${m.m.title} before taking its quiz.`);
    if (m.quizPassed) throw new HttpError(409, "You already passed this quiz.");
  }

  function getModuleQuiz(studentId, moduleId) {
    const { courseId, course, module: m, index } = findModule(moduleId);
    const data = load();
    const rec = needRecord(data, studentId, courseId);
    moduleQuizAccess(course, rec, index);
    const mr = modRec(rec, m.id);
    guardAttempts(mr.attempts, course.settings);
    let items = moduleItems(m);
    const size = course.settings.moduleQuizSize;
    if (size && size < items.length) items = shuffle(items).slice(0, size);
    const { open, shown } = present(items);
    mr.open = open;
    save(data);
    return { quizId: m.id + "-quiz", attemptId: open.id, title: m.title + " Quiz", passMark: course.settings.moduleQuizPassMark,
      maxAttempts: course.settings.maxAttempts, attemptsUsed: mr.attempts.length, questions: shown };
  }

  function submitModuleQuiz(studentId, quizId, body) {
    if (!String(quizId).endsWith("-quiz")) throw new HttpError(404, "Quiz not found.");
    const { courseId, course, module: m, index } = findModule(String(quizId).slice(0, -5));
    const data = load();
    const rec = needRecord(data, studentId, courseId);
    moduleQuizAccess(course, rec, index);
    const mr = modRec(rec, m.id);
    guardAttempts(mr.attempts, course.settings);
    checkOpen(mr.open, (body || {}).attemptId);
    const correctById = {};
    m.quiz.forEach((q, i) => (correctById[`${m.id}-q${i}`] = q.correct));
    const marks = grade(mr.open, (body || {}).answers, correctById);
    const qById = {};
    m.quiz.forEach((q, i) => (qById[`${m.id}-q${i}`] = q));
    const reviewPack = buildReview(course, mr.open, (body || {}).answers, qById, marks);
    const total = mr.open.questions.length;
    const correct = Object.values(marks).filter(Boolean).length;
    const score = pct(correct, total);
    const passed = score >= course.settings.moduleQuizPassMark;
    mr.attempts.push({ score, passed, at: iso() });
    mr.open = null;
    if (passed) mr.passed = true;
    save(data);
    return { quizId, score, correct, total, passed, review: reviewPack.review, revision: reviewPack.revision, passMark: course.settings.moduleQuizPassMark,
      ...attemptInfo(mr.attempts, passed, course.settings), canRetry: !passed && mr.attempts.length < course.settings.maxAttempts,
      progress: view(courseId, course, rec) };
  }

  function finalAccess(course, rec) {
    const c = compute(course, rec);
    if (!c.allModulesDone) throw new HttpError(403, "The final quiz is locked. Finish every module and pass every module quiz first.");
    if (c.finalPassed) throw new HttpError(409, "You already passed the final quiz.");
  }

  function getFinalQuiz(studentId, courseId) {
    const course = getCourse(courseId);
    const data = load();
    const rec = needRecord(data, studentId, courseId);
    finalAccess(course, rec);
    guardAttempts(rec.final.attempts, course.settings);
    const per = course.settings.finalPerLevel;
    let items = [];
    for (const level of LEVELS) {
      const pool = course.finalBank.filter((q) => q.difficulty === level);
      if (pool.length < per) throw new HttpError(500, `The question bank needs at least ${per} ${level} questions.`);
      items = items.concat(shuffle(pool).slice(0, per).map((q) => ({ id: q.id, text: q.question, options: q.options })));
    }
    const { open, shown } = present(shuffle(items));
    rec.final.open = open;
    save(data);
    return { attemptId: open.id, title: "Final Quiz", passMark: course.settings.finalPassMark, hardMinPercent: course.settings.hardMinPercent,
      maxAttempts: course.settings.maxAttempts, attemptsUsed: rec.final.attempts.length, questions: shown };
  }

  function submitFinalQuiz(studentId, courseId, body) {
    const course = getCourse(courseId);
    const data = load();
    const rec = needRecord(data, studentId, courseId);
    finalAccess(course, rec);
    guardAttempts(rec.final.attempts, course.settings);
    checkOpen(rec.final.open, (body || {}).attemptId);
    const bank = {};
    course.finalBank.forEach((q) => (bank[q.id] = q));
    const correctById = {};
    Object.values(bank).forEach((q) => (correctById[q.id] = q.correct));
    const marks = grade(rec.final.open, (body || {}).answers, correctById);
    const reviewPack = buildReview(course, rec.final.open, (body || {}).answers, bank, marks);
    const levels = {};
    LEVELS.forEach((l) => (levels[l] = { correct: 0, total: 0, percent: 0 }));
    for (const [id, ok] of Object.entries(marks)) {
      const L = levels[bank[id].difficulty];
      L.total++;
      if (ok) L.correct++;
    }
    LEVELS.forEach((l) => (levels[l].percent = pct(levels[l].correct, levels[l].total)));
    const correct = LEVELS.reduce((n, l) => n + levels[l].correct, 0);
    const total = LEVELS.reduce((n, l) => n + levels[l].total, 0);
    const score = pct(correct, total);
    const hardOk = levels.HARD.percent >= (course.settings.hardMinPercent || 0);
    const passed = score >= course.settings.finalPassMark && hardOk;
    rec.final.attempts.push({ score, levels, passed, at: iso() });
    rec.final.open = null;
    if (passed) rec.final.passed = true;
    save(data);
    const reason = passed ? "" : score < course.settings.finalPassMark
      ? `You need ${course.settings.finalPassMark}% overall to pass.`
      : `You need at least ${course.settings.hardMinPercent}% in the hard level.`;
    return { score, correct, total, levels, passed, reason, review: reviewPack.review, revision: reviewPack.revision, passMark: course.settings.finalPassMark, hardMinPercent: course.settings.hardMinPercent,
      ...attemptInfo(rec.final.attempts, passed, course.settings), canRetry: !passed && rec.final.attempts.length < course.settings.maxAttempts,
      progress: view(courseId, course, rec) };
  }

  // ---------- interview ----------
  function interviewAccess(course, rec) {
    const c = compute(course, rec);
    if (!c.finalPassed) throw new HttpError(403, "The interview is locked. Pass the final quiz first.");
    if (c.interviewPassed) throw new HttpError(409, "You already passed the interview.");
  }
  function assertInterviewAccess(studentId, courseId) {
    const course = getCourse(courseId);
    interviewAccess(course, needRecord(load(), studentId, courseId));
  }
  // Issues the certificate only when module quizzes, final quiz and interview are all passed.
  // Called from the server itself, never from a request. Safe to call twice: it returns the same certificate.
  function issueInto(studentId, courseId, course, rec) {
    const c = compute(course, rec);
    if (!(c.allModulesDone && c.finalPassed && c.interviewPassed))
      throw new HttpError(403, "A certificate can only be issued after every module quiz, the final quiz and the interview are passed.");
    if (rec.certificate) return certificates.get(rec.certificate);
    const student = getStudent(studentId);
    const cert = certificates.issue({ studentId, studentName: student ? student.name : "Student", courseId, courseTitle: getCourseTitle(courseId) });
    rec.certificate = cert.code;
    return cert;
  }
  function issueCertificate(studentId, courseId) {
    const course = getCourse(courseId);
    const data = load();
    const rec = needRecord(data, studentId, courseId);
    const cert = issueInto(studentId, courseId, course, rec);
    save(data);
    return cert;
  }

  // Called by the interview service on the server after it has graded an interview. Not a public route.
  function recordInterviewResult(studentId, courseId, r) {
    const course = getCourse(courseId);
    const data = load();
    const rec = needRecord(data, studentId, courseId);
    interviewAccess(course, rec);
    const score = Math.max(0, Math.min(100, Math.round(Number(r.score) || 0)));
    const passed = !!r.passed && score >= course.settings.interviewPassMark;
    rec.interview = { status: passed ? "PASSED" : "FAILED", score, feedback: String(r.feedback || "").slice(0, 500),
      violations: Number(r.violations) || 0, at: iso(), attempts: ((rec.interview && rec.interview.attempts) || 0) + 1 };
    if (passed) issueInto(studentId, courseId, course, rec);
    save(data);
    return view(courseId, course, rec);
  }

  return { enroll, getProgress, completeLesson, getModuleQuiz, submitModuleQuiz, getFinalQuiz, submitFinalQuiz, assertInterviewAccess, recordInterviewResult, issueCertificate };
}

module.exports = { createService, HttpError };
