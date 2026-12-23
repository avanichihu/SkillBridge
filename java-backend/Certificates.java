import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import javax.imageio.ImageIO;

/** Certificate records and their Code 128 barcode. */
class Certificates {
    private static final String FILE = "certificates_java.json", ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final String[] PATTERNS = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 "
        + "122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 "
        + "212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 "
        + "133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 "
        + "111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 "
        + "121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 "
        + "411311 113141 114131 311141 411131 211412 211214 211232 2331112").split(" ");
    private final SecureRandom random = new SecureRandom();

    private Map<String, Object> load() throws Exception { return Store.readOr(FILE, new LinkedHashMap<>()); }

    String issue(String student, String name, String courseId, String title) throws Exception {
        Map<String, Object> all = load();
        for (Object o : all.values()) {
            Map<String, Object> c = Store.map(o);
            if (student.equals(c.get("studentId")) && courseId.equals(c.get("courseId"))) return (String) c.get("code");
        }
        String code;
        do {
            StringBuilder b = new StringBuilder("SB-");
            for (int i = 0; i < 10; i++) b.append(ALPHABET.charAt(random.nextInt(32)));
            code = b.toString();
        } while (all.containsKey(code));
        all.put(code, Store.obj("code", code, "studentId", student, "studentName", name, "courseId", courseId,
                "courseTitle", title, "issuedOn", Instant.now().toString()));
        Store.save(FILE, all);
        return code;
    }

    Map<String, Object> get(String code) throws Exception {
        Object c = load().get(code.trim().toUpperCase());
        if (c == null) throw new ApiError(404, "Certificate not found.");
        return Store.map(c);
    }

    List<Object> listFor(String student, String baseUrl) throws Exception {
        List<Object> out = new ArrayList<>();
        for (Object o : load().values()) {
            Map<String, Object> c = Store.map(o);
            if (!student.equals(c.get("studentId"))) continue;
            out.add(0, Store.obj("code", c.get("code"), "studentName", c.get("studentName"), "courseId", c.get("courseId"),
                    "courseTitle", c.get("courseTitle"), "issuedOn", c.get("issuedOn"),
                    "verifyUrl", baseUrl + "/verify/" + c.get("code"), "barcodeUrl", "/api/certificates/" + c.get("code") + "/barcode"));
        }
        return out;
    }

    static byte[] barcode(String text) throws Exception {
        List<Integer> values = new ArrayList<>(List.of(104));
        for (char c : text.toCharArray()) values.add(c - 32);
        int sum = 104;
        for (int i = 1; i < values.size(); i++) sum += values.get(i) * i;
        values.add(sum % 103);
        values.add(106);
        StringBuilder bars = new StringBuilder("0".repeat(10));
        for (int v : values) {
            char bar = '1';
            for (char w : PATTERNS[v].toCharArray()) {
                bars.append(String.valueOf(bar).repeat(w - '0'));
                bar = bar == '1' ? '0' : '1';
            }
        }
        bars.append("0".repeat(10));
        BufferedImage image = new BufferedImage(bars.length() * 2, 80, BufferedImage.TYPE_INT_RGB);
        for (int x = 0; x < image.getWidth(); x++)
            for (int y = 0; y < 80; y++) image.setRGB(x, y, bars.charAt(x / 2) == '1' ? 0 : 0xFFFFFF);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }
}
