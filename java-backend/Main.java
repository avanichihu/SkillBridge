import com.sun.net.httpserver.*;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/** Starts the SkillBridge server: serves the frontend and the /api routes. */
public class Main {
    private static final Path FRONTEND = Path.of("frontend").toAbsolutePath();
    private static AuthService auth;
    private static OnboardingService onboarding;
    private static final Certificates certificates = new Certificates();
    private static final Flow flow = new Flow(certificates);
    private static final Interview interview = new Interview(flow);

    public static void main(String[] args) throws Exception {
        auth = new AuthService();
        onboarding = new OnboardingService();
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "3000"));
        HttpServer server = HttpServer.create(new InetSocketAddress("localhost", port), 0);
        server.createContext("/", Main::handle);
        server.start();
        System.out.println("SkillBridge (Java) running at http://localhost:" + port);
    }

    private static void handle(HttpExchange x) throws IOException {
        String path = x.getRequestURI().getPath();
        try {
            if (path.startsWith("/api/")) {
                Object result = api(x, path.substring(5).split("/"));
                if (result instanceof byte[] png) send(x, 200, "image/png", png);
                else json(x, 200, result);
            } else if (path.startsWith("/verify/")) {
                x.getResponseHeaders().set("Location", "/verify.html?code=" + path.substring(8).replaceAll("[^A-Za-z0-9-]", ""));
                x.sendResponseHeaders(302, -1);
                x.close();
            }
            else file(x, path.equals("/") ? "index.html" : path.substring(1));
        } catch (ApiError e) {
            json(x, e.status, Store.obj("error", e.getMessage()));
        } catch (Exception e) {
            e.printStackTrace();
            json(x, 500, Store.obj("error", "Server error"));
        }
    }

    private static Object api(HttpExchange x, String[] p) throws Exception {
        String resource = p[0], action = p.length > 1 ? p[1] : "", method = x.getRequestMethod();
        String header = Objects.toString(x.getRequestHeaders().getFirst("Authorization"), "");
        String token = header.replaceFirst("^Bearer ", "");
        String raw = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        Map<String, Object> body = raw.isBlank() ? new LinkedHashMap<>() : Store.map(Json.parse(raw));

        if (resource.equals("health")) return Store.obj("status", "ok");
        String extra = p.length > 2 ? p[2] : "", last = p.length > 3 ? p[3] : "";
        boolean get = method.equals("GET"), post = method.equals("POST");

        // Public certificate routes (no sign-in needed)
        if (get && resource.equals("certificates") && extra.equals("barcode"))
            return Certificates.barcode("http://" + x.getRequestHeaders().getFirst("Host") + "/verify/" + certificates.get(action).get("code"));
        if (get && resource.equals("verify")) {
            Map<String, Object> c = certificates.get(action);
            return Store.obj("valid", true, "code", c.get("code"), "studentName", c.get("studentName"),
                    "courseTitle", c.get("courseTitle"), "issuedOn", c.get("issuedOn"));
        }
        if (get && resource.equals("curriculum")) return outline(action);

        // Instructor dashboard: only emails listed in instructors.txt
        if (get && resource.equals("instructor")) {
            String email = auth.requireUser(token);
            var list = Store.DATA.resolve("instructors.txt");
            if (!java.nio.file.Files.exists(list) || java.nio.file.Files.readAllLines(list).stream().noneMatch(l -> l.trim().equalsIgnoreCase(email)))
                throw new ApiError(403, "Only the instructor can see this page.");
            return flow.overview(auth.users());
        }

        // Course flow, interview and my certificates (sign-in needed)
        boolean courseStep = resource.equals("courses") && (extra.equals("enroll") || extra.equals("progress") || extra.equals("final-quiz"));
        if (courseStep || resource.equals("modules") || resource.equals("quizzes") || resource.equals("interview")
                || (resource.equals("lessons") && extra.equals("complete")) || (resource.equals("me") && action.equals("certificates"))
                || (resource.equals("me") && action.equals("answers"))) {
            String email = auth.requireUser(token);
            String name = (String) Store.map(auth.users().get(email)).get("name");
            synchronized (flow) {
                if (resource.equals("me") && action.equals("answers")) return flow.answers(email);
                if (resource.equals("me")) return certificates.listFor(email, "http://" + x.getRequestHeaders().getFirst("Host"));
                if (courseStep && post && extra.equals("enroll")) return flow.enroll(email, action);
                if (courseStep && get && extra.equals("progress")) return flow.progress(email, action);
                if (courseStep && get && extra.equals("final-quiz") && last.isEmpty()) return flow.finalQuiz(email, action);
                if (courseStep && post && last.equals("submit")) return flow.submitFinalQuiz(email, action, body);
                if (resource.equals("lessons") && post) return flow.completeLesson(email, action);
                if (resource.equals("modules") && get && extra.equals("quiz")) return flow.moduleQuiz(email, action);
                if (resource.equals("quizzes") && post && extra.equals("submit")) return flow.submitModuleQuiz(email, action, body);
                if (resource.equals("interview") && get && action.equals("questions")) return interview.questions(email, extra);
                if (resource.equals("interview") && post && action.equals("submit")) return interview.submit(email, name, body);
                if (resource.equals("interview") && get && action.equals("status")) return interview.status(email, extra);
            }
            throw new ApiError(404, "Not found");
        }
        if (resource.equals("courses") || resource.equals("lessons")) {
            Map<String, Object> all = Store.read(resource + ".json");
            if (action.isEmpty()) return all;
            if (all.containsKey(action)) return all.get(action);
        }
        if (resource.equals("quiz")) return Store.read("quiz.json");
        if (resource.equals("auth") && method.equals("POST")) {
            String email = text(body, "email").trim().toLowerCase();
            if (action.equals("register")) return auth.register(text(body, "name"), email, text(body, "password"));
            if (action.equals("login")) return auth.login(email, text(body, "password"));
            if (action.equals("logout")) { auth.logout(token); return Store.obj("ok", true); }
        }
        if (resource.equals("me") || resource.equals("onboarding")) {
            String email = auth.requireUser(token);
            Map<String, Object> users = auth.users(), user = Store.map(users.get(email));
            Map<String, Object> ob = Store.map(user.get("onboarding"));
            if (resource.equals("me")) {
                Map<String, Object> me = auth.publicUser(user);
                me.put("onboarding", ob);
                return me;
            }
            Object result = onboardingRoute(method + " " + action, email, ob, body);
            auth.saveUsers(users);
            return result;
        }
        throw new ApiError(404, "Not found");
    }

    /** Public course outline: titles and counts only, no lesson text or answers. */
    private static Object outline(String id) throws Exception {
        Map<String, Object> c = Flow.course(id), settings = Store.map(c.get("settings"));
        List<Object> modules = new ArrayList<>();
        for (Object o : Store.list(c.get("modules"))) {
            Map<String, Object> m = Store.map(o);
            List<Object> lessons = new ArrayList<>();
            for (Object l : Store.list(m.get("lessons")))
                lessons.add(Store.obj("id", Store.map(l).get("id"), "title", Store.map(l).get("title")));
            int size = Flow.num(settings.get("moduleQuizSize"), Store.list(m.get("quiz")).size());
            modules.add(Store.obj("id", m.get("id"), "order", modules.size() + 1, "title", m.get("title"), "lessons", lessons,
                    "quiz", Store.obj("questions", Math.min(size, Store.list(m.get("quiz")).size()))));
        }
        return Store.obj("courseId", id, "settings", settings, "modules", modules,
                "finalQuiz", Store.obj("perLevel", settings.get("finalPerLevel"), "levels", List.of("EASY", "MEDIUM", "HARD")));
    }

    private static Object onboardingRoute(String route, String email, Map<String, Object> ob, Map<String, Object> body) throws Exception {
        switch (route) {
            case "GET goals": {
                List<Object> list = new ArrayList<>();
                onboarding.goals().forEach((id, g) -> list.add(Store.obj("id", id, "title", Store.map(g).get("title"))));
                return list;
            }
            case "POST resume": {
                String resume = text(body, "text");
                if (resume.trim().length() < 20) throw new ApiError(400, "The resume looks empty. Try another file or paste the text.");
                onboarding.detectSkills(ob, resume.substring(0, Math.min(resume.length(), 60000)));
                return Store.obj("skills", ob.get("skills"), "categories", onboarding.categories());
            }
            case "POST goal":
                if (!onboarding.goals().containsKey(text(body, "goal"))) throw new ApiError(400, "Choose a goal.");
                ob.put("goal", text(body, "goal"));
                return Store.obj("ok", true);
            case "GET pretest": return onboarding.startPretest(email, ob);
            case "POST pretest":
                onboarding.scorePretest(email, ob, text(body, "sessionId"), Store.map(body.get("answers")));
                return onboarding.report(ob);
            case "GET recommendations": return onboarding.report(ob);
            case "POST restart":
                ob.clear();
                ob.put("complete", false);
                return Store.obj("ok", true);
            default: throw new ApiError(404, "Not found");
        }
    }

    private static String text(Map<String, Object> body, String key) { return Objects.toString(body.get(key), ""); }

    private static void json(HttpExchange x, int status, Object data) throws IOException {
        send(x, status, "application/json", Json.write(data).getBytes(StandardCharsets.UTF_8));
    }
    private static void file(HttpExchange x, String name) throws IOException {
        Path f = FRONTEND.resolve(name).normalize();
        if (!f.startsWith(FRONTEND) || !Files.isRegularFile(f)) { send(x, 404, "text/plain", "404 Not Found".getBytes()); return; }
        String ext = name.substring(name.lastIndexOf('.') + 1);
        String type = Map.of("html", "text/html", "css", "text/css", "js", "text/javascript", "png", "image/png",
                "jpg", "image/jpeg", "svg", "image/svg+xml").getOrDefault(ext, "application/octet-stream");
        send(x, 200, type, Files.readAllBytes(f));
    }
    private static void send(HttpExchange x, int status, String type, byte[] data) throws IOException {
        x.getResponseHeaders().set("Content-Type", type);
        x.sendResponseHeaders(status, data.length);
        x.getResponseBody().write(data);
        x.close();
    }
}
