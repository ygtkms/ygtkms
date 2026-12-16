// Re-renders dist/pet*.svg from the state written in the current dist/pet.svg,
// so the art can be updated without a GitHub API run.
import { readFileSync, writeFileSync } from "node:fs";
import { buildSvg } from "./src/render.ts";
const dir = process.argv[2] || "dist";
const old = readFileSync(`${dir}/pet.svg`, "utf-8");
const greeting = old.match(/font-size="13" fill="[^"]*">([^<]*)</)?.[1]?.replace(/&amp;/g, "&") ?? "hey! welcome to my corner";
const state = old.match(/aria-label="github pet: (\w+)"/)?.[1] ?? "content";
const label = old.match(/>state: [^<]*</)?.[0].slice(1, -1) ?? "";
const segs = label.replace(/^state: \w+ [·-] /, "").split(" · ").filter((s) => s !== "regenerated every 6h");
const caption = segs.shift() ?? "";
const streak = Number(segs.find((s) => /-day streak$/.test(s))?.match(/\d+/)?.[0] ?? 0);
const labelExtra = segs.filter((s) => !/-day streak$/.test(s));
const hour = (new Date().getUTCHours() + 3) % 24;
for (const [file, pal] of [["pet.svg", "dark"], ["pet-light.svg", "light"]] as const) {
    const svg = buildSvg(state, caption, pal, greeting, "", false, { streakDays: streak, hour, accent: "#22c55e", labelExtra });
    writeFileSync(`${dir}/${file}`, svg);
    console.log(file, state, caption, streak, svg.length);
}
