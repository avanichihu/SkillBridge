// Code 128 barcode (code set B) drawn as a PNG image. No libraries needed.
const zlib = require("zlib");

// Bar/space widths for symbol values 0-105, then the stop pattern (value 106).
const PATTERNS = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112",
];
const START_B = 104, STOP = 106;

// Returns the list of symbol values for the text, including start, checksum and stop.
function symbols(text) {
  const values = [START_B];
  for (const ch of String(text)) {
    const c = ch.charCodeAt(0);
    if (c < 32 || c > 126) throw new Error("Code 128 (set B) only supports printable ASCII text");
    values.push(c - 32);
  }
  let sum = START_B;
  for (let i = 1; i < values.length; i++) sum += values[i] * i;
  values.push(sum % 103, STOP);
  return values;
}

// Returns an array of modules: 1 = black bar, 0 = white.
function modules(text) {
  const out = [];
  let bar = true;
  for (const v of symbols(text)) {
    for (const w of PATTERNS[v]) {
      for (let i = 0; i < Number(w); i++) out.push(bar ? 1 : 0);
      bar = !bar;
    }
    bar = true; // every symbol starts with a bar
  }
  return out;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// PNG (greyscale) of the barcode with a quiet zone on both sides.
function png(text, { scale = 2, height = 80, quiet = 10 } = {}) {
  const mods = [...Array(quiet).fill(0), ...modules(text), ...Array(quiet).fill(0)];
  const width = mods.length * scale;
  const row = Buffer.alloc(1 + width, 255); // first byte = PNG filter type 0
  row[0] = 0;
  mods.forEach((m, i) => { if (m) row.fill(0, 1 + i * scale, 1 + (i + 1) * scale); });
  const raw = Buffer.concat(Array(height).fill(row));
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 0; // 8-bit greyscale
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}

module.exports = { PATTERNS, symbols, modules, png };
