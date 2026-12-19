// Renders the banner scene: the cat lives a little life on a master timeline -
// scoots to its bowl, eats (head bobs), scoots to the yarn, bats it (paw +
// yarn rolls), then scoots home. State overrides:
//   hungry  -> camps at the empty bowl all day
//   grumpy  -> sulks in the cardboard box with angry brows
//   zoomies -> the whole routine at 2x with motion lines
//   sleeping-> curled up with Zzz (handled separately)
// Zero dependencies, pure SMIL. TypeScript port of render.py.
// (Also fixes a latent bug: the yarn ball was drawn at y=0 instead of ground level.)

import * as sprites from "./sprites.ts";
import { skyPhase } from "./state.ts";
import * as scene from "./scene.ts";
import { footerSvg } from "./label.ts";

const PX = 6;
const WIDTH = 894, HEIGHT = 190;
const GROUND_Y = 158;
const CAT_Y = GROUND_Y - 16 * PX;
const HOME_X = 70, YARN_X = 430, BOWL_X = 640;
const FIRE_X = 210, CAKE_X = 792, LEMONADE_X = BOWL_X + 76, TROPHY_X = 752, GRASS_X = 846;
const CAT_AT_BOWL = 500, CAT_AT_YARN = 320;
const INTRO_S = 7;

type Pal = Record<string, string>;

export const PALETTES: Record<string, Pal> = {
    dark: { bg: "#0d1117", body: "#e6edf3", accent: "#58a6ff", pink: "#ff9bce", ground: "#30363d", text: "#8b949e", heart: "#ff7b72", lid: "#0d1117", yarn: "#d2a8ff", collar: "#58a6ff", tag: "#39d353", fire: "#ffa657", ember: "#ff7b72", wood: "#8b5e34", moon: "#e3b341", star: "#e6edf3", gold: "#e3b341", pumpkin: "#f0823d", lemon: "#ffd33d", shades: "#24292f" },
    light: { bg: "#ffffff", body: "#1f2328", accent: "#0969da", pink: "#e8590c", ground: "#d0d7de", text: "#57606a", heart: "#cf222e", lid: "#ffffff", yarn: "#8250df", collar: "#0969da", tag: "#1a7f37", fire: "#e8590c", ember: "#cf222e", wood: "#9a6b3f", moon: "#b8860b", star: "#57606a", gold: "#bf8700", pumpkin: "#d97706", lemon: "#e3b341", shades: "#24292f" },
};

const STATE_TEMPO: Record<string, number> = { zoomies: 14, content: 32, overheat: 20, release: 20, sick: 44 };

let PAL_CURRENT: Pal = PALETTES.dark;

function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function rects(grid: string[], colors: Record<string, string>, x0: number, y0: number, scale = PX): string[] {
    const out: string[] = [];
    for (let r = 0; r < grid.length; r++) {
        const row = grid[r];
        let c = 0;
        while (c < row.length) {
            const ch = row[c];
            if (ch in colors) {
                const s = c;
                while (c < row.length && row[c] === ch) c++;
                out.push(`<rect x="${x0 + s * scale}" y="${y0 + r * scale}" width="${(c - s) * scale}" height="${scale}" fill="${colors[ch]}"/>`);
            } else {
                c++;
            }
        }
    }
    return out;
}

function pixels(coords: Array<[number, number]>, color: string, x0: number, y0: number, scale = PX): string[] {
    return coords.map(([cx, cy]) => `<rect x="${x0 + cx * scale}" y="${y0 + cy * scale}" width="${scale}" height="${scale}" fill="${color}"/>`);
}

function blink(pal: Pal, y0: number): string[] {
    const openR = pixels(sprites.SIT_EYES, pal.accent, 0, y0).join("");
    const lidR = pixels(sprites.SIT_EYES, pal.lid, 0, y0).join("");
    return [
        `<g><animate attributeName="opacity" values="1;0;1" keyTimes="0;0.96;1" calcMode="discrete" dur="4.2s" repeatCount="indefinite"/>${openR}</g>`,
        `<g opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.96;1" calcMode="discrete" dur="4.2s" repeatCount="indefinite"/>${lidR}</g>`,
    ];
}

