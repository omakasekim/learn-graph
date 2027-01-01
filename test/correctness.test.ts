import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { CURRICULUM_TRACKS, SKILL_AXES, analyzeSkillGap, buildBinarySearchFrames, buildHeapifyFrames, buildQuickSortFrames, renderDagSvg } from "../src/core/learnGraphEngine";

const root = "developer-roadmap";

describe("skill-gap numbers", () => {
  it("gives no score for a stack in which nothing was recognised", () => {
    const report = analyzeSkillGap("nothing of note", root);
    expect(Object.values(report.radar)).toEqual(SKILL_AXES.map(() => 0));
    expect(report.readinessPct).toBe(0);
    expect(report.strongestAxis).toBeNull();
  });

  it("reaches 100% when everything is covered", () => {
    const all = CURRICULUM_TRACKS.flatMap((t) => t.nodes.flatMap((n) => n.keywords)).join(", ");
    expect(analyzeSkillGap(all, root).readinessPct).toBe(100);
  });

  it("knows the usual spellings", () => {
    const report = analyzeSkillGap("Node.js, Next.js, PostgreSQL, C++, Golang, TS", root);
    expect(report.matchedKeywords).toEqual(["cpp", "go", "nextjs", "node", "postgres", "typescript"]);
    expect(analyzeSkillGap('{"dependencies":{"next":"15.0.0","pg":"8"}}', root).matchedKeywords).toEqual(["nextjs", "postgres"]);
    expect(analyzeSkillGap("what to do next", root).matchedKeywords).toEqual([]);
  });

  it("counts one technology once, whatever its spelling", () => {
    expect(analyzeSkillGap("k8s, kubernetes", root)).toEqual(analyzeSkillGap("kubernetes", root));
    expect(analyzeSkillGap("mysql2, mariadb, docker-compose", root).matchedKeywords).toEqual(["docker", "sql"]);
    for (const track of CURRICULUM_TRACKS) {
      for (const k of track.nodes.flatMap((n) => n.keywords)) expect(analyzeSkillGap(k, root).matchedKeywords, k).toContain(k);
    }
  });

  it("does not recommend topics that are already mastered", () => {
    const first = analyzeSkillGap("react", root).recommendedNodes[0].node.id;
    const later = analyzeSkillGap("react", root, { [first]: "mastered" }).recommendedNodes.map((r) => r.node.id);
    expect(later).not.toContain(first);
    expect(later).toHaveLength(4);
  });
});

describe("curriculum data", () => {
  it("has unique ids, known prerequisites and no cycles", () => {
    const ids = CURRICULUM_TRACKS.flatMap((t) => t.nodes.map((n) => n.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const track of CURRICULUM_TRACKS) {
      const done = new Set<string>();
      for (let round = 0; round < track.nodes.length; round++) {
        for (const n of track.nodes) if (n.prereqs.every((p) => done.has(p))) done.add(n.id);
      }
      expect(done.size).toBe(track.nodes.length);
    }
  });
});

describe("SVG export", () => {
  it("is well-formed XML: labels such as \"OS & Memory\" are escaped", () => {
    for (const track of CURRICULUM_TRACKS) expect(renderDagSvg(track, {})).not.toMatch(/&(?!(?:amp|lt|gt|quot|#\d+);)/);
  });
});

describe("algorithm traces", () => {
  it("says swap only when a swap follows", () => {
    const frames = buildQuickSortFrames([1, 9, 2, 5]);
    frames.forEach((f, i) => {
      if (/and swap/.test(f.explanation)) expect(frames[i + 1].title).toMatch(/^Swap/);
    });
  });

  it("names the node where heapify starts, for a list of any length", () => {
    for (const [length, start] of [[2, 0], [6, 2], [12, 5]]) {
      const [first] = buildHeapifyFrames(Array.from({ length }, (_, i) => i));
      expect(first.explanation).toContain(`floor(n/2)-1 = ${start};`);
      expect(first.highlights).toEqual({ [start]: "active" });
    }
  });

  it("ends a failed search with an explanation", () => {
    for (const input of [[2, 4, 6], []]) expect(buildBinarySearchFrames(input, 5).at(-1)!.title).toBe("Target 5 Not Found");
  });
});

describe("command line", () => {
  const dir = mkdtempSync(join(tmpdir(), "learn-graph-"));
  afterAll(() => rmSync(dir, { recursive: true }));
  const files = (name: string, contents: Record<string, string>) => {
    for (const [file, text] of Object.entries(contents)) {
      mkdirSync(dirname(join(dir, name, file)), { recursive: true });
      writeFileSync(join(dir, name, file), text);
    }
    return join(dir, name);
  };
  const run = (...args: string[]) => {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL("../plugin/cli.mjs", import.meta.url)), ...args], { encoding: "utf8" });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const matched = (folder: string) => JSON.parse(run("scan", folder, "--json").out).matchedKeywords;

  it("reads what a project depends on, and only that", () => {
    const js = files("js", {
      "package.json": JSON.stringify({ name: "docker", description: "kafka redis", dependencies: { next: "15", "@prisma/client": "6" }, devDependencies: { typescript: "5" } }),
      ".github/workflows/ci.yml": "on: push",
    });
    expect(matched(js)).toEqual(["github actions", "javascript", "nextjs", "node", "prisma", "typescript"]);
    const py = files("py", {
      "pyproject.toml": '[project]\nname = "redis"\ndescription = "kafka"\ndependencies = [\n  "torch>=2", # sqlite\n  "psycopg[binary]",\n]\n[tool.x]\nredis = 1\n',
      "requirements.txt": "# kafka\nnumpy==2\nollama\n-r other.txt\n",
    });
    expect(matched(py)).toEqual(["numpy", "ollama", "postgres", "python", "pytorch"]);
    const rust = files("rust", {
      "Cargo.toml": '[package]\nname = "redis"\n[dependencies]\ntonic = "1"\n[target.\'cfg(unix)\'.dependencies]\nrusqlite = { version = "1", features = ["kafka"] }\n[dependencies.wasm-bindgen]\nversion = "1"\n',
      "go.mod": "module x.test/redis\n\ngo 1.24\n\nrequire (\n\tgithub.com/nats-io/nats.go v1.2.3\n)\n",
      Dockerfile: "FROM scratch\n",
    });
    expect(matched(rust)).toEqual(["docker", "go", "grpc", "nats", "rust", "sqlite", "wasm"]);
  });

  it("reads the package of an address, not the tool that fetches it", () => {
    const py = files("urls", { "requirements.txt": "git+https://x.test/a/b.git\n-e git+https://x.test/r.git#egg=redis\nnumpy @ https://x.test/n.whl\n" });
    expect(matched(py)).toEqual(["numpy", "python", "redis"]);
    const go = files("protobuf", { "go.mod": "module x\n\nrequire google.golang.org/protobuf v1.36.0\n" });
    expect(matched(go)).toEqual(["go"]);
  });

  it("refuses wrong input with exit code 2", () => {
    const broken = files("broken", { "package.json": "{oops" });
    const empty = files("empty", { "a.txt": "" });
    for (const args of [["scan", "/does/not/exist"], ["scan", broken], ["scan", empty], ["scan", empty, "--track", "x"], ["bogus"], ["scan", "--bad"]]) {
      expect(run(...args).code, args.join(" ")).toBe(2);
    }
  });
});
