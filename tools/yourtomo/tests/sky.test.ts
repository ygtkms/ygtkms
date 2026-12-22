// Sanity checks for the sky engine against known astronomy.
// Run with: bun test (from tools/yourtomo)
import { describe, expect, test } from "bun:test";
import { moonIllumination, skyColors, skyPhaseName, sunPosition } from "../src/sky.ts";
import { footerSvg, plural, updatedStamp, wrapSegments } from "../src/label.ts";

const IST = { lat: 41.01, lon: 28.98 };

// first minute (UTC) of the given day where the sun crosses altitude -0.833° (standard sunrise/sunset)
function crossing(day: string, rising: boolean): Date {
    const start = new Date(`${day}T00:00:00Z`).getTime();
    let prev = sunPosition(new Date(start), IST.lat, IST.lon).alt;
    for (let m = 1; m < 1440; m++) {
        const t = new Date(start + m * 60000);
        const alt = sunPosition(t, IST.lat, IST.lon).alt;
        if (rising ? prev < -0.833 && alt >= -0.833 : prev > -0.833 && alt <= -0.833) return t;
        prev = alt;
    }
    throw new Error("no crossing");
}
const hhmmIstanbul = (d: Date) => { const l = new Date(d.getTime() + 3 * 3600e3); return l.getUTCHours() * 60 + l.getUTCMinutes(); };

describe("sun", () => {
    // Istanbul, UTC+3 all year: about 08:25 / 17:40 at the winter solstice, 05:30 / 20:40 at the summer one
    test("winter solstice sunrise and sunset", () => {
        expect(Math.abs(hhmmIstanbul(crossing("2026-12-21", true)) - (8 * 60 + 25))).toBeLessThan(12);
        expect(Math.abs(hhmmIstanbul(crossing("2026-12-21", false)) - (17 * 60 + 40))).toBeLessThan(12);
    });
    test("summer solstice sunrise and sunset", () => {
        expect(Math.abs(hhmmIstanbul(crossing("2026-06-21", true)) - (5 * 60 + 32))).toBeLessThan(12);
        expect(Math.abs(hhmmIstanbul(crossing("2026-06-21", false)) - (20 * 60 + 40))).toBeLessThan(12);
    });
    test("noon sun is due south and at the expected height", () => {
        // around 10:00 UTC the sun is close to the meridian in Istanbul; Dec solstice max altitude = 90 - 41 - 23.4
        const noon = sunPosition(new Date("2026-12-21T10:03:00Z"), IST.lat, IST.lon);
        expect(Math.abs(noon.az)).toBeLessThan(3);
        expect(Math.abs(noon.alt - (90 - 41.01 - 23.44))).toBeLessThan(1);
    });
});

describe("moon", () => {
    test("full and new moon of January 2024", () => {
        expect(moonIllumination(new Date("2024-01-25T17:54:00Z")).fraction).toBeGreaterThan(0.99);
        expect(moonIllumination(new Date("2024-01-11T11:57:00Z")).fraction).toBeLessThan(0.01);
    });
    test("phase grows from new to full", () => {
        const p = moonIllumination(new Date("2024-01-18T03:53:00Z")); // first quarter
        expect(p.phase).toBeGreaterThan(0.2);
        expect(p.phase).toBeLessThan(0.3);
    });
});

describe("sky colours", () => {
    test("night is darker than day, twilight stages are named", () => {
        const lum = (c: number[]) => c[0] + c[1] + c[2];
        expect(lum(skyColors(-30).zenith)).toBeLessThan(lum(skyColors(40).zenith));
        expect(skyPhaseName(30)).toBe("day");
        expect(skyPhaseName(3)).toBe("golden hour");
        expect(skyPhaseName(-3)).toBe("civil twilight");
        expect(skyPhaseName(-9)).toBe("nautical twilight");
        expect(skyPhaseName(-15)).toBe("astronomical twilight");
        expect(skyPhaseName(-30)).toBe("night");
    });
    test("sunset horizon is warmer than its zenith", () => {
        const { zenith, horizon } = skyColors(0);
        expect(horizon[0]).toBeGreaterThan(zenith[0]);
    });
});

describe("footer", () => {
    test("long status wraps and the card grows", () => {
        const segs = ["state: zoomies", "zoomies!! 2 PRs merged in the last 24h", "10-day streak", "3 pushes · 0 merged PRs this week", "1296 contributions this year", "updated 18:14 UTC+3"];
        const lines = wrapSegments(segs, 894);
        expect(lines.length).toBe(2);
        for (const l of lines) expect(l.length * 7.3).toBeLessThan(894 - 32);
        expect(footerSvg(segs, 894, 190, "#fff").extra).toBe(16);
    });
    test("time stamp and plurals", () => {
        expect(updatedStamp(new Date("2026-12-19T15:14:00Z"), 180)).toBe("updated 18:14 UTC+3");
        expect(updatedStamp(new Date("2026-12-19T15:14:00Z"), 330)).toBe("updated 20:44 UTC+5:30");
        expect(plural(1, "push", "pushes")).toBe("1 push");
        expect(plural(2, "push", "pushes")).toBe("2 pushes");
    });
});

describe("moon drawing", () => {
    const { moonSvg } = require("../src/moon.ts");
    const litCells = (phase: number) => {
        const svg = moonSvg({ cx: 50, cy: 50, radius: 18, cell: 2, phase, fraction: (1 - Math.cos(2 * Math.PI * phase)) / 2, night: 1, shadow: "#151b33" }).join("");
        return (svg.match(/fill="#(efe9d2|d8d1b6|a69e83|958d74|fffbec|b9b39b)"/g) || []).length;
    };
    test("full moon is mostly lit, new moon is not", () => {
        expect(litCells(0.5)).toBeGreaterThan(220);
        expect(litCells(0.0)).toBeLessThan(5);
    });
    test("first quarter is lit on the right, last quarter on the left", () => {
        const svg = (p: number) => moonSvg({ cx: 50, cy: 50, radius: 18, cell: 2, phase: p, fraction: 0.5, night: 1, shadow: "#151b33" }).join("");
        const litX = (s: string) => [...s.matchAll(/<rect x="(\d+)"[^>]*fill="#(?:efe9d2|d8d1b6|a69e83|958d74|fffbec)"/g)].map((m) => Number(m[1]));
        const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
        expect(avg(litX(svg(0.25)))).toBeGreaterThan(50);
        expect(avg(litX(svg(0.75)))).toBeLessThan(50);
    });
    test("dark side and halo only at night", () => {
        const day = moonSvg({ cx: 50, cy: 50, radius: 18, cell: 2, phase: 0.25, fraction: 0.5, night: 0, shadow: "#4f86c4" }).join("");
        expect(day).not.toContain("radialGradient");
        expect(day).not.toContain("#4f86c4");
    });
});