function tailWag(pal: Pal, y0: number, dur = "1.4s"): string[] {
    const a = pixels(sprites.TAIL_A, pal.body, 0, y0).join("");
    const b = pixels(sprites.TAIL_B, pal.body, 0, y0).join("");
    return [
        `<g><animate attributeName="opacity" values="1;0;1" keyTimes="0;0.5;1" calcMode="discrete" dur="${dur}" repeatCount="indefinite"/>${a}</g>`,
        `<g opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.5;1" calcMode="discrete" dur="${dur}" repeatCount="indefinite"/>${b}</g>`,
    ];
}

function headGroup(state: string, pal: Pal, colors: Record<string, string>, y0: number, masterDur: number, eatWindow?: [number, number], begin = 0): string[] {
    const [h0, h1] = sprites.SIT_HEAD_ROWS;
    const head: string[] = [];
    if (eatWindow) {
        const [w0, w1] = eatWindow;
        const step = (w1 - w0) / 6.0;
        const times = [0.0, w0, w0 + step, w0 + 2 * step, w0 + 3 * step, w0 + 4 * step, w0 + 5 * step, w1, 1.0].map((t) => Math.min(Math.max(t, 0), 1));
        const vals = ["0 0", "0 0", "0 8", "0 0", "0 8", "0 0", "0 8", "0 0", "0 0"];
        const kt = times.map((t) => t.toFixed(3)).join(";");
        head.push(`<g><animateTransform attributeName="transform" type="translate" values="${vals.join(";")}" keyTimes="${kt}" dur="${masterDur}s" begin="${begin}s" repeatCount="indefinite"/>`);
    } else {
        head.push("<g>");
    }
    head.push(...rects(sprites.SIT_FRONT.slice(h0, h1 + 1), colors, 0, y0));
    head.push(...pixels(sprites.SIT_INNER_EARS, PAL_CURRENT.pink, 0, y0));
    head.push(...pixels(sprites.SIT_WHISKERS, pal.body, 0, y0));
    head.push(...blink(pal, y0));
    if (state === "grumpy") head.push(...pixels(sprites.SIT_BROWS, pal.accent, 0, y0));
    head.push("</g>");
    return head;
}

function bodyGroup(pal: Pal, colors: Record<string, string>, y0: number, masterDur: number, batWindow?: [number, number], wag = "1.4s", begin = 0): string[] {
    const [b0, b1] = sprites.SIT_BODY_ROWS;
    const body = rects(sprites.SIT_FRONT.slice(b0, b1 + 1), colors, 0, y0 + b0 * PX);
    body.push(...pixels(sprites.SIT_COLLAR_BAND, PAL_CURRENT.collar, 0, y0));
    body.push(...pixels(sprites.SIT_COLLAR_TAG, PAL_CURRENT.tag, 0, y0));
    body.push(...tailWag(pal, y0, wag));
    if (batWindow) {
        const [w0, w1] = batWindow;
        const mid = (w0 + w1) / 2.0;
        const tucked = pixels(sprites.PAW_TUCKED, pal.body, 0, y0).join("");
        const out = pixels(sprites.PAW_EXTENDED, pal.body, 0, y0).join("");
        const kt = `0;${w0.toFixed(3)};${mid.toFixed(3)};${w1.toFixed(3)};1`;
        body.push(`<g><animate attributeName="opacity" values="1;1;0;0;1" keyTimes="${kt}" calcMode="discrete" dur="${masterDur}s" begin="${begin}s" repeatCount="indefinite"/>${tucked}</g>`);
        body.push(`<g opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="${kt}" calcMode="discrete" dur="${masterDur}s" begin="${begin}s" repeatCount="indefinite"/>${out}</g>`);
    }
    return body;
}

