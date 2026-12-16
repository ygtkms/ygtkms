// Side-view pixel-art scene for the profile banner: a white cat with a real walk
// cycle that turns to face where it goes, eats, grooms, stretches and plays with a
// ball of yarn that rolls and unwinds. Pure SMIL, 3px cells, art lives in art.json.

import art from "./art.json" with { type: "json" };

export const CELL = 3;
const PAL: Record<string, string> = art.pal as Record<string, string>;
type Grid = string[];
type Pose = { frames: Grid[]; tails?: Grid[]; eye?: [number, number] };
const POSES = art.cat.poses as Record<string, Pose>;

const f3 = (n: number) => (Math.round(n * 10000) / 10000).toString();

// one <path> per colour: far fewer bytes than a rect per run
export function gridSvg(grid: Grid, x0: number, y0: number, cell = CELL, pal = PAL): string {
    const runs: Record<string, string[]> = {};
    for (let r = 0; r < grid.length; r++) {
        const row = grid[r];
        let c = 0;
        while (c < row.length) {
            const ch = row[c];
            if (ch !== " " && pal[ch]) {
                const s = c;
                while (c < row.length && row[c] === ch) c++;
                (runs[ch] ??= []).push(`M${x0 + s * cell} ${y0 + r * cell}h${(c - s) * cell}v${cell}h-${(c - s) * cell}z`);
            } else c++;
        }
    }
    return Object.entries(runs).map(([ch, d]) => `<path fill="${pal[ch]}" d="${d.join("")}"/>`).join("");
}

// frames that loop on their own short clock (walk cycle, tail sway, chewing)
function cycle(parts: string[], dur: number): string {
    const n = parts.length;
    if (n === 1) return parts[0];
    return parts.map((p, i) => {
        const kt: string[] = ["0"], v: string[] = [i === 0 ? "1" : "0"];
        if (i > 0) { kt.push(f3(i / n)); v.push("1"); }
        if (i < n - 1) { kt.push(f3((i + 1) / n)); v.push("0"); }
        kt.push("1"); v.push(v[v.length - 1]);
        return `<g opacity="${i === 0 ? 1 : 0}"><animate attributeName="opacity" values="${v.join(";")}" keyTimes="${kt.join(";")}" calcMode="discrete" dur="${dur}s" repeatCount="indefinite"/>${p}</g>`;
    }).join("");
}

// a real blink: the lid drops halfway, shuts, lifts halfway, opens
function blink(eye: [number, number], x0: number, y0: number, dur = 4.6, begin = 0): string {
    const [ex, ey] = eye;
    const cell = (cx: number, cy: number, ch: string) => `M${x0 + cx * CELL} ${y0 + cy * CELL}h${CELL}v${CELL}h-${CELL}z|${ch}`;
    const half = [cell(ex, ey, "k"), cell(ex + 1, ey, "k")];
    const shut = [cell(ex, ey - 1, "w"), cell(ex + 1, ey - 1, "w"), cell(ex, ey, "m"), cell(ex + 1, ey, "m"), cell(ex, ey + 1, "k"), cell(ex + 1, ey + 1, "k")];
    const toSvg = (cells: string[]) => {
        const by: Record<string, string> = {};
        for (const c of cells) { const [d, ch] = c.split("|"); by[ch] = (by[ch] ?? "") + d; }
        return Object.entries(by).map(([ch, d]) => `<path fill="${PAL[ch]}" d="${d}"/>`).join("");
    };
    const kt = "0;0.9;0.912;0.94;0.952;1";
    return `<g opacity="0"><animate attributeName="opacity" values="0;1;0;1;0;0" keyTimes="${kt}" calcMode="discrete" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>${toSvg(half)}</g>` +
        `<g opacity="0"><animate attributeName="opacity" values="0;0;1;0;0;0" keyTimes="${kt}" calcMode="discrete" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>${toSvg(shut)}</g>`;
}

