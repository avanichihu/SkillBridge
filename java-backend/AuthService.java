import java.security.*;
import java.util.*;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** Accounts, password hashing and login sessions. */
class AuthService {
    private static final String USERS = "users_java.json", SESSIONS = "sessions_java.json";
    private final SecureRandom random = new SecureRandom();

    Map<String, Object> users() throws Exception { return Store.readOr(USERS, new LinkedHashMap<>()); }
    void saveUsers(Map<String, Object> users) throws Exception { Store.save(USERS, users); }

    Map<String, Object> publicUser(Map<String, Object> u) {
        Map<String, Object> ob = Store.map(u.get("onboarding"));
        return Store.obj("name", u.get("name"), "email", u.get("email"), "onboarded", Boolean.TRUE.equals(ob.get("complete")));
    }

    Map<String, Object> register(String name, String email, String password) throws Exception {
        if (name.isBlank() || !email.matches("\\S+@\\S+\\.\\S+")) throw new ApiError(400, "Enter your name and a valid email.");
        if (password.length() < 6) throw new ApiError(400, "Password must be at least 6 characters.");
        Map<String, Object> users = users();
        if (users.containsKey(email)) throw new ApiError(409, "An account with this email already exists.");
        String salt = randomHex(16);
        users.put(email, Store.obj("name", name.trim(), "email", email, "salt", salt, "hash", hash(password, salt),
                "onboarding", Store.obj("complete", false)));
        saveUsers(users);
        return session(Store.map(users.get(email)));
    }

    Map<String, Object> login(String email, String password) throws Exception {
        Object found = users().get(email);
        if (found != null) {
            Map<String, Object> u = Store.map(found);
            byte[] a = hash(password, (String) u.get("salt")).getBytes(), b = ((String) u.get("hash")).getBytes();
            if (MessageDigest.isEqual(a, b)) return session(u);
        }
        throw new ApiError(401, "Wrong email or password.");
    }

    /** Returns the email of the signed-in user, or throws 401. */
    String requireUser(String token) throws Exception {
        Object email = Store.readOr(SESSIONS, new LinkedHashMap<>()).get(token);
        if (email == null) throw new ApiError(401, "Please log in.");
        return (String) email;
    }

    void logout(String token) throws Exception {
        Map<String, Object> s = Store.readOr(SESSIONS, new LinkedHashMap<>());
        s.remove(token);
        Store.save(SESSIONS, s);
    }

    private Map<String, Object> session(Map<String, Object> u) throws Exception {
        String token = randomHex(24);
        Map<String, Object> s = Store.readOr(SESSIONS, new LinkedHashMap<>());
        s.put(token, u.get("email"));
        Store.save(SESSIONS, s);
        return Store.obj("token", token, "user", publicUser(u));
    }
    private String randomHex(int n) {
        byte[] b = new byte[n];
        random.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }
    private String hash(String password, String salt) throws Exception {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt.getBytes(), 120_000, 256);
        return HexFormat.of().formatHex(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded());
    }
}