function hearts(pal: Pal): string[] {
    const out: string[] = [];
    for (const [bx, by, beg] of [[14, -2, "0.4s"], [17, -4, "1.9s"]] as Array<[number, number, string]>) {
        const cells = rects(sprites.HEART, { h: pal.heart }, bx * PX, by * PX, 3).join("");
        out.push(`<g opacity="0"><animateTransform attributeName="transform" type="translate" values="0 0;6 -22" dur="2.6s" begin="${beg}" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.2;0.7;1" dur="2.6s" begin="${beg}" repeatCount="indefinite"/>${cells}</g>`);
    }
    return out;
}

function yarnProp(pal: Pal, masterDur: number, batWindow?: [number, number], begin = 0): string[] {
    const y0 = GROUND_Y - 6 * PX;
    const cells = rects(sprites.YARN, { h: pal.yarn }, 0, y0);
    if (batWindow) {
        const [w0, w1] = batWindow;
        const kt = `0;${w0.toFixed(3)};${(w0 + 0.03).toFixed(3)};${w1.toFixed(3)};${Math.min(w1 + 0.08, 0.99).toFixed(3)};1`;
        const vals = "0 0;0 0;52 -10;52 0;52 0;0 0";
        return [`<g><animateTransform attributeName="transform" type="translate" values="${vals}" keyTimes="${kt}" dur="${masterDur}s" begin="${begin}s" repeatCount="indefinite"/>${cells.join("")}</g>`];
    }
    return cells;
}

function props(pal: Pal, colors: Record<string, string>, state: string, masterDur?: number, batWindow?: [number, number], begin = 0): string[] {
    const parts: string[] = [];
    parts.push(`<rect x="${HOME_X - 16}" y="${GROUND_Y - 40}" width="80" height="40" fill="none" stroke="${pal.ground}" stroke-width="2"/>`);
    parts.push(`<line x1="${HOME_X - 16}" y1="${GROUND_Y - 40}" x2="${HOME_X + 24}" y2="${GROUND_Y - 52}" stroke="${pal.ground}" stroke-width="2"/>`);
    if (masterDur && batWindow) {
        parts.push(`<g transform="translate(${YARN_X},0)">` + yarnProp(pal, masterDur, batWindow, begin).join("") + "</g>");
    } else {
        parts.push(`<g transform="translate(${YARN_X},0)">` + yarnProp(pal, 1, undefined).join("") + "</g>");
    }
    const bowlColor = state === "hungry" ? pal.ground : pal.body;
    parts.push(...rects(sprites.BOWL, { X: bowlColor }, BOWL_X, GROUND_Y - 5 * PX));
    if (state !== "hungry") {
        parts.push(`<rect x="${BOWL_X + 4 * PX}" y="${GROUND_Y - 5 * PX}" width="${PX}" height="${PX}" fill="${pal.pink}"/>`);
        parts.push(`<rect x="${BOWL_X + 6 * PX}" y="${GROUND_Y - 5 * PX}" width="${PX}" height="${PX}" fill="${pal.pink}"/>`);
    }
    return parts;
}

function zzz(pal: Pal): string[] {
    const out: string[] = [];
    for (const [dx, size, beg] of [[0, 12, "0s"], [14, 15, "1s"], [30, 18, "2s"]] as Array<[number, number, string]>) {
        out.push(`<text x="${170 + dx}" y="80" font-family="monospace" font-size="${size}" fill="${pal.accent}" opacity="0">z<animateTransform attributeName="transform" type="translate" values="0 0;8 -26" dur="3s" begin="${beg}" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.25;0.75;1" dur="3s" begin="${beg}" repeatCount="indefinite"/></text>`);
    }
    return out;
}

