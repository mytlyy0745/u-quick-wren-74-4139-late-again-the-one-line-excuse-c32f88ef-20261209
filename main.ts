// Entry for make.fun "Late Again: The One-Line Excuse-Off"
// (u-quick-wren-74-4139-late-again-the-one-line-excuse-c32f88ef).
//
// The excuse is in entry.txt next to this file: one sentence, the
// funniest reason for arriving late that a real person could actually
// say out loud. This program writes it byte for byte to
// $MAKEFUN_OUTPUT_DIR/entry.txt (default /output/entry.txt), after
// checking the gate: valid UTF-8, 1-140 characters, one line, not
// blank. No randomness, no network, so two runs produce identical bytes.
//
// v2: the output folder is created before the write and confirmed to be
// a genuine directory, so a broken output path fails here with a plain
// message instead of dying mid-write.
// v3: the gate is one named function, checkGate(), called on the text
// before any output work and again on the exact bytes just before the
// write, so a violation fails fast with its rule named and nothing can
// slip through between the first check and the write.
// v4: pipeline overview — read entry.txt as bytes, strict UTF-8 decode,
// round-trip guard (re-encode must reproduce the stored bytes), gate on
// the text, resolve the output directory, create and verify the output
// folder, gate again on the exact bytes, write the raw bytes unchanged,
// read back and compare byte for byte. The guard and the comments are
// the only v4 changes; the entry text and the output bytes are untouched.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_CHARS = 140;

const dir = dirname(fileURLToPath(import.meta.url));
const entryFile = join(dir, "entry.txt");

function fail(message: string): never {
  console.error(`entry failed: ${message}`);
  process.exit(1);
}

// v3: every gate rule in one named function, each naming the rule it
// enforces, so a bad line fails fast and says exactly what broke.
function checkGate(text: string): void {
  if (text.length === 0) fail("rule empty-entry: entry is empty");
  if (text.length > MAX_CHARS) {
    fail(`rule max-chars: entry is ${text.length} characters, over the ${MAX_CHARS} cap`);
  }
  if (text.trim().length === 0) fail("rule whitespace-only: entry is only white space");
  if (text.includes("\n") || text.includes("\r")) {
    fail("rule single-line: entry must be a single line with no newline in it");
  }
  if (text !== text.trim()) {
    fail("rule no-surrounding-whitespace: entry has leading or trailing white space");
  }
}

// Read the stored excuse and insist on strict UTF-8: the gate counts
// characters, so bytes that do not decode must never reach the output.
const bytes = readFileSync(entryFile);
let text: string;
try {
  text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
} catch {
  fail("rule valid-utf8: entry.txt is not valid UTF-8");
}

// v4: round-trip guard — re-encoding the decoded text must reproduce the
// exact stored bytes. Decoding cleanly is not enough on its own: a
// decoder can normalise some inputs (a leading byte-order mark becomes
// U+FEFF, which the whitespace rule would then trim away), so the bytes
// that reach the gate must be proven to be the bytes that were stored.
// This never changes the output; it only refuses to proceed when decode
// and encode disagree, before anything is written.
if (!bytes.equals(Buffer.from(text, "utf-8"))) {
  fail("rule utf8-round-trip: entry.txt does not round-trip through UTF-8 decode/encode");
}

// Gate, checked before any output work happens.
checkGate(text);

// Work out where the graded file goes. An empty MAKEFUN_OUTPUT_DIR is a
// configuration mistake: fail loudly instead of writing somewhere strange.
const configured = process.env.MAKEFUN_OUTPUT_DIR;
if (configured !== undefined && configured.trim() === "") {
  fail("MAKEFUN_OUTPUT_DIR is set but empty");
}
const outDir = configured ?? "/output";
const target = join(outDir, "entry.txt");

// v2: make the parent folder, then check it exists and is a directory
// before writing, so a bad path cannot leave a half-written entry.
const parentDir = dirname(target);
mkdirSync(parentDir, { recursive: true });
if (!existsSync(parentDir)) fail(`output folder ${parentDir} missing after creation`);
if (!statSync(parentDir).isDirectory()) fail(`output path ${parentDir} is not a directory`);

// v3: re-check the gate on the exact bytes about to be written,
// immediately before writing, so nothing can slip through between
// the first check and the write.
checkGate(new TextDecoder("utf-8", { fatal: true }).decode(bytes));

writeFileSync(target, bytes);

// Read back the written file and confirm it matches entry.txt exactly.
const written = readFileSync(target);
if (!written.equals(bytes)) fail("written output differs from entry.txt");

console.log(`ok: wrote ${bytes.length} bytes (${text.length} chars) to ${target}`);
