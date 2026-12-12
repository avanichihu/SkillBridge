// Certificate records: one per (student, course), each with a unique verification code.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 characters, no I, O, 0 or 1
const CODE_PATTERN = /^SB-[A-Z2-9]{10}$/;

function newCode(existing) {
  for (;;) {
    let s = "";
    for (const b of crypto.randomBytes(10)) s += ALPHABET[b % 32];
    const code = "SB-" + s;
    if (!existing[code]) return code;
  }
}

// load/save are passed in so tests can keep everything in memory.
function createStore({ load, save, now = () => Date.now() }) {
  return {
    issue({ studentId, studentName, courseId, courseTitle }) {
      const d = load();
      const same = Object.values(d.certs).find((c) => c.studentId === studentId && c.courseId === courseId);
      if (same) return same; // never a second certificate for the same student and course
      const cert = { code: newCode(d.certs), studentId, studentName, courseId, courseTitle, issuedOn: new Date(now()).toISOString() };
      d.certs[cert.code] = cert;
      save(d);
      return cert;
    },
    get(code) {
      const c = String(code || "").trim().toUpperCase();
      return CODE_PATTERN.test(c) ? load().certs[c] || null : null;
    },
    listFor(studentId) {
      return Object.values(load().certs).filter((c) => c.studentId === studentId).sort((a, b) => b.issuedOn.localeCompare(a.issuedOn));
    },
  };
}

function createFileStore() {
  const FILE = path.join(__dirname, "data", "certificates.json");
  return createStore({
    load: () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return { certs: {} }; } },
    save: (d) => fs.writeFileSync(FILE, JSON.stringify(d, null, 2)),
  });
}

module.exports = { createStore, createFileStore, CODE_PATTERN };
