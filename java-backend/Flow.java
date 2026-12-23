import java.nio.file.*;
import java.time.Instant;
import java.util.*;

/** Course flow rules: modules (lessons + quiz), final quiz, AI interview, certificate. */
class Flow {
    private static final String PROGRESS = "progress_java.json";
    private static final List<String> LEVELS = List.of("EASY", "MEDIUM", "HARD");
    private final Certificates certificates;

    Flow(Certificates certificates) { this.certificates = certificates; }

    static int num(Object o, int fallback) { return o instanceof Number n ? n.intValue() : fallback; }
    static List<Object> list(Object o) { return o == null ? new ArrayList<>() : Store.list(o); }
    static Map<String, Object> map(Object o) { return Store.map(o); }
    static long pct(int a, int b) { return b == 0 ? 0 : Math.round(a * 100.0 / b); }

    static Map<String, Object> curriculum() throws Exception {
        Map<String, Object> all = Store.read("curriculum.json");
        try (var files = Files.list(Store.DATA.resolve("courses"))) {
            for (Path f : files.sorted().toList()) {
                String n = f.getFileName().toString();
                if (n.endsWith(".json")) all.put(n.substring(0, n.length() - 5), Store.read("courses/" + n));
            }
        }
        return all;
    }

    static Map<String, Object> course(String id) throws Exception {
        Object c = curriculum().get(id);
        if (c == null) throw new ApiError(404, "This course has no sequential curriculum yet.");
        return map(c);
    }

    private Map<String, Object> load() throws Exception { return Store.readOr(PROGRESS, new LinkedHashMap<>()); }

    private Map<String, Object> record(Map<String, Object> data, String student, String courseId) {
        Object s = data.get(student);
        Object r = s == null ? null : map(s).get(courseId);
        if (r == null) throw new ApiError(403, "Please enroll in this course first.");
        return map(r);
    }

    private static Map<String, Object> moduleRecord(Map<String, Object> rec, Object moduleId) {
        return map(map(rec.get("modules")).computeIfAbsent((String) moduleId,
                k -> Store.obj("attempts", new ArrayList<>(), "passed", false, "open", null)));
    }

    // ---------- status ----------
    private static class State {
        List<String> modules = new ArrayList<>();
        List<Integer> lessonsDone = new ArrayList<>();
        List<Boolean> quizPassed = new ArrayList<>();
        boolean allDone = true, finalPassed, interviewPassed;
    }

    private State compute(Map<String, Object> course, Map<String, Object> rec) {
        State st = new State();
        boolean prevDone = true;
        for (Object o : list(course.get("modules"))) {
            Map<String, Object> m = map(o);
            int done = 0;
            for (Object l : list(m.get("lessons"))) if (list(rec.get("lessonsDone")).contains(map(l).get("id"))) done++;
            Object mr = map(rec.get("modules")).get(m.get("id"));
            boolean passed = mr != null && Boolean.TRUE.equals(map(mr).get("passed"));
            boolean complete = done == list(m.get("lessons")).size() && passed;
            st.modules.add(complete ? "COMPLETED" : prevDone ? "UNLOCKED" : "LOCKED");
            st.lessonsDone.add(done);
            st.quizPassed.add(passed);
            st.allDone &= complete;
            prevDone = complete;
        }
        st.finalPassed = Boolean.TRUE.equals(map(rec.get("final")).get("passed"));
        st.interviewPassed = rec.get("interview") != null && "PASSED".equals(map(rec.get("interview")).get("status"));
        return st;
    }

    private Map<String, Object> attemptInfo(List<Object> attempts, boolean passed, Map<String, Object> s) {
        int used = attempts.size(), left = Math.max(0, num(s.get("maxAttempts"), 5) - used);
        String next = null;
        if (used > 0 && !passed && left > 0) {
            Instant t = Instant.parse((String) map(attempts.get(used - 1)).get("at")).plusSeconds(60L * num(s.get("waitMinutes"), 0));
            if (t.isAfter(Instant.now())) next = t.toString();
        }
        return Store.obj("attemptsUsed", used, "attemptsLeft", left, "nextRetryAt", next);
    }

