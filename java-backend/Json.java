import java.nio.file.*;
import java.util.*;

/** Tiny JSON reader and writer, so no libraries are needed. */
class Json {
    private final String s; private int i;
    private Json(String s) { this.s = s; }
    static Object parse(String s) { return new Json(s).value(); }
    private char peek() { while (Character.isWhitespace(s.charAt(i))) i++; return s.charAt(i); }
    private Object value() {
        char c = peek();
        if (c == '{') {
            Map<String, Object> m = new LinkedHashMap<>(); i++;
            while (peek() != '}') { String k = (String) value(); peek(); i++; m.put(k, value()); if (peek() == ',') i++; }
            i++; return m;
        }
        if (c == '[') {
            List<Object> l = new ArrayList<>(); i++;
            while (peek() != ']') { l.add(value()); if (peek() == ',') i++; }
            i++; return l;
        }
        if (c == '"') {
            StringBuilder b = new StringBuilder(); i++;
            while (s.charAt(i) != '"') {
                char d = s.charAt(i++);
                if (d == '\\') {
                    char e = s.charAt(i++);
                    if (e == 'u') { d = (char) Integer.parseInt(s.substring(i, i + 4), 16); i += 4; }
                    else d = e == 'n' ? '\n' : e == 't' ? '\t' : e == 'r' ? '\r' : e == 'b' ? '\b' : e == 'f' ? '\f' : e;
                }
                b.append(d);
            }
            i++; return b.toString();
        }
        int start = i;
        while (i < s.length() && ",]} \n\r\t".indexOf(s.charAt(i)) < 0) i++;
        String t = s.substring(start, i);
        if (t.equals("null")) return null;
        if (t.equals("true") || t.equals("false")) return Boolean.valueOf(t);
        return Double.valueOf(t);
    }
    static String write(Object o) {
        if (o == null) return "null";
        if (o instanceof String str) {
            StringBuilder b = new StringBuilder("\"");
            for (char c : str.toCharArray())
                if (c == '"' || c == '\\') b.append('\\').append(c);
                else if (c < 32) b.append(String.format("\\u%04x", (int) c));
                else b.append(c);
            return b.append('"').toString();
        }
        if (o instanceof Double d && d == Math.floor(d)) return String.valueOf(d.longValue());
        if (o instanceof Map<?, ?> m) {
            StringJoiner j = new StringJoiner(",", "{", "}");
            m.forEach((k, v) -> j.add(write(k) + ":" + write(v)));
            return j.toString();
        }
        if (o instanceof Collection<?> l) {
            StringJoiner j = new StringJoiner(",", "[", "]");
            l.forEach(v -> j.add(write(v)));
            return j.toString();
        }
        return o.toString();
    }
}