function sleepingCat(pal: Pal, colors: Record<string, string>, topLang = ""): string[] {
    void colors;
    const parts = [scene.boxSvg(8, GROUND_Y), scene.yarnStill(430, GROUND_Y, 512), scene.bowlSvg(BOWL_X, GROUND_Y, false), scene.curlSvg(112, GROUND_Y)];
    parts.push(...zzz(pal));
    if (topLang) {
        parts.push(`<text x="215" y="52" font-family="monospace" font-style="italic" font-size="12" fill="${pal.text}">dreaming in ${esc(topLang)}</text>`);
    }
    return parts;
}

function welcome(pal: Pal, greeting: string): string[] {
    const dur = INTRO_S;
    const fade = "0;0;1;1;0;0";
    const kt = "0;0.07;0.14;0.85;0.96;1";
    const out: string[] = [
        `<g opacity="0"><animate attributeName="opacity" values="${fade}" keyTimes="${kt}" dur="${dur}s" repeatCount="1" fill="freeze"/>`,
    ];
    out.push(`<rect x="60" y="12" width="380" height="46" rx="10" fill="${pal.ground}"/>`);
    out.push(`<polygon points="110,58 130,58 118,74" fill="${pal.ground}"/>`);
    out.push(`<text x="76" y="31" font-family="monospace" font-size="13" fill="${pal.body}">${esc(greeting)}</text>`);
    out.push(`<text x="76" y="48" font-family="monospace" font-size="12" fill="${pal.text}">scroll down for projects + contact</text>`);
    out.push(`<polygon points="230,66 246,66 238,78" fill="${pal.accent}"><animateTransform attributeName="transform" type="translate" values="0 0;0 6;0 0" dur="0.8s" repeatCount="indefinite"/></polygon>`);
    out.push("</g>");
    return out;
}

// guide mode: rotating hint bubbles, top-right, one at a time on a loop.
// (pre-baked rotation - the svg cannot see where the visitor actually is)
function guideBubbles(pal: Pal, contact = "", workingOn = ""): string[] {
    const hints: string[] = [];
    if (workingOn) hints.push(`working on ${workingOn}`);
    hints.push("featured projects ↓", "live stats + graphs ↓");
    if (contact) hints.push(`say hi: ${contact}`);
    const dur = 18, slot = dur / hints.length;
    const out: string[] = [];
    hints.forEach((hint, i) => {
        const w = hint.length * 7.6 + 22;
        const x = WIDTH - 16 - w;
        const t0 = (i * slot) / dur, t1 = (i * slot + slot - 1.2) / dur;
        const kt = `0;${t0.toFixed(3)};${(t0 + 0.04).toFixed(3)};${t1.toFixed(3)};${Math.min(t1 + 0.04, 0.99).toFixed(3)};1`;
        const vals = `0;0;1;1;0;0`;
        out.push(`<g opacity="0"><animate attributeName="opacity" values="${vals}" keyTimes="${kt}" dur="${dur}s" begin="${INTRO_S - 2}s" repeatCount="indefinite"/>` +
            `<rect x="${x}" y="14" width="${w}" height="30" rx="9" fill="${pal.ground}"/>` +
            `<polygon points="${x + 26},44 ${x + 44},44 ${x + 33},54" fill="${pal.ground}"/>` +
            `<text x="${x + 11}" y="33" font-family="monospace" font-size="12" fill="${pal.body}">${esc(hint)}</text>` +
            `</g>`);
    });
    return out;
}