    private void guardAttempts(List<Object> attempts, Map<String, Object> s) {
        int max = num(s.get("maxAttempts"), 5);
        if (attempts.size() >= max)
            throw new ApiError(403, "You have used all " + max + " attempts for this quiz. Please ask your instructor to reset it.");
        Object next = attemptInfo(attempts, false, s).get("nextRetryAt");
        if (next != null) {
            long secs = Instant.parse((String) next).getEpochSecond() - Instant.now().getEpochSecond();
            throw new ApiError(429, "Please wait " + Math.max(1, (secs + 59) / 60) + " more minute(s) before trying again.");
        }
    }

    private Map<String, Object> view(String courseId, Map<String, Object> course, Map<String, Object> rec) {
        State st = compute(course, rec);
        Map<String, Object> s = map(course.get("settings"));
        List<Object> mods = list(course.get("modules")), out = new ArrayList<>();
        int totalLessons = 0, doneLessons = 0, passedQuizzes = 0, current = -1;
        for (int i = 0; i < mods.size(); i++) {
            Map<String, Object> m = map(mods.get(i));
            boolean open = !st.modules.get(i).equals("LOCKED"); // lesson text is only sent for unlocked modules
            if (current < 0 && !st.modules.get(i).equals("COMPLETED")) current = i;
            List<Object> lessons = new ArrayList<>();
            for (Object o : list(m.get("lessons"))) {
                Map<String, Object> l = map(o);
                lessons.add(open ? Store.obj("id", l.get("id"), "title", l.get("title"), "content", l.get("content"),
                        "video", l.get("video"), "done", list(rec.get("lessonsDone")).contains(l.get("id")))
                        : Store.obj("id", l.get("id"), "title", l.get("title"), "done", false));
            }
            Object mr = map(rec.get("modules")).get(m.get("id"));
            Map<String, Object> quiz = Store.obj("id", m.get("id") + "-quiz");
            quiz.putAll(attemptInfo(mr == null ? new ArrayList<>() : list(map(mr).get("attempts")), st.quizPassed.get(i), s));
            out.add(Store.obj("id", m.get("id"), "order", i + 1, "title", m.get("title"), "status", st.modules.get(i),
                    "lessonsDone", st.lessonsDone.get(i), "lessonsTotal", lessons.size(), "quizPassed", st.quizPassed.get(i),
                    "quiz", quiz, "lessons", lessons));
            totalLessons += lessons.size();
            doneLessons += st.lessonsDone.get(i);
            if (st.quizPassed.get(i)) passedQuizzes++;
        }
        String stage = !st.allDone ? "IN_MODULES" : !st.finalPassed ? "FINAL_QUIZ" : !st.interviewPassed ? "INTERVIEW" : "COMPLETED";
        String next;
        if (!st.allDone) {
            Map<String, Object> m = map(mods.get(current));
            next = st.lessonsDone.get(current) < list(m.get("lessons")).size()
                    ? "Finish the lessons in " + m.get("title") + "." : "Pass the quiz for " + m.get("title") + ".";
        } else if (!st.finalPassed) next = "Take the final quiz.";
        else if (!st.interviewPassed) next = "Complete the AI proctored interview.";
        else next = rec.get("certificate") != null ? "Course complete. Your certificate is ready." : "Course complete. Get your certificate.";

        List<Object> attempts = list(map(rec.get("final")).get("attempts"));
        int best = 0;
        for (Object a : attempts) best = Math.max(best, num(map(a).get("score"), 0));
        Map<String, Object> fin = Store.obj("status", st.finalPassed ? "COMPLETED" : st.allDone ? "UNLOCKED" : "LOCKED",
                "passed", st.finalPassed, "bestScore", best);
        fin.putAll(attemptInfo(attempts, st.finalPassed, s));
        Map<String, Object> iv = rec.get("interview") == null ? Map.of() : map(rec.get("interview"));
        return Store.obj("courseId", courseId, "enrolled", true, "stage", stage,
                "currentModuleOrder", current < 0 ? mods.size() : current + 1,
                "percent", pct(doneLessons + passedQuizzes + (st.finalPassed ? 1 : 0) + (st.interviewPassed ? 1 : 0), totalLessons + mods.size() + 2),
                "nextStep", next, "modules", out, "finalQuiz", fin,
                "interview", Store.obj("status", st.interviewPassed ? "COMPLETED" : st.finalPassed ? "UNLOCKED" : "LOCKED",
                        "result", iv.get("status"), "score", iv.get("score"), "feedback", iv.get("feedback")),
                "certificate", Store.obj("status", rec.get("certificate") != null ? "ISSUED" : st.interviewPassed ? "READY" : "LOCKED",
                        "code", rec.get("certificate")));
    }

