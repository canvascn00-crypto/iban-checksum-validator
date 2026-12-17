// Fastest bulk IBAN checksum validator (Node 22, plain JS in main.ts).
// Single pass over the raw input Buffer: no regex, no per-line strings,
// no toUpperCase. Spaces are skipped, a-z is folded by table lookup, and
// mod 97 is updated incrementally for the rearranged IBAN (first 4 chars
// moved to the end): the suffix (chars 5..) is accumulated as we scan, the
// 6-digit expanded prefix is folded in at end of line (10^6 mod 97 = 27).
// A letter contributes value 10..35 with multiplier 100 == 3 (mod 97);
// a digit contributes 0..9 with multiplier 10. RED[] is x mod 97 for every
// reachable intermediate (max 96*10+9 = 969), so the hot loop has no %.
// Non-ASCII bytes match no table entry and simply mark the line invalid;
// the country code is the first two non-space chars when both are A-Z,
// otherwise XX. Empty / spaces-only lines answer XX INVALID.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

const MUL = new Int8Array(256);
const ADD = new Int8Array(256);
for (let d = 0; d < 10; d++) { MUL[48 + d] = 10; ADD[48 + d] = d; }
for (let l = 0; l < 26; l++) {
  MUL[65 + l] = 3; ADD[65 + l] = 10 + l;
  MUL[97 + l] = 3; ADD[97 + l] = 10 + l;
}
const RED = new Uint8Array(970);
for (let i = 0; i < 970; i++) RED[i] = i % 97;

const name = readdirSync('/input')[0];
let buf = readFileSync('/input/' + name);
const id = name.endsWith('.in') ? name.slice(0, -3) : name;

let out;
let op = 0;
if (buf.length === 0) {
  out = Buffer.alloc(0);
} else {
  if (buf[buf.length - 1] !== 10) buf = Buffer.concat([buf, Buffer.from([10])]);
  let cap = Math.max(1024, buf.length >> 1);
  out = Buffer.allocUnsafe(cap);
  let n = 0, c0 = 0, c1 = 0, ok = 1, mod = 0, pre = 0;
  const len = buf.length;
  for (let i = 0; i < len; i++) {
    let b = buf[i];
    if (b === 10) {
      if (op + 11 > cap) {
        const nb = Buffer.allocUnsafe(cap * 2);
        out.copy(nb, 0, 0, op);
        out = nb;
        cap *= 2;
      }
      const ccOk = c0 >= 65 && c0 <= 90 && c1 >= 65 && c1 <= 90;
      let valid = 0;
      if (ok && ccOk && n >= 15 && n <= 34) {
        const prefix = ((c0 - 55) * 100 + (c1 - 55)) * 100 + pre;
        valid = (mod * 27 + prefix) % 97 === 1 ? 1 : 0;
      }
      out[op++] = ccOk ? c0 : 88;
      out[op++] = ccOk ? c1 : 88;
      out[op++] = 32;
      if (valid) {
        out[op++] = 86; out[op++] = 65; out[op++] = 76; out[op++] = 73; out[op++] = 68;
      } else {
        out[op++] = 73; out[op++] = 78; out[op++] = 86; out[op++] = 65;
        out[op++] = 76; out[op++] = 73; out[op++] = 68;
      }
      out[op++] = 10;
      n = 0; c0 = 0; c1 = 0; ok = 1; mod = 0; pre = 0;
      continue;
    }
    if (b === 32) continue;
    if (n > 3) {
      const m = MUL[b];
      if (m === 0) ok = 0;
      else mod = RED[mod * m + ADD[b]];
    } else if (n === 0) {
      if (b >= 97 && b <= 122) b -= 32;
      c0 = b;
      if (b < 65 || b > 90) ok = 0;
    } else if (n === 1) {
      if (b >= 97 && b <= 122) b -= 32;
      c1 = b;
      if (b < 65 || b > 90) ok = 0;
    } else {
      if (b < 48 || b > 57) ok = 0;
      else pre = pre * 10 + (b - 48);
    }
    n++;
  }
  out = out.subarray(0, op);
}

mkdirSync('/output', { recursive: true });
writeFileSync('/output/' + id + '.out', out);
// Remainder folding note: each chunk is reduced mod 97 before the next
// chunk is shifted in, so the accumulator never grows beyond a few digits.
// That keeps the hot path in plain number arithmetic, no BigInt needed.