// day/night sky by the owner's local hour: tint overlay, stars + moon at night.
// drawn first (behind everything); all animation pre-baked SMIL.
function sky(pal: Pal, phase: string, dark: boolean): string[] {
    const out: string[] = [];
    if (phase === "dawn") out.push(`<rect width="${WIDTH}" height="${GROUND_Y}" fill="${dark ? "#f77825" : "#ffd8a8"}" opacity="${dark ? 0.10 : 0.35}"/>`);
    if (phase === "dusk") out.push(`<rect width="${WIDTH}" height="${GROUND_Y}" fill="#f77825" opacity="${dark ? 0.10 : 0.25}"/>`);
    if (phase === "night") {
        out.push(`<rect width="${WIDTH}" height="${GROUND_Y}" fill="${dark ? "#02060f" : "#0d1117"}" opacity="${dark ? 0.4 : 0.12}"/>`);
        out.push(...rects(sprites.MOON, { m: pal.moon }, 24, 16, 3));
        // twinkling stars, kept below the speech-bubble band
        const spots: Array<[number, number, string]> = [[120, 72, "0s"], [260, 88, "0.7s"], [400, 70, "1.3s"], [520, 86, "0.4s"], [700, 72, "1.7s"], [820, 90, "1s"]];
        for (const [sx, sy, beg] of spots) {
            out.push(`<rect x="${sx}" y="${sy}" width="3" height="3" fill="${pal.star}"><animate attributeName="opacity" values="1;0.2;1" dur="2.2s" begin="${beg}" repeatCount="indefinite"/></rect>`);
        }
    }
    return out;
}

// streak campfire: two-frame flame flicker + a rising smoke puff.
// shown when the owner has a 3+ day contribution streak.
function fireProp(pal: Pal): string[] {
    const y0 = GROUND_Y - 8 * 3;
    const colorsA = { f: pal.ember, F: pal.fire, w: pal.wood };
    const a = rects(sprites.FIRE_A, colorsA, FIRE_X, y0, 3).join("");
    const b = rects(sprites.FIRE_B, colorsA, FIRE_X, y0, 3).join("");
    return [
        `<g><animate attributeName="opacity" values="1;0;1" keyTimes="0;0.5;1" calcMode="discrete" dur="0.7s" repeatCount="indefinite"/>${a}</g>`,
        `<g opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.5;1" calcMode="discrete" dur="0.7s" repeatCount="indefinite"/>${b}</g>`,
        `<rect x="${FIRE_X + 12}" y="${y0 - 8}" width="4" height="4" rx="2" fill="${pal.ground}" opacity="0"><animate attributeName="y" values="${y0 - 8};${y0 - 40}" dur="2s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.7;0" keyTimes="0;0.3;1" dur="2s" repeatCount="indefinite"/></rect>`,
    ];
}

// github-iversary cake with a flickering candle (shown on the account's birthday)
function cakeProp(pal: Pal): string[] {
    const y0 = GROUND_Y - 7 * 3;
    const parts = rects(sprites.CAKE, { k: pal.body, p: pal.pink, c: pal.accent }, CAKE_X, y0, 3);
    const [fx, fy] = sprites.CAKE_FLAME[0];
    parts.push(`<rect x="${CAKE_X + fx * 3 - 1}" y="${y0 + fy * 3}" width="5" height="5" fill="${pal.fire}"><animate attributeName="opacity" values="1;0.4;1" dur="0.6s" repeatCount="indefinite"/></rect>`);
    return parts;
}

// v1.2: star/follower milestone confetti - colored pixels drifting from the top
function confettiProp(pal: Pal): string[] {
    const cols = [pal.accent, pal.pink, pal.heart, pal.tag, pal.yarn, pal.gold];
    const out: string[] = [];
    for (let i = 0; i < 10; i++) {
        const x = 60 + i * 82, beg = (i * 0.35).toFixed(2) + "s", col = cols[i % cols.length];
        out.push(`<rect x="${x}" y="-6" width="5" height="5" fill="${col}" opacity="0"><animate attributeName="y" values="-6;${GROUND_Y - 10}" dur="3.2s" begin="${beg}" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.8;1" dur="3.2s" begin="${beg}" repeatCount="indefinite"/></rect>`);
    }
    return out;
}

// v1.2: nye fireworks - three expanding/fading bursts in the sky band
function fireworksProp(pal: Pal): string[] {
    const bursts: Array<[number, number, string, string]> = [[180, 40, pal.heart, "0s"], [450, 30, pal.accent, "1.1s"], [720, 45, pal.gold, "2.2s"]];
    const out: string[] = [];
    for (const [bx, by, col, beg] of bursts) {
        const dots: string[] = [];
        const dirs: Array<[number, number]> = [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, -10], [10, -10], [-10, 10]];
        for (const [dx, dy] of dirs) {
            dots.push(`<rect x="${bx}" y="${by}" width="3" height="3" fill="${col}"><animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy}" dur="1.6s" begin="${beg}" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.25;1" dur="1.6s" begin="${beg}" repeatCount="indefinite"/></rect>`);
        }
        out.push(...dots);
    }
    return out;
}