    // ---------- enroll, progress, lessons ----------
    Object enroll(String student, String courseId) throws Exception {
        Map<String, Object> course = course(courseId), data = load();
        Map<String, Object> mine = map(data.computeIfAbsent(student, k -> new LinkedHashMap<String, Object>()));
        mine.computeIfAbsent(courseId, k -> Store.obj("enrolledAt", Instant.now().toString(), "lessonsDone", new ArrayList<>(),
                "modules", new LinkedHashMap<>(), "final", Store.obj("attempts", new ArrayList<>(), "passed", false, "open", null),
                "interview", null, "certificate", null));
        Store.save(PROGRESS, data);
        return view(courseId, course, map(mine.get(courseId)));
    }

    Object progress(String student, String courseId) throws Exception {
        Map<String, Object> course = course(courseId), data = load();
        if (!data.containsKey(student) || !map(data.get(student)).containsKey(courseId))
            return Store.obj("courseId", courseId, "enrolled", false, "nextStep", "Enroll to start Module 1.");
        return view(courseId, course, record(data, student, courseId));
    }

    /** Finds which course and module holds a lesson id or a module id. */
    private Object[] find(String id, boolean lesson) throws Exception {
        for (var e : curriculum().entrySet()) {
            List<Object> mods = list(map(e.getValue()).get("modules"));
            for (int i = 0; i < mods.size(); i++) {
                Map<String, Object> m = map(mods.get(i));
                boolean hit = lesson ? list(m.get("lessons")).stream().anyMatch(l -> id.equals(map(l).get("id"))) : id.equals(m.get("id"));
                if (hit) return new Object[] { e.getKey(), map(e.getValue()), m, i };
            }
        }
        throw new ApiError(404, lesson ? "Lesson not found." : "Module not found.");
    }

    private void moduleAccess(Map<String, Object> course, State st, int i) {
        if (!st.modules.get(i).equals("LOCKED")) return;
        throw new ApiError(403, map(list(course.get("modules")).get(i)).get("title") + " is locked. Finish the lessons and pass the quiz of "
                + map(list(course.get("modules")).get(i - 1)).get("title") + " first.");
    }

    Object completeLesson(String student, String lessonId) throws Exception {
        Object[] f = find(lessonId, true);
        Map<String, Object> course = map(f[1]), data = load(), rec = record(data, student, (String) f[0]);
        moduleAccess(course, compute(course, rec), (int) f[3]);
        if (!list(rec.get("lessonsDone")).contains(lessonId)) list(rec.get("lessonsDone")).add(lessonId);
        Store.save(PROGRESS, data);
        return view((String) f[0], course, rec);
    }