const CAT_W = 48 * CELL;
const PIVOT = CAT_W / 2;

function poseSvg(name: string, y0: number, frameIdx?: number, extra = ""): string {
    const p = POSES[name];
    let out = "";
    if (p.tails) out += cycle(p.tails.map((t) => gridSvg(t, 0, y0)), 2.6);
    const frames = frameIdx === undefined ? p.frames : [p.frames[frameIdx]];
    const speed: Record<string, number> = { walk: 0.56, eat: 0.6, sit: 3.4, lick: 0.9 };
    out += cycle(frames.map((f) => gridSvg(f, 0, y0)), speed[name] ?? 1);
    if (p.eye && frameIdx === undefined && name !== "walk") out += blink(p.eye, 0, y0, name === "sit" ? 5.3 : 4.6);
    return out + extra;
}

// ---- master timeline -------------------------------------------------------
export type Seg = { t0: number; t1: number; pose: string; x0: number; x1: number; face: 1 | -1 };

function visible(segs: Seg[], test: (s: Seg) => boolean): { kt: string; v: string } {
    const kt: string[] = [], v: string[] = [];
    for (const s of segs) { kt.push(f3(s.t0)); v.push(test(s) ? "1" : "0"); }
    kt.push("1"); v.push(v[v.length - 1]);
    return { kt: kt.join(";"), v: v.join(";") };
}

