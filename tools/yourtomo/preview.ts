// Renders every cat state to ./preview-out without calling GitHub, for local checks.
import { mkdirSync, writeFileSync } from "node:fs";
import { buildSvg } from "./src/render.ts";
const out = process.argv[2] || "preview-out";
mkdirSync(out, { recursive: true });
for (const st of ["content", "zoomies", "overheat", "release", "hungry", "grumpy", "sick", "sleeping"]) {
    const svg = buildSvg(st, `${st} - preview`, "dark", "hey! welcome", "", false, { streakDays: 5, hour: 14, accent: "#22c55e" });
    writeFileSync(`${out}/${st}.svg`, svg);
    console.log(st, svg.length);
}
