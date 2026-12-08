// boost-x-daily-20261208-2000 — validator/scribe for the entry's X quote posts.
// Reads POSTS.json, validates every URL, rejects duplicates, and writes a
// verified copy to output/POSTS.json. Exits non-zero on any problem.
// Node 22, standard library only, no network.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const INPUT = join(HERE, "POSTS.json");
const OUT_DIR = join(HERE, "output");
const OUTPUT = join(OUT_DIR, "POSTS.json");

const POST_RE = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/[0-9]+$/;
const MAX_POSTS = 4;

function fail(message: string): never {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

if (!existsSync(INPUT)) fail(`POSTS.json not found at ${INPUT}`);

let data: unknown;
try {
  data = JSON.parse(readFileSync(INPUT, "utf8"));
} catch (err) {
  fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
}

if (typeof data !== "object" || data === null || Array.isArray(data)) {
  fail('POSTS.json must be an object with a "posts" array');
}
const posts = (data as { posts?: unknown }).posts;
if (!Array.isArray(posts)) fail('"posts" must be an array');
if (posts.length > MAX_POSTS) {
  fail(`at most ${MAX_POSTS} posts allowed, got ${posts.length}`);
}

const seenUrls = new Set<string>();
const seenIds = new Set<string>();
for (const [i, post] of posts.entries()) {
  if (typeof post !== "string") fail(`posts[${i}] is not a string`);
  if (!POST_RE.test(post)) {
    fail(`posts[${i}] is not an x.com status URL: ${post}`);
  }
  if (seenUrls.has(post)) fail(`duplicate URL: ${post}`);
  seenUrls.add(post);
  const id = post.split("/status/")[1];
  if (seenIds.has(id)) fail(`two posts share status id ${id}`);
  seenIds.add(id);
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUTPUT, JSON.stringify({ posts }, null, 2) + "\n", "utf8");

// Read-back: the written copy must match the input exactly.
const roundTrip: unknown = JSON.parse(readFileSync(OUTPUT, "utf8"));
if (JSON.stringify(roundTrip) !== JSON.stringify({ posts })) {
  fail("read-back mismatch: output/POSTS.json differs from POSTS.json");
}

if (posts.length === 0) {
  console.log("WARNING: POSTS.json holds 0 posts — quote posts are not live yet.");
} else {
  console.log(`OK: ${posts.length} post(s) validated, no duplicates.`);
}
console.log(`Wrote ${OUTPUT} (read-back verified).`);