    // ---------- quizzes ----------
    /** items maps question id to question. Shuffles options and remembers the shuffle on the server. */
    private Map<String, Object> present(Map<String, Map<String, Object>> items, List<Object> shown) {
        List<Object> saved = new ArrayList<>();
        items.forEach((id, q) -> {
            List<Object> options = list(q.get("options")), mixed = new ArrayList<>();
            List<Integer> perm = new ArrayList<>();
            for (int i = 0; i < options.size(); i++) perm.add(i);
            Collections.shuffle(perm);
            for (int p : perm) mixed.add(options.get(p));
            saved.add(Store.obj("id", id, "perm", perm));
            shown.add(Store.obj("id", id, "text", q.get("question"), "options", mixed));
        });
        return Store.obj("id", UUID.randomUUID().toString(), "questions", saved);
    }

    private static void checkOpen(Object open, Map<String, Object> body) {
        if (open == null || !map(open).get("id").equals(body.get("attemptId")))
            throw new ApiError(400, "This quiz attempt is not valid or was already submitted. Please start the quiz again.");
    }

    /** Grades an attempt and builds the review. The review is only built after submitting. */
    private Map<String, Object> grade(Map<String, Object> course, Map<String, Object> open, Map<String, Object> body,
                                      Map<String, Map<String, Object>> bank) {
        Map<Object, Object> titles = new HashMap<>();
        for (Object m : list(course.get("modules")))
            for (Object l : list(map(m).get("lessons"))) titles.put(map(l).get("id"), map(l).get("title"));
        List<Object> review = new ArrayList<>();
        Map<Object, Integer> missed = new LinkedHashMap<>();
        Map<String, int[]> levels = new LinkedHashMap<>();
        LEVELS.forEach(l -> levels.put(l, new int[2]));
        int correct = 0;
        for (Object o : list(open.get("questions"))) {
            String id = (String) map(o).get("id");
            List<Object> perm = list(map(o).get("perm"));
            Map<String, Object> q = bank.get(id);
            int choice = -1, right = num(q.get("correct"), 0), correctChoice = -1;
            for (Object a : list(body.get("answers")))
                if (a != null && id.equals(map(a).get("questionId")) && map(a).get("choice") instanceof Number n
                        && n.doubleValue() == n.intValue()) choice = n.intValue();
            if (choice < 0 || choice >= perm.size()) choice = -1;
            List<Object> options = list(q.get("options")), mixed = new ArrayList<>();
            for (int i = 0; i < perm.size(); i++) {
                mixed.add(options.get(num(perm.get(i), 0)));
                if (num(perm.get(i), 0) == right) correctChoice = i;
            }
            boolean ok = choice >= 0 && choice == correctChoice;
            Object lesson = titles.get(q.get("lesson"));
            Map<String, Object> item = Store.obj("id", id, "question", q.get("question"), "difficulty", q.get("difficulty"),
                    "correct", ok, "options", mixed, "choice", choice, "correctChoice", correctChoice,
                    "yourAnswer", choice < 0 ? null : mixed.get(choice), "correctAnswer", options.get(right),
                    "explanation", q.getOrDefault("explanation", ""), "lesson", lesson);
            if (!ok) item.put("whyWrong", choice < 0 ? "You did not answer this question."
                    : q.getOrDefault("trap", "This option does not match what the lesson teaches."));
            review.add(item);
            if (ok) correct++;
            else if (lesson != null) missed.merge(lesson, 1, Integer::sum);
            int[] level = levels.get(q.get("difficulty"));
            if (level != null) { level[1]++; if (ok) level[0]++; }
        }
        List<Object> revision = new ArrayList<>();
        missed.entrySet().stream().sorted((a, b) -> b.getValue() - a.getValue())
                .forEach(e -> revision.add(Store.obj("lesson", e.getKey(), "missed", e.getValue())));
        Map<String, Object> byLevel = new LinkedHashMap<>();
        levels.forEach((l, t) -> byLevel.put(l, Store.obj("correct", t[0], "total", t[1], "percent", pct(t[0], t[1]))));
        return Store.obj("score", pct(correct, review.size()), "correct", correct, "total", review.size(),
                "levels", byLevel, "review", review, "revision", revision);
    }

