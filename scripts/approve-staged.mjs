#!/usr/bin/env node
// Lists the versions CI has staged on npm for every package in this repo.
// then approves (makes public) one at a time. After npm login.
//
//   pnpm release:approve                  list, then ask before approving all
//   pnpm release:approve --list           only list
//   pnpm release:approve --version 0.3.0  only that version
//
// To look inside a staged tarball before approving it:
//   npm stage download <stage-id>

import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const listOnly = args.includes("--list");
const versionFlag = args.indexOf("--version");
const onlyVersion = versionFlag >= 0 ? args[versionFlag + 1] : undefined;

const packages = readdirSync(join(root, "packages"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => JSON.parse(readFileSync(join(root, "packages", entry.name, "package.json"), "utf8")))
  .filter((pkg) => !pkg.private)
  .map((pkg) => pkg.name);

const staged = [];
const unreadable = [];

for (const name of packages) {
  let output;
  try {
    output = execFileSync("npm", ["stage", "list", name, "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    const text = `${error.stdout ?? ""}${error.stderr ?? ""}`;
    // A package that was never published has nothing staged.
    if (/E404|not found/i.test(text)) continue;
    console.error(`Couldn't list staged versions of ${name}:\n${text}`);
    process.exit(1);
  }
  for (const entry of entries(JSON.parse(output || "[]"))) {
    const id = entry.stageId ?? entry.stage_id ?? entry.id;
    const version = entry.version ?? entry.manifest?.version ?? entry.packument?.version;
    const tag = entry.tag ?? entry.distTag ?? entry["dist-tag"] ?? "";
    if (typeof id !== "string" || typeof version !== "string") {
      unreadable.push({ name, entry });
      continue;
    }
    if (!onlyVersion || version === onlyVersion) staged.push({ name, version, tag, id });
  }
}

if (unreadable.length > 0) {
  console.log("npm returned staged entries in a shape this script doesn't recognise:");
  for (const { name, entry } of unreadable) console.log(`  ${name}: ${JSON.stringify(entry)}`);
  console.log("Approve them by hand: npm stage approve <stage-id>\n");
}

if (staged.length === 0) {
  console.log(onlyVersion ? `Nothing staged at version ${onlyVersion}.` : "Nothing staged.");
  process.exit(0);
}

console.log("Staged on npm, not yet public:\n");
for (const item of staged) {
  console.log(`  ${`${item.name}@${item.version}`.padEnd(48)} ${item.tag.padEnd(8)} ${item.id}`);
}
console.log("\nInspect one first with: npm stage download <stage-id>");

if (listOnly) process.exit(0);

const versions = new Set(staged.map((item) => item.version));
if (versions.size > 1 && !onlyVersion) {
  console.log(`\nMore than one version is staged (${[...versions].join(", ")}). Pass --version to pick one.`);
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question(`\nApprove all ${staged.length} and make them public? npm will ask for your 2FA. [y/N] `);
rl.close();
if (answer.trim().toLowerCase() !== "y") {
  console.log("Nothing approved.");
  process.exit(0);
}

// Oldest first, so versions go live in the order they were made.
staged.sort((a, b) => a.version.localeCompare(b.version, "en", { numeric: true }));

for (const item of staged) {
  console.log(`\nApproving ${item.name}@${item.version}`);
  const result = spawnSync("npm", ["stage", "approve", item.id], { stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`\nStopped: approving ${item.name}@${item.version} failed. Already-approved packages stay public.`);
    console.error("Fix the problem, then run this again: it picks up whatever is still staged.");
    process.exit(result.status ?? 1);
  }
}

console.log("\nAll approved. Check: npm view tueely version");

function entries(json) {
  if (Array.isArray(json)) return json;
  if (json && typeof json === "object") {
    for (const key of ["staged", "stages", "objects", "items", "data"]) {
      if (Array.isArray(json[key])) return json[key];
    }
    return Object.values(json).flatMap((value) => (Array.isArray(value) ? value : [value]));
  }
  return [];
}
