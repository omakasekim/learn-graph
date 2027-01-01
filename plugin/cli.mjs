#!/usr/bin/env node
// Scans a project's manifests with the workbench's own engine. Reads only the files named below, writes nothing, uses no network.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { CURRICULUM_TRACKS, SKILL_AXES, analyzeSkillGap } from "../src/core/learnGraphEngine.ts";

const USAGE = `learn-graph: which topics does a project cover, and what to learn next

  node plugin/cli.mjs scan [folder] [--track ID] [--json]
  node plugin/cli.mjs text "react, postgres, docker" [--track ID] [--json]

Reads package.json, tsconfig.json, requirements.txt, pyproject.toml, Cargo.toml, go.mod, Dockerfile,
compose files and the presence of .github/workflows in the folder itself (not in subfolders).
Tracks: ${CURRICULUM_TRACKS.map((t) => t.id).join(", ")}
Exit codes: 0 done, 2 wrong usage or unreadable input`;

class UsageError extends Error {}

/** Names from a manifest must not be able to control the terminal. */
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}]/gu, "?");

/** The package a requirement names; a bare address such as git+https://… names one only after "#egg=". */
const requirementName = (line) =>
  (/^\s*(?:-e\s+|--editable[\s=]+)?[A-Za-z][\w+.-]*:\/\//.test(line) ? /[#&]egg=([A-Za-z0-9][\w.-]*)/ : /^\s*([A-Za-z0-9][\w.-]*)/).exec(line)?.[1] ?? "";
const withoutComment = (line) => line.replace(/(^|\s)#.*$/, "");

/** Dependency names in a TOML manifest: keys of dependency tables, and strings in dependency arrays. */
function tomlDependencies(text) {
  const names = [];
  let table = "";
  let inArray = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = withoutComment(raw).trim();
    const header = !inArray && /^\[+([^\]]+(?:\][^\]]+)*)\]+$/.exec(line);
    if (header) {
      table = header[1];
      const single = /(?:^|\.)(?:dev-|build-)?dependencies\.([\w-]+)$/.exec(table);
      if (single) names.push(single[1]);
      continue;
    }
    const key = inArray ? "" : /^["']?([\w.-]+)["']?\s*=/.exec(line)?.[1] ?? "";
    if (/(?:^|\.)(?:dev-|build-)?dependencies$/.test(table) && key) names.push(key.split(".")[0]);
    const startsArray = (table === "project" && key === "dependencies") || ((table === "project.optional-dependencies" || table === "dependency-groups") && key !== "");
    if (inArray || startsArray) {
      const value = inArray ? line : line.slice(line.indexOf("=") + 1);
      const strings = [...value.matchAll(/"([^"]*)"|'([^']*)'/g)];
      for (const m of strings) names.push(requirementName(m[1] ?? m[2]));
      // Brackets inside the strings are extras such as "psycopg[binary]".
      const rest = value.replace(/"[^"]*"|'[^']*'/g, "");
      inArray = (inArray || rest.includes("[")) && !rest.includes("]");
    }
  }
  return names;
}

function goModules(text) {
  return text.split(/\r?\n/).flatMap((line) => {
    const [path, version] = line.trim().replace(/^require\s/, "").trimStart().split(/\s+/);
    if (!path.includes("/") || !/^v\d/.test(version ?? "")) return [];
    const parts = path.replace(/\/v\d+$/, "").split("/");
    return [parts[0], parts.at(-1)];
  });
}

const MANIFESTS = {
  "package.json": (text) => {
    const pkg = JSON.parse(text);
    return ["javascript", "node", ...["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"].flatMap((k) => Object.keys(pkg?.[k] ?? {})).map((n) => (n === "next" ? "nextjs" : n))];
  },
  "tsconfig.json": () => ["typescript"],
  "requirements.txt": (text) => ["python", ...text.split(/\r?\n/).map((l) => requirementName(withoutComment(l)))],
  "pyproject.toml": (text) => ["python", ...tomlDependencies(text)],
  "Cargo.toml": (text) => ["rust", ...tomlDependencies(text)],
  "go.mod": (text) => ["go", ...goModules(text)],
  Dockerfile: () => ["docker"],
  "compose.yaml": () => ["docker"],
  "compose.yml": () => ["docker"],
  "docker-compose.yml": () => ["docker"],
};

function scan(folder) {
  if (!existsSync(folder) || !statSync(folder).isDirectory()) throw new UsageError(`not a folder: ${folder}`);
  const read = [];
  const names = [];
  for (const [file, parse] of Object.entries(MANIFESTS)) {
    const path = join(folder, file);
    if (!existsSync(path)) continue;
    try {
      names.push(...parse(readFileSync(path, "utf8").replace(/^\uFEFF/, "")));
    } catch (err) {
      throw new UsageError(`cannot read ${path}: ${err.message}`);
    }
    read.push(file);
  }
  if (existsSync(join(folder, ".github", "workflows"))) {
    names.push("github actions");
    read.push(".github/workflows");
  }
  if (read.length === 0) throw new UsageError(`no known manifest in ${folder}`);
  return { read, stack: names.filter(Boolean).join(", ") };
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { track: { type: "string" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  const [command, target] = positionals;
  if (values.help || !command) {
    console.log(USAGE);
  } else {
    const track = CURRICULUM_TRACKS.find((t) => t.id === (values.track ?? CURRICULUM_TRACKS[0].id));
    if (!track) throw new UsageError(`unknown track; use one of ${CURRICULUM_TRACKS.map((t) => t.id).join(", ")}`);
    let source;
    if (command === "scan") source = scan(target ?? ".");
    else if (command === "text" && target) source = { read: [], stack: target };
    else throw new UsageError(`unknown or incomplete command "${plain(command)}"; try --help`);
    const report = analyzeSkillGap(source.stack, track.id);
    if (values.json) {
      console.log(JSON.stringify({ track: track.id, filesRead: source.read, ...report }, null, 2));
    } else {
      console.log(
        [
          ...(source.read.length ? [`Read: ${source.read.join(", ")}`] : []),
          `Recognised: ${report.matchedKeywords.join(", ") || "nothing"}`,
          `Coverage: ${report.readinessPct}%`,
          ...SKILL_AXES.map((axis) => `  ${axis.padEnd(22)} ${String(report.radar[axis]).padStart(3)}%`),
          `Next in ${track.name}:`,
          ...report.recommendedNodes.map((rec, i) => `  ${i + 1}. ${rec.node.label} (${rec.node.hours}h): ${rec.reason}`),
        ].join("\n")
      );
    }
  }
} catch (err) {
  if (!(err instanceof UsageError) && !String(err.code).startsWith("ERR_PARSE_ARGS")) throw err;
  console.error(`learn-graph: ${plain(err.message)}`);
  process.exitCode = 2;
}