    private static Map<String, Map<String, Object>> moduleBank(Map<String, Object> m) {
        Map<String, Map<String, Object>> bank = new LinkedHashMap<>();
        List<Object> quiz = list(m.get("quiz"));
        for (int i = 0; i < quiz.size(); i++) bank.put(m.get("id") + "-q" + i, map(quiz.get(i)));
        return bank;
    }

    private Map<String, Object> quizAccess(Map<String, Object> course, Map<String, Object> rec, Map<String, Object> m, int i) {
        State st = compute(course, rec);
        moduleAccess(course, st, i);
        int lessons = list(m.get("lessons")).size();
        if (st.lessonsDone.get(i) < lessons)
            throw new ApiError(403, "Finish all " + lessons + " lessons of " + m.get("title") + " before taking its quiz.");
        if (st.quizPassed.get(i)) throw new ApiError(409, "You already passed this quiz.");
        Map<String, Object> mr = moduleRecord(rec, m.get("id"));
        guardAttempts(list(mr.get("attempts")), map(course.get("settings")));
        return mr;
    }

    Object moduleQuiz(String student, String moduleId) throws Exception {
        Object[] f = find(moduleId, false);
        Map<String, Object> course = map(f[1]), m = map(f[2]), data = load(), rec = record(data, student, (String) f[0]);
        Map<String, Object> mr = quizAccess(course, rec, m, (int) f[3]), s = map(course.get("settings"));
        Map<String, Map<String, Object>> items = moduleBank(m);
        int size = num(s.get("moduleQuizSize"), 0);
        if (size > 0 && size < items.size()) {
            List<String> ids = new ArrayList<>(items.keySet());
            Collections.shuffle(ids);
            Map<String, Map<String, Object>> picked = new LinkedHashMap<>();
            for (String id : ids.subList(0, size)) picked.put(id, items.get(id));
            items = picked;
        }
        List<Object> shown = new ArrayList<>();
        Map<String, Object> open = present(items, shown);
        mr.put("open", open);
        Store.save(PROGRESS, data);
        return Store.obj("quizId", moduleId + "-quiz", "attemptId", open.get("id"), "title", m.get("title") + " Quiz",
                "passMark", s.get("moduleQuizPassMark"), "maxAttempts", s.get("maxAttempts"),
                "attemptsUsed", list(mr.get("attempts")).size(), "questions", shown);
    }

    Object submitModuleQuiz(String student, String quizId, Map<String, Object> body) throws Exception {
        if (!quizId.endsWith("-quiz")) throw new ApiError(404, "Quiz not found.");
        Object[] f = find(quizId.substring(0, quizId.length() - 5), false);
        Map<String, Object> course = map(f[1]), m = map(f[2]), data = load(), rec = record(data, student, (String) f[0]);
        Map<String, Object> mr = quizAccess(course, rec, m, (int) f[3]), s = map(course.get("settings"));
        checkOpen(mr.get("open"), body);
        Map<String, Object> g = grade(course, map(mr.get("open")), body, moduleBank(m));
        boolean passed = (long) g.get("score") >= num(s.get("moduleQuizPassMark"), 60);
        list(mr.get("attempts")).add(Store.obj("score", g.get("score"), "passed", passed, "at", Instant.now().toString()));
        mr.put("open", null);
        if (passed) { mr.put("passed", true); mr.put("review", g.get("review")); }
        Store.save(PROGRESS, data);
        g.remove("levels");
        return result(g, passed, s, list(mr.get("attempts")), "quizId", quizId, "passMark", s.get("moduleQuizPassMark"),
                "progress", view((String) f[0], course, rec));
    }

