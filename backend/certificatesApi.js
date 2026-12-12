// Certificate routes. Certificates are only ever created by the server (see progress.js), never by a request.
const auth = require("./auth");
const barcode = require("./barcode");
const { certificates } = require("./progressApi");

function send(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}
const baseUrl = (req) => (process.env.PUBLIC_URL || "http://" + (req.headers.host || "localhost:3000")).replace(/\/+$/, "");

// Returns true when it handled the request.
async function route(req, res, parts) { // parts = ["api", resource, id, action]
  const [, resource, id, action] = parts;
  if (req.method !== "GET") return false;

  if (resource === "me" && id === "certificates" && !action) {
    const student = auth.studentFromRequest(req);
    if (!student) { send(res, 401, { error: "Please sign in first." }); return true; }
    send(res, 200, certificates.listFor(student.id).map((c) => ({
      code: c.code, studentName: c.studentName, courseId: c.courseId, courseTitle: c.courseTitle, issuedOn: c.issuedOn,
      verifyUrl: `${baseUrl(req)}/verify/${c.code}`, barcodeUrl: `/api/certificates/${c.code}/barcode`,
    })));
    return true;
  }

  if (resource === "certificates" && id && action === "barcode") {
    const cert = certificates.get(id);
    if (!cert) { send(res, 404, { error: "Certificate not found." }); return true; }
    res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "no-cache" });
    res.end(barcode.png(`${baseUrl(req)}/verify/${cert.code}`));
    return true;
  }

  if (resource === "verify" && id && !action) { // public: no sign-in needed
    const cert = certificates.get(id);
    if (!cert) { send(res, 404, { valid: false, error: "No certificate matches this code." }); return true; }
    send(res, 200, { valid: true, code: cert.code, studentName: cert.studentName, courseTitle: cert.courseTitle, issuedOn: cert.issuedOn });
    return true;
  }
  return false;
}

module.exports = { route };