// v1.2: touch-grass sign for extreme streaks (21+ days)
function signProp(pal: Pal): string[] {
    const x = 290, y = GROUND_Y - 26;
    return [
        `<rect x="${x + 18}" y="${y + 12}" width="4" height="22" fill="${pal.wood}"/>`,
        `<rect x="${x}" y="${y}" width="86" height="16" rx="3" fill="${pal.ground}"/>`,
        `<text x="${x + 43}" y="${y + 11}" font-family="monospace" font-size="9" fill="${pal.body}" text-anchor="middle">touch grass</text>`,
    ];
}

// ---- side-view scene (vendored rewrite) ----
const C = scene.CELL;
const CAT_TOP = GROUND_Y - 31 * C;
const BOX_X = 8, HOME = 96, BOWL_STOP = 520, YARN_REST = 430, YARN_ANCHOR = 512;
const YR = 468, YL = 213;           // where the cat stands to bat the yarn left / right
const YARN_LEFT = 350;              // where the yarn ends up after the first bat

function S(t0: number, t1: number, pose: string, x0: number, x1: number, face: 1 | -1): scene.Seg {
    return { t0, t1, pose, x0, x1, face };
}

// the cat's day: out to the bowl, a wash, a game with the yarn, home for a stretch and a sit
const ROUTINE: scene.Seg[] = [
    S(0.00, 0.02, "stand", HOME, HOME, 1),
    S(0.02, 0.12, "walk", HOME, BOWL_STOP, 1),
    S(0.12, 0.30, "eat", BOWL_STOP, BOWL_STOP, 1),
    S(0.30, 0.33, "stand", BOWL_STOP, BOWL_STOP, 1),
    S(0.33, 0.35, "sit", BOWL_STOP, BOWL_STOP, 1),
    S(0.35, 0.40, "lick", BOWL_STOP, BOWL_STOP, 1),
    S(0.40, 0.41, "stand", BOWL_STOP, BOWL_STOP, 1),
    S(0.41, 0.43, "walk", BOWL_STOP, YR, -1),
    S(0.43, 0.45, "bat:0", YR, YR, -1),
    S(0.45, 0.46, "bat:1", YR, YR, -1),
    S(0.46, 0.47, "bat:2", YR, YR, -1),
    S(0.47, 0.50, "stand", YR, YR, -1),
    S(0.50, 0.55, "walk", YR, YL, -1),
    S(0.55, 0.56, "stand", YL, YL, 1),
    S(0.56, 0.57, "bat:0", YL, YL, 1),
    S(0.57, 0.58, "bat:1", YL, YL, 1),
    S(0.58, 0.59, "bat:2", YL, YL, 1),
    S(0.59, 0.64, "stand", YL, YL, 1),
    S(0.64, 0.68, "walk", YL, HOME, -1),
    S(0.68, 0.69, "stand", HOME, HOME, 1),
    S(0.69, 0.75, "stretch", HOME, HOME, 1),
    S(0.75, 0.76, "stand", HOME, HOME, 1),
    S(0.76, 0.86, "sit", HOME, HOME, 1),
    S(0.86, 0.91, "lick", HOME, HOME, 1),
    S(0.91, 1.00, "sit", HOME, HOME, 1),
];
const ROLLS: scene.Roll[] = [
    { t0: 0.46, t1: 0.51, from: YARN_REST, to: YARN_LEFT },
    { t0: 0.58, t1: 0.63, from: YARN_LEFT, to: YARN_REST },
];
const HUNGRY: scene.Seg[] = [
    S(0.00, 0.55, "eat", BOWL_STOP, BOWL_STOP, 1),
    S(0.55, 0.62, "stand", BOWL_STOP, BOWL_STOP, 1),
    S(0.62, 1.00, "sit", BOWL_STOP, BOWL_STOP, 1),
];
const ROUTINE_TEMPO: Record<string, number> = { zoomies: 20, content: 44, overheat: 30, release: 30 };