    private Map<String, Object> result(Map<String, Object> g, boolean passed, Map<String, Object> s, List<Object> attempts, Object... extra) {
        g.put("passed", passed);
        g.putAll(attemptInfo(attempts, passed, s));
        g.put("canRetry", !passed && attempts.size() < num(s.get("maxAttempts"), 5));
        g.putAll(Store.obj(extra));
        return g;
    }

    private Map<String, Object> finalAccess(Map<String, Object> course, Map<String, Object> rec) {
        State st = compute(course, rec);
        if (!st.allDone) throw new ApiError(403, "The final quiz is locked. Finish every module and pass every module quiz first.");
        if (st.finalPassed) throw new ApiError(409, "You already passed the final quiz.");
        Map<String, Object> fin = map(rec.get("final"));
        guardAttempts(list(fin.get("attempts")), map(course.get("settings")));
        return fin;
    }

    Object finalQuiz(String student, String courseId) throws Exception {
        Map<String, Object> course = course(courseId), data = load(), rec = record(data, student, courseId);
        Map<String, Object> fin = finalAccess(course, rec), s = map(course.get("settings"));
        int per = num(s.get("finalPerLevel"), 5);
        List<Object> picked = new ArrayList<>();
        for (String level : LEVELS) {
            List<Object> pool = new ArrayList<>(list(course.get("finalBank")).stream().filter(q -> level.equals(map(q).get("difficulty"))).toList());
            if (pool.size() < per) throw new ApiError(500, "The question bank needs at least " + per + " " + level + " questions.");
            Collections.shuffle(pool);
            picked.addAll(pool.subList(0, per));
        }
        Collections.shuffle(picked);
        Map<String, Map<String, Object>> items = new LinkedHashMap<>();
        for (Object q : picked) items.put((String) map(q).get("id"), map(q));
        List<Object> shown = new ArrayList<>();
        Map<String, Object> open = present(items, shown);
        fin.put("open", open);
        Store.save(PROGRESS, data);
        return Store.obj("attemptId", open.get("id"), "title", "Final Quiz", "passMark", s.get("finalPassMark"),
                "hardMinPercent", s.get("hardMinPercent"), "maxAttempts", s.get("maxAttempts"),
                "attemptsUsed", list(fin.get("attempts")).size(), "questions", shown);
    }

    Object submitFinalQuiz(String student, String courseId, Map<String, Object> body) throws Exception {
        Map<String, Object> course = course(courseId), data = load(), rec = record(data, student, courseId);
        Map<String, Object> fin = finalAccess(course, rec), s = map(course.get("settings"));
        checkOpen(fin.get("open"), body);
        Map<String, Map<String, Object>> bank = new LinkedHashMap<>();
        for (Object q : list(course.get("finalBank"))) bank.put((String) map(q).get("id"), map(q));
        Map<String, Object> g = grade(course, map(fin.get("open")), body, bank);
        long score = (long) g.get("score"), hard = (long) map(map(g.get("levels")).get("HARD")).get("percent");
        boolean overall = score >= num(s.get("finalPassMark"), 60);
        boolean passed = overall && hard >= num(s.get("hardMinPercent"), 0);
        list(fin.get("attempts")).add(Store.obj("score", score, "levels", g.get("levels"), "passed", passed, "at", Instant.now().toString()));
        fin.put("open", null);
        if (passed) { fin.put("passed", true); fin.put("review", g.get("review")); }
        Store.save(PROGRESS, data);
        String reason = passed ? "" : !overall ? "You need " + num(s.get("finalPassMark"), 60) + "% overall to pass."
                : "You need at least " + num(s.get("hardMinPercent"), 0) + "% in the hard level.";
        return result(g, passed, s, list(fin.get("attempts")), "reason", reason, "passMark", s.get("finalPassMark"),
                "hardMinPercent", s.get("hardMinPercent"), "progress", view(courseId, course, rec));
    }

