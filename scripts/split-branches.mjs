// One-time branch extraction. Existing refs are never overwritten.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";

const git = (args, options = {}) =>
  execFileSync("git", args, {
    encoding: "utf8",
    ...options,
  }).trim();
if (git(["status", "--porcelain"]))
  throw new Error("Commit all changes first.");
const source = git(["rev-parse", "HEAD"]);
for (const name of ["bot", "web"]) {
  if (git(["branch", "--list", name]))
    throw new Error(`Branch ${name} already exists.`);
}
const directory = mkdtempSync(join(tmpdir(), "alln-branches-"));
try {
  for (const name of ["bot", "web"]) {
    const env = {
      ...process.env,
      GIT_INDEX_FILE: join(directory, `${name}.index`),
    };
    const run = (args, options = {}) => git(args, { env, ...options });
    run(["read-tree", source]);
    const files = run(["ls-files", "-z"]).split("\0").filter(Boolean);
    const keep = (file) =>
      file.startsWith(`${name}/`) ||
      file === ".gitignore" ||
      (name === "bot"
        ? file === "docs/ORACLE.md"
        : [
            "docs/DESIGN.md",
            "docs/VERCEL.md",
            "docs/VERIFICATION.md",
            "docs/live-verification.json",
            ".vercelignore",
          ].includes(file) || file.startsWith("docs/screenshots/"));
    const removed = files.filter(
      (file) => !keep(file) || file === "bot/tests/webProxy.test.js",
    );
    run(["update-index", "--force-remove", "-z", "--stdin"], {
      input: removed.join("\0") + "\0",
    });
    const put = (path, content) => {
      const hash = run(["hash-object", "-w", "--stdin"], { input: content });
      run(["update-index", "--add", "--cacheinfo", "100644", hash, path]);
    };
    put("README.md", readFileSync(`docs/branches/${name}-README.md`, "utf8"));
    const scripts =
      name === "bot"
        ? {
            start: "npm --prefix bot start",
            deploy: "npm --prefix bot run deploy",
            check: "npm --prefix bot run check",
            test: "node --test bot/tests/*.test.js",
          }
        : {
            build: "npm --prefix web run build",
            dev: "npm --prefix web run dev",
            test: "node --test web/tests/*.test.js",
          };
    put(
      "package.json",
      JSON.stringify(
        { name: `alln-leak-${name}`, private: true, type: "module", scripts },
        null,
        2,
      ) + "\n",
    );
    if (name === "bot") {
      put("web/vercel.json", JSON.stringify({ git: { deploymentEnabled: false } }) + "\n");
    }
    if (name === "web") {
      put(
        "web/tests/proxy.test.js",
        readFileSync("bot/tests/webProxy.test.js", "utf8").replace(
          "../../web/api/control.js",
          "../api/control.js",
        ),
      );
    }
    put(
      ".github/workflows/ci.yml",
      `name: Verify ${name}\non: [push, pull_request]\njobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n${name === "bot" ? "          cache: npm\n          cache-dependency-path: bot/package-lock.json\n      - run: npm --prefix bot ci\n" : ""}      - run: npm test\n      - run: npm run ${name === "bot" ? "check" : "build"}\n`,
    );
    const tree = run(["write-tree"]);
    const commit = run(["commit-tree", tree, "-p", source], {
      input: `Separate ${name} branch with standalone documentation and CI\n`,
    });
    // The all-zero expected old value makes creation fail if another writer won.
    run(["update-ref", `refs/heads/${name}`, commit, "0".repeat(40)]);
    console.log(`${name}: ${commit}`);
  }
} finally {
  if (
    dirname(resolve(directory)) !== resolve(tmpdir()) ||
    !basename(directory).startsWith("alln-branches-")
  ) {
    throw new Error("Temporary cleanup path failed validation.");
  }
  rmSync(directory, { recursive: true, force: true });
}