function sceneProps(state: string, dur: number, begin: number, playing: boolean): string[] {
    const parts: string[] = [scene.boxSvg(BOX_X, GROUND_Y)];
    parts.push(playing ? scene.yarnActor(YARN_REST, GROUND_Y, ROLLS, dur, begin, YARN_ANCHOR) : scene.yarnStill(YARN_REST, GROUND_Y, YARN_ANCHOR));
    parts.push(scene.bowlSvg(BOWL_X, GROUND_Y, state === "hungry"));
    return parts;
}

function routineCat(state: string, pal: Pal, _colors: Record<string, string>, weekendShades = false): string[] {
    void weekendShades;
    if (state === "sick") {
        const cat = [scene.catStill("sit", HOME, CAT_TOP)];
        cat.push(...rects(sprites.THERMOMETER, { w: pal.body, r: pal.heart }, HOME + 120, GROUND_Y - 7 * 3, 3));
        return cat;
    }
    if (state === "hungry") {
        return [scene.catActor(HUNGRY, 16, 0, CAT_TOP)];
    }
    if (state === "grumpy") {
        // sulking inside the box: only the head and shoulders show over the front flap
        const sunk = CAT_TOP + 12;
        return [scene.catStill("sit", BOX_X - 26, sunk, scene.browSvg(sunk, -3, -1), GROUND_Y - 6), scene.boxFrontSvg(BOX_X + 1, GROUND_Y)];
    }
    const dur = ROUTINE_TEMPO[state] ?? 44;
    const overlay: string[] = [];
    if (state === "overheat") {
        ([[66, "0s"], [84, "0.5s"], [102, "1s"]] as Array<[number, string]>).forEach(([sx, beg]) => {
            overlay.push(`<rect x="${sx}" y="${CAT_TOP - 4}" width="6" height="6" rx="3" fill="${pal.ground}" opacity="0"><animate attributeName="y" values="${CAT_TOP - 4};${CAT_TOP - 40}" dur="1.6s" begin="${beg}" repeatCount="indefinite"/><animate attributeName="opacity" values="0;0.9;0" keyTimes="0;0.3;1" dur="1.6s" begin="${beg}" repeatCount="indefinite"/></rect>`);
        });
    }
    const cat = [scene.catActor(ROUTINE, dur, INTRO_S, CAT_TOP, overlay.join(""))];
    if (state === "release") cat.push(...rects(sprites.TROPHY, { y: pal.gold }, TROPHY_X, GROUND_Y - 8 * 3, 3));
    return cat;
}

export interface SceneOpts {
    workingOn?: string;   // repo name for the rotating "working on X" bubble
    streakDays?: number;  // >= 3 lights the campfire
    birthday?: boolean;   // account's github-iversary: cake with candle
    hour?: number;        // owner-local hour 0-23, drives the sky phase
    bodyOverride?: string;
    accent?: string;      // "#rrggbb" brand color override (accent + collar)
    weekend?: boolean;    // owner-local Sat/Sun: shades + lemonade for happy states
    topLang?: string;     // sleeping cat dreams in this language
    seasonal?: string;    // "pumpkin" | "nye" | ""
    touchGrass?: boolean; // streak >= 21: the sign appears
    confetti?: boolean;   // star/follower milestone this run
    labelExtra?: string[]; // extra " · "-joined caption-strip segments
    updated?: string;      // e.g. "updated 00:56 UTC+3", when this card was drawn
}

export function tidyCaption(state: string, caption: string): string {
    return caption.startsWith(state + " - ") ? caption.slice(state.length + 3) : caption;
}

