/** Unpacks a WOFF font to TTF, because PDF files cannot embed WOFF. Usage: node scripts/woff-to-ttf.mjs a.woff b.woff */
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
for (const file of process.argv.slice(2)) {
  const b = readFileSync(file),
    n = b.readUInt16BE(12),
    tables = Array.from({ length: n }, (_, i) => {
      const o = 44 + i * 20,
        off = b.readUInt32BE(o + 4),
        comp = b.readUInt32BE(o + 8),
        len = b.readUInt32BE(o + 12),
        raw = b.subarray(off, off + comp);
      return {
        tag: b.subarray(o, o + 4),
        sum: b.readUInt32BE(o + 16),
        len,
        data: comp < len ? inflateSync(raw) : raw,
      };
    });
  const p = 2 ** Math.floor(Math.log2(n)),
    head = Buffer.alloc(12 + n * 16);
  let at = head.length;
  const parts = [head];
  b.copy(head, 0, 4, 8);
  head.writeUInt16BE(n, 4);
  head.writeUInt16BE(p * 16, 6);
  head.writeUInt16BE(Math.log2(p), 8);
  head.writeUInt16BE((n - p) * 16, 10);
  tables.forEach((t, i) => {
    const o = 12 + i * 16;
    t.tag.copy(head, o);
    head.writeUInt32BE(t.sum, o + 4);
    head.writeUInt32BE(at, o + 8);
    head.writeUInt32BE(t.len, o + 12);
    const pad = Buffer.alloc((4 - (t.len % 4)) % 4);
    parts.push(t.data, pad);
    at += t.len + pad.length;
  });
  writeFileSync(file.replace(/\.woff$/, ".ttf"), Buffer.concat(parts));
}
