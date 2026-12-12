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
            if (path.startsWith("/api/")) json(x, 200, api(x, path.substring(5).split("/")));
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