export function catActor(segs: Seg[], dur: number, begin: number, y0: number, overlay = ""): string {
    // translate follows segment endpoints; facing flips are discrete
    const kt: string[] = [], xs: string[] = [];
    segs.forEach((s, i) => {
        if (i === 0) { kt.push(f3(s.t0)); xs.push(`${s.x0} 0`); }
        kt.push(f3(s.t1)); xs.push(`${s.x1} 0`);
    });
    const face = visible(segs, (s) => s.face === 1);
    const faceVals = face.v.split(";").map((b) => (b === "1" ? "1 1" : "-1 1")).join(";");
    const poseNames = [...new Set(segs.map((s) => s.pose))];
    const groups = poseNames.map((pn) => {
        const vis = visible(segs, (s) => s.pose === pn);
        const [base, idx] = pn.split(":");
        const startVisible = segs[0].pose === pn ? 1 : 0;
        return `<g opacity="${startVisible}"><animate attributeName="opacity" values="${vis.v}" keyTimes="${vis.kt}" calcMode="discrete" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>${poseSvg(base, y0, idx === undefined ? undefined : Number(idx))}</g>`;
    }).join("");
    const startFace = segs[0].face;
    return `<g transform="translate(${segs[0].x0},0)"><animateTransform attributeName="transform" type="translate" values="${xs.join(";")}" keyTimes="${kt.join(";")}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
        `<ellipse cx="${PIVOT}" cy="${y0 + 31 * CELL - 1}" rx="46" ry="4" fill="#000" opacity="0.35"/>` +
        `<g transform="translate(${PIVOT},0)"><g transform="scale(${startFace} 1)"><animateTransform attributeName="transform" type="scale" values="${faceVals}" keyTimes="${face.kt}" calcMode="discrete" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>` +
        `<g transform="translate(${-PIVOT},0)">${groups}${overlay}</g></g></g></g>`;
}

// a still cat in one pose (sick at home, sulking in the box)
export function catStill(pose: string, x: number, y0: number, extra = "", clipBelow?: number): string {
    const g = `<g transform="translate(${x},0)">${poseSvg(pose, y0)}${extra}</g>`;
    if (clipBelow === undefined) return g;
    return `<defs><clipPath id="inbox"><rect x="0" y="0" width="2000" height="${clipBelow}"/></clipPath></defs><g clip-path="url(#inbox)">${g}</g>`;
}

export function browSvg(y0: number, dx: number, dy: number): string {
    const d = (art.cat.brow as Array<[number, number, string]>).map(([x, y]) => `M${(x + dx) * CELL} ${y0 + (y + dy) * CELL}h${CELL}v${CELL}h-${CELL}z`).join("");
    return `<path fill="${PAL.k}" d="${d}"/>`;
}

// ---- yarn ------------------------------------------------------------------
const YARN_FRAMES = art.yarn.frames as Grid[];
const YARN_D = 17 * CELL;

export type Roll = { t0: number; t1: number; from: number; to: number };

export function yarnActor(rest: number, ground: number, rolls: Roll[], dur: number, begin: number, anchor: number): string {
    const y0 = ground - YARN_D;
    const ease = (s: number) => 1 - Math.pow(1 - s, 2.4);   // batted hard, slows on the floor
    // sample the whole loop: position and which rotation frame shows
    const samples: Array<{ t: number; x: number; frame: number }> = [];
    let angle = 0, x = rest;
    const push = (t: number, nx: number) => {
        angle += (nx - x) / (YARN_D / 2);
        x = nx;
        const fr = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
        samples.push({ t, x: nx, frame: fr });
    };
    samples.push({ t: 0, x: rest, frame: 0 });
    for (const r of rolls) {
        push(r.t0, r.from);
        const n = 22;
        for (let i = 1; i <= n; i++) push(r.t0 + (r.t1 - r.t0) * (i / n), r.from + (r.to - r.from) * ease(i / n));
    }
    if (samples[samples.length - 1].t < 1) samples.push({ t: 1, x, frame: samples[samples.length - 1].frame });
    const kt = samples.map((s) => f3(s.t)).join(";");
    const xs = samples.map((s) => `${s.x - rest} 0`).join(";");
    const frames = YARN_FRAMES.map((g, i) => {
        const v = samples.map((s) => (s.frame === i ? "1" : "0")).join(";");
        return `<g opacity="${i === 0 ? 1 : 0}"><animate attributeName="opacity" values="${v}" keyTimes="${kt}" calcMode="discrete" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>${gridSvg(g, rest, y0)}</g>`;
    }).join("");
    // unwound strand lying on the floor between the ball and its loose end
    const cx = (s: { x: number }) => s.x + YARN_D / 2;
    const sx = samples.map((s) => f3(Math.min(cx(s), anchor))).join(";");
    const sw = samples.map((s) => f3(Math.max(0, anchor - cx(s)))).join(";");
    const anim = (attr: string, vals: string) => `<animate attributeName="${attr}" values="${vals}" keyTimes="${kt}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>`;
    const w0 = Math.max(0, anchor - (rest + YARN_D / 2));
    const strand = `<rect x="${rest + YARN_D / 2}" y="${ground - 4}" width="${w0}" height="2" fill="${PAL.n}">${anim("x", sx)}${anim("width", sw)}</rect>` +
        `<rect x="${rest + YARN_D / 2}" y="${ground - 2}" width="${w0}" height="1" fill="${PAL.o}">${anim("x", sx)}${anim("width", sw)}</rect>`;
    const loose = `<path fill="${PAL.k}" d="M${anchor} ${ground - 6}h9v3h-9z"/><path fill="${PAL.n}" d="M${anchor + 3} ${ground - 5}h3v1h-3z"/>` +
        `<path fill="${PAL.n}" d="M${anchor + 6} ${ground - 9}h3v3h-3z"/><path fill="${PAL.k}" d="M${anchor + 9} ${ground - 12}h3v3h-3z"/>`;
    const shadow = `<ellipse cx="${rest + YARN_D / 2}" cy="${ground - 1}" rx="22" ry="3" fill="#000" opacity="0.35"><animateTransform attributeName="transform" type="translate" values="${xs}" keyTimes="${kt}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></ellipse>`;
    return strand + loose + shadow + `<g><animateTransform attributeName="transform" type="translate" values="${xs}" keyTimes="${kt}" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>${frames}</g>`;
}

