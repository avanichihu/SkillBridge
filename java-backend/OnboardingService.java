import java.util.*;
import static java.util.Comparator.comparingInt;

/** Resume skill detection, pretest scoring and course recommendations. */
class OnboardingService {
    private final Map<String, Object> cfg;
    private final Map<String, List<Object>> pretests = new HashMap<>();

    OnboardingService() throws Exception { cfg = Store.read("onboarding.json"); }

    Map<String, Object> goals() { return Store.map(cfg.get("goals")); }
    Map<String, Object> categories() { return Store.map(cfg.get("categories")); }

    void detectSkills(Map<String, Object> ob, String text) {
        String t = " " + text.toLowerCase().replaceAll("[^a-z0-9+#.\\s]", " ").replaceAll("\\.(?=\\s|$)", " ").replaceAll("\\s+", " ") + " ";
        List<Object> found = new ArrayList<>();
        Map<String, Object> counts = new LinkedHashMap<>();
        for (Object o : Store.list(cfg.get("skills"))) {
            Map<String, Object> s = Store.map(o);
            if (Store.list(s.get("aliases")).stream().noneMatch(a -> t.contains(" " + a + " "))) continue;
            found.add(Store.obj("id", s.get("id"), "name", s.get("name"), "cat", s.get("cat")));
            counts.merge((String) s.get("cat"), 1.0, (x, y) -> (Double) x + (Double) y);
        }
        ob.put("skills", found);
        ob.put("catCounts", counts);
        ob.put("complete", false);
    }

    private Set<Object> have(Map<String, Object> ob) {
        Set<Object> ids = new HashSet<>();
        for (Object o : Store.list(ob.getOrDefault("skills", List.of()))) ids.add(Store.map(o).get("id"));
        return ids;
    }

    Map<String, Object> startPretest(String email, Map<String, Object> ob) {
        if (ob.get("goal") == null) throw new ApiError(400, "Choose your goal first.");
        Map<String, Object> counts = Store.map(ob.getOrDefault("catCounts", new LinkedHashMap<String, Object>()));
        List<String> detected = new ArrayList<>(counts.keySet());
        detected.sort((a, b) -> Double.compare((Double) counts.get(b), (Double) counts.get(a)));
        List<Object> goalCats = Store.list(Store.map(goals().get(ob.get("goal"))).get("cats"));
        Set<Object> cats = new LinkedHashSet<>();
        for (String c : detected) if (goalCats.contains(c)) cats.add(c);
        cats.addAll(detected);
        cats.addAll(goalCats);
        Set<Object> have = have(ob);
        List<Object> questions = new ArrayList<>(), safe = new ArrayList<>();
        cats.stream().limit(3).forEach(cat -> Store.list(cfg.get("questions")).stream()
                .filter(q -> cat.equals(Store.map(q).get("cat")))
                .sorted(comparingInt(q -> have.contains(Store.map(q).get("skill")) ? 0 : 1))
                .limit(5).forEach(questions::add));
        for (Object o : questions) {
            Map<String, Object> q = Store.map(o);
            safe.add(Store.obj("id", q.get("id"), "cat", q.get("cat"), "label", categories().get(q.get("cat")),
                    "q", q.get("q"), "options", q.get("options")));
        }
        String id = UUID.randomUUID().toString();
        pretests.put(email + id, questions);
        return Store.obj("sessionId", id, "questions", safe);
    }

    void scorePretest(String email, Map<String, Object> ob, String sessionId, Map<String, Object> answers) throws Exception {
        List<Object> questions = pretests.remove(email + sessionId);
        if (questions == null) throw new ApiError(400, "Pretest expired. Please start again.");
        Map<String, int[]> tally = new LinkedHashMap<>();
        for (Object o : questions) {
            Map<String, Object> q = Store.map(o);
            int[] t = tally.computeIfAbsent((String) q.get("cat"), k -> new int[2]);
            Object given = answers.get(String.valueOf(q.get("id")).replaceAll("\\.0$", ""));
            if (given != null && Double.parseDouble(given.toString()) == (Double) q.get("a")) t[0]++;
            t[1]++;
        }
        Map<String, Object> levels = new LinkedHashMap<>(), scores = new LinkedHashMap<>();
        tally.forEach((cat, t) -> {
            long pct = Math.round(t[0] * 100.0 / t[1]);
            scores.put(cat, pct);
            levels.put(cat, pct >= 80 ? "Advanced" : pct >= 50 ? "Intermediate" : "Beginner");
        });
        ob.put("levels", levels);
        ob.put("scores", scores);
        recommend(ob);
        ob.put("complete", true);
    }

    private void recommend(Map<String, Object> ob) throws Exception {
        Map<String, Object> goal = Store.map(goals().get(ob.get("goal"))), courses = Store.read("courses.json");
        List<String> ranks = List.of("Beginner", "Intermediate", "Advanced");
        List<Object> recs = new ArrayList<>();
        for (Object id : Store.list(goal.get("path"))) {
            if (!courses.containsKey(id)) continue;
            Map<String, Object> c = Store.map(courses.get(id));
            Object cat = Store.map(cfg.get("courseCategory")).get(id);
            Map<String, Object> levels = Store.map(ob.get("levels"));
            String user = (String) levels.getOrDefault(cat, "Beginner");
            int courseLevel = Math.max(0, ranks.indexOf(c.get("level"))), userLevel = ranks.indexOf(user);
            String status = "recommended", reason = "Fits your goal: " + goal.get("title") + ".";
            if (userLevel >= 2) { status = "skip"; reason = "Your " + categories().get(cat) + " pretest was Advanced. Skip, or just take the final interview."; }
            else if (userLevel >= 1 && courseLevel == 0) { status = "optional"; reason = "You scored Intermediate in " + categories().get(cat) + ". Take it as revision."; }
            else if (courseLevel > userLevel) { status = "later"; reason = "Build the basics first, then take this " + c.get("level") + " course."; }
            else if (levels.containsKey(cat)) reason = "Pretest level: " + user + ". Matches your goal: " + goal.get("title") + ".";
            recs.add(Store.obj("id", id, "title", c.get("title"), "category", c.get("category"), "level", c.get("level"),
                    "duration", c.get("duration"), "status", status, "reason", reason));
        }
        List<String> order = List.of("recommended", "later", "optional", "skip");
        recs.sort(comparingInt(r -> order.indexOf(Store.map(r).get("status"))));
        recs.stream().map(Store::map).filter(r -> "recommended".equals(r.get("status"))).findFirst().ifPresent(r -> r.put("startHere", true));
        Set<Object> have = have(ob);
        List<Object> gaps = new ArrayList<>();
        for (Object id : Store.list(goal.get("skills")))
            if (!have.contains(id))
                Store.list(cfg.get("skills")).stream().map(Store::map).filter(s -> id.equals(s.get("id"))).forEach(s -> gaps.add(s.get("name")));
        ob.put("recommendations", recs);
        ob.put("gaps", gaps);
    }

    Map<String, Object> report(Map<String, Object> ob) {
        Object goal = ob.get("goal") == null ? null : Store.map(goals().get(ob.get("goal"))).get("title");
        return Store.obj("levels", ob.getOrDefault("levels", Map.of()), "scores", ob.getOrDefault("scores", Map.of()),
                "categories", categories(), "goal", goal, "recommendations", ob.getOrDefault("recommendations", List.of()),
                "gaps", ob.getOrDefault("gaps", List.of()), "skills", ob.getOrDefault("skills", List.of()));
    }
}
