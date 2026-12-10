import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const ecosystem = process.argv[2];
const commands = {
  node: ["npm", ["audit", "--audit-level=moderate", "--json"]],
  python: ["uv", ["run", "--no-sync", "pip-audit", "--local", "--format=json"]],
};
if (!Object.hasOwn(commands, ecosystem)) throw new Error("Select node or python.");
const [command, args] = commands[ecosystem];
const run = spawnSync(command, args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
const observedAt = new Date().toISOString();
let upstream;
let summary;
try {
  if (run.error) throw run.error;
  upstream = JSON.parse(run.stdout);
  if (ecosystem === "python") {
    const affected = upstream.dependencies.filter(entry => entry.vulns?.length);
    const advisories = affected.reduce((count, entry) => count + entry.vulns.length, 0);
    const names = affected.map(entry => `${entry.name} ${entry.version}`).join(", ");
    summary = `pip-audit found ${advisories} advisories${names ? " affecting " + names : ""}.`;
  } else {
    const counts = upstream.metadata.vulnerabilities;
    summary = `npm audit reported ${counts.total} vulnerabilities, including ${counts.high} high and ${counts.critical} critical.`;
  }
  process.exitCode = run.status ?? 1;
} catch (error) {
  summary = `Could not complete the ${ecosystem} dependency audit. ${run.stderr?.trim() || error.message}`;
  process.exitCode = 1;
}
mkdirSync("output/verification", { recursive: true });
writeFileSync(`output/verification/audit-${ecosystem}.json`, JSON.stringify({ observedAt, summary, upstream }, null, 2) + "\n");
console.log(summary);