export function yarnStill(rest: number, ground: number, anchor: number): string {
    return yarnActor(rest, ground, [], 10, 0, anchor);
}

// ---- props -----------------------------------------------------------------
const P = art.props as Record<string, Grid>;

export function bowlSvg(x: number, ground: number, empty: boolean): string {
    const g = empty ? P.BOWL_EMPTY : P.BOWL;
    return `<ellipse cx="${x + 33}" cy="${ground - 1}" rx="36" ry="3" fill="#000" opacity="0.35"/>` + gridSvg(g, x, ground - g.length * CELL);
}

export function boxSvg(x: number, ground: number): string {
    return `<ellipse cx="${x + 50}" cy="${ground - 1}" rx="52" ry="3" fill="#000" opacity="0.35"/>` + gridSvg(P.BOX, x, ground - P.BOX.length * CELL);
}

export function boxFrontSvg(x: number, ground: number): string {
    return gridSvg(P.BOX_FRONT, x, ground - P.BOX_FRONT.length * CELL);
}

export function curlSvg(x: number, ground: number): string {
    return `<ellipse cx="${x + 50}" cy="${ground - 1}" rx="50" ry="4" fill="#000" opacity="0.35"/>` + gridSvg(P.CURL, x, ground - P.CURL.length * CELL);
}

export function campfireSvg(x: number, ground: number): string {
    const base = P.FIRE_BASE;
    const by = ground - base.length * CELL;
    const fy = by - 7 * CELL; // flames start inside the log pile, logs drawn over them
    const flames = [P.FIRE_1, P.FIRE_2, P.FIRE_3, P.FIRE_2, P.FIRE_1, P.FIRE_3].map((g) => gridSvg(g, x, fy));
    const cx = x + 30;
    const glow = `<defs><radialGradient id="fireglow"><stop offset="0" stop-color="#fb923c" stop-opacity="0.55"/><stop offset="1" stop-color="#fb923c" stop-opacity="0"/></radialGradient></defs>` +
        `<ellipse cx="${cx}" cy="${ground}" rx="80" ry="10" fill="url(#fireglow)" opacity="0.6"><animate attributeName="opacity" values="0.6;0.85;0.5;0.75;0.6" dur="1.3s" repeatCount="indefinite"/></ellipse>` +
        `<ellipse cx="${cx}" cy="${ground - 22}" rx="40" ry="34" fill="url(#fireglow)" opacity="0.18"><animate attributeName="opacity" values="0.18;0.26;0.14;0.22;0.18" dur="1.3s" repeatCount="indefinite"/></ellipse>`;
    const embers = ([[cx - 6, "0s", 2.2], [cx + 4, "0.8s", 2.6], [cx - 1, "1.5s", 2.0]] as Array<[number, string, number]>).map(([ex, beg, d]) =>
        `<rect x="${ex}" y="${by - 20}" width="3" height="3" fill="#fde047" opacity="0"><animate attributeName="y" values="${by - 20};${by - 62}" dur="${d}s" begin="${beg}" repeatCount="indefinite"/>` +
        `<animate attributeName="x" values="${ex};${ex + 5};${ex - 3};${ex + 2}" dur="${d}s" begin="${beg}" repeatCount="indefinite"/>` +
        `<animate attributeName="opacity" values="0;1;0.8;0" keyTimes="0;0.15;0.6;1" dur="${d}s" begin="${beg}" repeatCount="indefinite"/></rect>`).join("");
    const smoke = `<rect x="${cx - 3}" y="${by - 34}" width="6" height="6" rx="3" fill="#6b7280" opacity="0"><animate attributeName="y" values="${by - 34};${by - 80}" dur="3s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.45;0" keyTimes="0;0.3;1" dur="3s" repeatCount="indefinite"/></rect>`;
    return glow + cycle(flames, 0.72) + gridSvg(base, x, by) + embers + smoke;
}