export function buildSvg(state: string, caption: string, palette = "dark", greeting = "hey! welcome to my corner", contact = "", attribution = true, opts: SceneOpts = {}): string {
    const pal: Pal = { ...PALETTES[palette] };
    PAL_CURRENT = pal;
    if (opts.bodyOverride) pal.body = opts.bodyOverride;
    if (opts.accent && /^#[0-9a-f]{6}$/i.test(opts.accent)) {
        pal.accent = opts.accent;
        pal.collar = opts.accent;
    }
    if (state === "overheat") pal.body = "#ff7b72";
    const colors = { X: pal.body, p: pal.pink };
    const parts = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="github pet: ${esc(state)}">`,
        `<title>github pet - ${esc(state)}</title>`,
        `<rect width="${WIDTH}" height="${HEIGHT}" fill="${pal.bg}"/>`,
        ...sky(pal, skyPhase(opts.hour ?? 12), palette === "dark"),
        `<line x1="0" y1="${GROUND_Y}" x2="${WIDTH}" y2="${GROUND_Y}" stroke="${pal.ground}" stroke-width="2" stroke-dasharray="8 8"/>`,
    ];
    if ((opts.streakDays ?? 0) >= 3) parts.push(scene.campfireSvg(FIRE_X + 50, GROUND_Y));
    if (opts.touchGrass) parts.push(...signProp(pal));
    if (opts.birthday) parts.push(...cakeProp(pal));
    parts.push(...rects(sprites.CAT_GRASS, { g: pal.tag, r: pal.wood, p: pal.wood }, GRASS_X, GROUND_Y - sprites.CAT_GRASS.length * 3, 3));
    if (opts.seasonal === "pumpkin") parts.push(...rects(sprites.PUMPKIN, { o: pal.pumpkin, g: pal.tag }, 150, GROUND_Y - 7 * 3, 3));
    if (opts.seasonal === "nye") parts.push(...fireworksProp(pal));
    const shadesOn = !!opts.weekend && ["content", "zoomies", "release"].includes(state);
    if (opts.weekend && state !== "sleeping" && state !== "hibernating") {
        parts.push(...rects(sprites.LEMONADE, { y: pal.lemon, s: pal.pink, l: pal.lemon, w: pal.body }, LEMONADE_X, GROUND_Y - sprites.LEMONADE.length * 3, 3));
    }
    if (state === "sleeping" || state === "hibernating") {
        parts.push(...sleepingCat(pal, colors, opts.topLang ?? ""));
    } else {
        const playing = !["sick", "hungry", "grumpy"].includes(state);
        const dur = ROUTINE_TEMPO[state] ?? 44;
        parts.push(...sceneProps(state, dur, INTRO_S, playing));
        parts.push(...routineCat(state, pal, colors, shadesOn));
        parts.push(...welcome(pal, greeting));
        parts.push(...guideBubbles(pal, contact, opts.workingOn ?? ""));
    }
    if (opts.confetti) parts.push(...confettiProp(pal));
    const segs = [`state: ${state}`, tidyCaption(state, caption)];
    if ((opts.streakDays ?? 0) >= 3) segs.push(`${opts.streakDays}-day streak`);
    if (opts.birthday) segs.push("it is my github birthday!!");
    if (opts.labelExtra && opts.labelExtra.length) segs.push(...opts.labelExtra);
    segs.push(opts.updated || "updated every 6h");
    if (attribution) segs.push("github-pet by prsdx");
    const footer = footerSvg(segs, WIDTH, HEIGHT, pal.text);
    parts.push(footer.svg);
    const totalH = HEIGHT + footer.extra;
    parts[0] = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${totalH}" viewBox="0 0 ${WIDTH} ${totalH}" role="img" aria-label="github pet: ${esc(state)}">`;
    parts[2] = `<rect width="${WIDTH}" height="${totalH}" fill="${pal.bg}"/>`;
    parts.push("</svg>");
    return parts.join("\n");
}