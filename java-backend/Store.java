import java.io.IOException;
import java.nio.file.*;
import java.util.*;

/** Reads and writes the JSON files in java-backend/data. */
class Store {
    static final Path DATA = Path.of("java-backend", "data");

    @SuppressWarnings("unchecked")
    static Map<String, Object> map(Object o) { return (Map<String, Object>) o; }
    @SuppressWarnings("unchecked")
    static List<Object> list(Object o) { return (List<Object>) o; }
    static Map<String, Object> obj(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }
    static Map<String, Object> read(String file) throws IOException {
        return map(Json.parse(Files.readString(DATA.resolve(file))));
    }
    static Map<String, Object> readOr(String file, Map<String, Object> fallback) throws IOException {
        return Files.exists(DATA.resolve(file)) ? read(file) : fallback;
    }
    static void save(String file, Object data) throws IOException {
        Files.writeString(DATA.resolve(file), Json.write(data));
    }
}

/** An error that is sent back to the browser. */
class ApiError extends RuntimeException {
    final int status;
    ApiError(int status, String message) { super(message); this.status = status; }
}