    /** Saved questions and answers of every completed course. */
    List<Object> answers(String student) throws Exception {
        Map<String, Object> data = load(), all = curriculum(), titles = Store.read("courses.json");
        List<Object> out = new ArrayList<>();
        if (data.get(student) == null) return out;
        for (var e : map(data.get(student)).entrySet()) {
            Map<String, Object> rec = map(e.getValue());
            if (!all.containsKey(e.getKey())) continue;
            Map<String, Object> course = map(all.get(e.getKey()));
            State st = compute(course, rec);
            if (!(st.allDone && st.finalPassed && st.interviewPassed)) continue;
            List<Object> sections = new ArrayList<>();
            for (Object o : list(course.get("modules"))) {
                Map<String, Object> m = map(o), mr = map(map(rec.get("modules")).get(m.get("id")));
                sections.add(Store.obj("title", m.get("title") + " Quiz", "questions", list(mr.get("review"))));
            }
            sections.add(Store.obj("title", "Final Quiz", "questions", list(map(rec.get("final")).get("review"))));
            sections.add(Store.obj("title", "AI Interview", "questions", list(map(rec.get("interview")).get("qa"))));
            out.add(Store.obj("title", map(titles.get(e.getKey())).get("title"), "sections", sections));
        }
        return out;
    }

    /** Real progress of every registered student, for the instructor. */
    Object overview(Map<String, Object> users) throws Exception {
        Map<String, Object> data = load(), all = curriculum(), titles = Store.read("courses.json");
        List<Object> courses = new ArrayList<>(), rows = new ArrayList<>();
        Set<String> enrolled = new HashSet<>();
        int completed = 0;
        long total = 0;
        for (var c : titles.entrySet()) {
            Object title = map(c.getValue()).get("title");
            int count = 0;
            long sum = 0;
            for (var u : users.entrySet()) {
                Object mine = data.get(u.getKey());
                if (mine == null || !map(mine).containsKey(c.getKey()) || !all.containsKey(c.getKey())) continue;
                Map<String, Object> v = view(c.getKey(), map(all.get(c.getKey())), map(map(mine).get(c.getKey())));
                long percent = (long) v.get("percent");
                rows.add(Store.obj("student", map(u.getValue()).get("name"), "course", title, "progress", percent));
                enrolled.add(u.getKey());
                count++;
                sum += percent;
                if (percent >= 100) completed++;
            }
            total += sum;
            courses.add(Store.obj("title", title, "students", count, "progress", count == 0 ? 0 : sum / count));
        }
        return Store.obj("totalCourses", titles.size(), "students", enrolled.size(), "completed", completed,
                "average", rows.isEmpty() ? 0 : total / rows.size(), "courses", courses, "rows", rows);
    }

    // ---------- interview ----------
    private void interviewAccess(Map<String, Object> course, Map<String, Object> rec) {
        State st = compute(course, rec);
        if (!st.finalPassed) throw new ApiError(403, "The interview is locked. Pass the final quiz first.");
        if (st.interviewPassed) throw new ApiError(409, "You already passed the interview.");
    }

    void assertInterviewAccess(String student, String courseId) throws Exception {
        interviewAccess(course(courseId), record(load(), student, courseId));
    }

    /** Called by the interview after grading. Issues the certificate on a pass. */
    void recordInterview(String student, String name, String courseId, long score, boolean passed, String feedback, int violations, List<Object> qa) throws Exception {
        Map<String, Object> course = course(courseId), data = load(), rec = record(data, student, courseId);
        interviewAccess(course, rec);
        passed &= score >= num(map(course.get("settings")).get("interviewPassMark"), 60);
        rec.put("interview", Store.obj("status", passed ? "PASSED" : "FAILED", "score", score, "feedback", feedback,
                "violations", violations, "at", Instant.now().toString(), "qa", qa));
        if (passed && rec.get("certificate") == null) {
            Object title = map(Store.read("courses.json").get(courseId)).get("title");
            rec.put("certificate", certificates.issue(student, name, courseId, (String) title));
        }
        Store.save(PROGRESS, data);
    }
}
