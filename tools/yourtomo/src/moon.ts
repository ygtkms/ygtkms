// Pixel-art moon: real phase, the familiar near-side "face" (maria), a few
// bright craters, earthshine on the dark part and a soft halo at night.
//
// Coordinates are normalised to the disc: x to the right, y down, radius 1,
// north up as seen from the northern hemisphere.

type Feature = { x: number; y: number; rx: number; ry: number };

// the dark lava plains that make the "man in the moon"
const MARIA: Feature[] = [
    { x: -0.30, y: -0.34, rx: 0.28, ry: 0.24 }, // Imbrium
    { x: 0.17, y: -0.38, rx: 0.17, ry: 0.16 },  // Serenitatis
    { x: 0.30, y: -0.06, rx: 0.21, ry: 0.18 },  // Tranquillitatis
    { x: 0.68, y: -0.30, rx: 0.12, ry: 0.10 },  // Crisium
    { x: -0.62, y: 0.02, rx: 0.24, ry: 0.46 },  // Oceanus Procellarum
    { x: -0.15, y: 0.36, rx: 0.18, ry: 0.13 },  // Nubium
    { x: 0.55, y: 0.14, rx: 0.13, ry: 0.15 },   // Fecunditatis
    { x: 0.38, y: 0.34, rx: 0.09, ry: 0.08 },   // Nectaris
    { x: 0.00, y: -0.64, rx: 0.42, ry: 0.07 },  // Frigoris
];

// bright young craters: Tycho (with rays), Copernicus, Kepler, Aristarchus
const BRIGHT: Feature[] = [
    { x: -0.12, y: 0.70, rx: 0.07, ry: 0.07 },
    { x: -0.32, y: -0.04, rx: 0.07, ry: 0.07 },
    { x: -0.56, y: -0.02, rx: 0.05, ry: 0.05 },
    { x: -0.62, y: -0.30, rx: 0.05, ry: 0.05 },
];

const inside = (f: Feature, x: number, y: number) => ((x - f.x) / f.rx) ** 2 + ((y - f.y) / f.ry) ** 2 <= 1;

const LIT = "#efe9d2", LIMB = "#d8d1b6", MARE = "#a69e83", MARE_LIMB = "#958d74", CRATER = "#fffbec", TERMINATOR = "#b9b39b";

function surface(x: number, y: number): string {
    const r2 = x * x + y * y;
    if (BRIGHT.some((f) => inside(f, x, y))) return CRATER;
    // Tycho's rays: thin bright lines running out from it
    const tx = x + 0.12, ty = y - 0.70;
    const ang = Math.atan2(ty, tx), dist = Math.hypot(tx, ty);
    if (dist > 0.1 && dist < 0.55 && [-2.0, -1.4, -0.9, -2.6].some((a) => Math.abs(ang - a) < 0.07)) return LIT;
    const mare = MARIA.some((f) => inside(f, x, y));
    if (mare) return r2 > 0.8 ? MARE_LIMB : MARE;
    return r2 > 0.8 ? LIMB : LIT;
}

export interface MoonOpts {
    cx: number;
    cy: number;
    radius: number;      // px
    cell: number;        // pixel size, px
    phase: number;       // 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter
    fraction: number;    // illuminated fraction 0..1
    night: number;       // 0 bright day .. 1 full night: halo and earthshine only show at night
    shadow: string;      // colour of the unlit part (a darker, bluer tint of the sky)
}

export function moonSvg(o: MoonOpts): string[] {
    const out: string[] = [];
    const { cx, cy, radius: r, cell } = o;

    // halo: a soft radial glow, stronger the fuller the moon and the darker the sky
    const glow = o.night * (0.25 + 0.75 * o.fraction);
    if (glow > 0.05) {
        const id = `moonglow-${Math.round(cx)}-${Math.round(cy)}`;
        out.push(`<defs><radialGradient id="${id}"><stop offset="0.35" stop-color="#f6efd0" stop-opacity="${(0.32 * glow).toFixed(3)}"/>` +
            `<stop offset="0.6" stop-color="#f6efd0" stop-opacity="${(0.10 * glow).toFixed(3)}"/>` +
            `<stop offset="1" stop-color="#f6efd0" stop-opacity="0"/></radialGradient></defs>`);
        out.push(`<circle cx="${cx}" cy="${cy}" r="${(r * 2.8).toFixed(1)}" fill="url(#${id})"/>`);
    }

    // terminator: an ellipse whose half-width is |cos(2πp)|; waxing is lit on the right
    const k = Math.cos(2 * Math.PI * o.phase);
    const waxing = o.phase < 0.5;
    const shine = 0.35 * o.night; // earthshine on the dark side
    const cells: string[] = [];
    for (let py = -r; py < r; py += cell) {
        for (let px = -r; px < r; px += cell) {
            const x = (px + cell / 2) / r, y = (py + cell / 2) / r;
            if (x * x + y * y > 1) continue;
            const w = Math.sqrt(1 - y * y);
            const edge = waxing ? k * w : -k * w;      // x of the terminator on this row
            const lit = waxing ? x > edge : x < edge;
            const near = Math.abs(x - edge) < cell / r; // one pixel band along the terminator
            let fill: string;
            if (lit) fill = near && o.fraction > 0.12 && o.fraction < 0.9 ? TERMINATOR : surface(x, y);
            else if (o.night < 0.3) continue; // by day the unlit part blends into the sky
            else fill = MARIA.some((f) => inside(f, x, y)) && shine > 0.1 ? shade(o.shadow, 0.88) : o.shadow;
            cells.push(`<rect x="${cx + px}" y="${cy + py}" width="${cell}" height="${cell}" fill="${fill}"/>`);
        }
    }
    // in daylight the moon looks washed out against the blue
    const opacity = 0.55 + 0.45 * o.night;
    out.push(`<g opacity="${opacity.toFixed(2)}" shape-rendering="crispEdges">${cells.join("")}</g>`);
    return out;
}

function shade(hex: string, f: number): string {
    const c = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f));
    return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
