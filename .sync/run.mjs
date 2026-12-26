import fs from "node:fs";
import { execSync } from "node:child_process";
const root = process.cwd();
execSync("node .sync/apply1.mjs && node .sync/apply2.mjs", { stdio: "inherit", cwd: root });
const testPath = root + "/tests/integration-centrale.test.ts";
let testSrc = fs.readFileSync(testPath, "utf8");
if (!testSrc.includes("relais des documents officiels en mode HTTP central")) {
  testSrc += "\n" + fs.readFileSync(root + "/.sync/tests-append.txt", "utf8");
  fs.writeFileSync(testPath, testSrc);
}
execSync("rm -rf .sync .github/workflows/sync-central.yml && git add -A && git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -m 'feat(central): relais PDF, options doctorant et coherence des feuilles de notes' && git push origin HEAD:main", { stdio: "inherit", cwd: root });
