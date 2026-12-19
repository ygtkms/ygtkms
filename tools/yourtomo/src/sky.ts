// Sky engine: colours the scene from where the sun and moon really are over the
// owner's city at the moment the card is drawn.
//
// Sun and moon positions use the low-precision formulas popularised by the
// suncalc library (good to well under a degree, plenty for a 894 px card).
// The sky itself is a vertical gradient keyed to the sun's altitude, drawn in
// 6 px bands so it stays in the same pixel-art style as the sprites:
//   day (sun > 8°)          blue overhead, pale near the horizon
//   golden hour (0..8°)     horizon warms to yellow and orange
//   civil twilight (0..-6°) orange, pink and violet low down, first stars
//   nautical (-6..-12°)     deep blue, most stars out
//   astronomical (< -12°)   near-black navy, full star field
// The moon is drawn where it stands in the sky, with its real phase.

const RAD = Math.PI / 180;
const DAY_MS = 86400000;
const J1970 = 2440588, J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;

const toDays = (d: Date) => d.getTime() / DAY_MS - 0.5 + J1970 - J2000;
const rightAscension = (l: number, b: number) => Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY), Math.cos(l));
const declination = (l: number, b: number) => Math.asin(Math.sin(b) * Math.cos(OBLIQUITY) + Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l));
const azimuth = (h: number, phi: number, dec: number) => Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
const altitude = (h: number, phi: number, dec: number) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(h));
const siderealTime = (d: number, lw: number) => RAD * (280.16 + 360.9856235 * d) - lw;

function sunCoords(d: number) {
    const m = RAD * (357.5291 + 0.98560028 * d);
    const c = RAD * (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m));
    const l = m + c + RAD * 102.9372 + Math.PI;
    return { dec: declination(l, 0), ra: rightAscension(l, 0) };
}

function moonCoords(d: number) {
    const L = RAD * (218.316 + 13.176396 * d);
    const M = RAD * (134.963 + 13.064993 * d);
    const F = RAD * (93.272 + 13.22935 * d);
    const l = L + RAD * 6.289 * Math.sin(M);
    const b = RAD * 5.128 * Math.sin(F);
    return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) };
}

export interface Body { alt: number; az: number } // degrees; az 0 = south, positive towards west

export function sunPosition(date: Date, lat: number, lon: number): Body {
    const d = toDays(date), phi = RAD * lat, lw = RAD * -lon;
    const c = sunCoords(d);
    const h = siderealTime(d, lw) - c.ra;
    return { alt: altitude(h, phi, c.dec) / RAD, az: azimuth(h, phi, c.dec) / RAD };
}

export function moonPosition(date: Date, lat: number, lon: number): Body {
    const d = toDays(date), phi = RAD * lat, lw = RAD * -lon;
    const c = moonCoords(d);
    const h = siderealTime(d, lw) - c.ra;
    return { alt: altitude(h, phi, c.dec) / RAD, az: azimuth(h, phi, c.dec) / RAD };
}

// fraction lit 0..1, phase 0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter
export function moonIllumination(date: Date): { fraction: number; phase: number } {
    const d = toDays(date);
    const s = sunCoords(d), m = moonCoords(d), sdist = 149598000;
    const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
    const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
    const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra),
        Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    return { fraction: (1 + Math.cos(inc)) / 2, phase: 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / Math.PI };
}

// ---- colour ----------------------------------------------------------------

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// sun altitude -> [zenith, mid sky, horizon]
const KEYS: Array<[number, string, string, string]> = [
    [-90, "#03050c", "#05081a", "#080c22"],
    [-18, "#03050c", "#05081a", "#080c22"],
    [-12, "#050a1e", "#0b1432", "#162146"],
    [-8, "#0a1430", "#1a2550", "#3b2f62"],
    [-4, "#13234f", "#3a3a78", "#b0507a"],
    [-1, "#1d3a74", "#6a5a9a", "#f07a52"],
    [1, "#2a4f8e", "#8a7cb0", "#ff9a4a"],
    [4, "#3566a8", "#7fa3d0", "#ffc070"],
    [10, "#3a77c2", "#79b0e2", "#cfe3f2"],
    [25, "#2f78d0", "#6aaee8", "#b7dcf5"],
    [90, "#2a72d0", "#5ea8ea", "#a9d6f6"],
];

export function skyColors(sunAlt: number): { zenith: RGB; mid: RGB; horizon: RGB } {
    let i = 1;
    while (i < KEYS.length - 1 && sunAlt > KEYS[i][0]) i++;
    const [a0, z0, m0, h0] = KEYS[i - 1], [a1, z1, m1, h1] = KEYS[i];
    const t = Math.max(0, Math.min(1, (sunAlt - a0) / (a1 - a0)));
    return { zenith: mix(hex(z0), hex(z1), t), mid: mix(hex(m0), hex(m1), t), horizon: mix(hex(h0), hex(h1), t) };
}

// twilight name, for the footer and tests
export function skyPhaseName(sunAlt: number): string {
    if (sunAlt >= 8) return "day";
    if (sunAlt >= 0) return "golden hour";
    if (sunAlt >= -6) return "civil twilight";
    if (sunAlt >= -12) return "nautical twilight";
    if (sunAlt >= -18) return "astronomical twilight";
    return "night";
}

// ---- drawing ---------------------------------------------------------------

export interface SkyOpts {
    width: number;
    horizonY: number;   // ground line
    band?: number;      // band height in px
    light?: boolean;    // light theme: a touch brighter so it sits better on a white page
    lat: number;
    lon: number;
}

// deterministic star field (same stars every run, like a real sky)
function stars(width: number, top: number, bottom: number, n: number): Array<[number, number, number]> {
    let seed = 1234567;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const out: Array<[number, number, number]> = [];
    for (let i = 0; i < n; i++) out.push([Math.floor(rnd() * width / 3) * 3, top + Math.floor(rnd() * (bottom - top) / 3) * 3, rnd()]);
    return out;
}

// sky position -> card position. viewer faces south: east on the left, west on the right.
function place(b: Body, width: number, horizonY: number): [number, number] | null {
    if (b.az < -100 || b.az > 100) return null;
    const x = width / 2 + (b.az / 100) * (width / 2 - 40);
    // lift low bodies a little (power curve) so a sun 10° up clears the props on the ground
    const y = horizonY - Math.pow(Math.min(1, Math.max(0, b.alt) / 65), 0.6) * (horizonY - 24);
    return [Math.round(x / 3) * 3, Math.round(y / 3) * 3];
}

function disc(cx: number, cy: number, r: number, cell: number, lit: (nx: number, ny: number) => boolean | string, color: string, dim: string): string[] {
    const out: string[] = [];
    for (let y = -r; y <= r; y += cell) for (let x = -r; x <= r; x += cell) {
        const nx = (x + cell / 2) / r, ny = (y + cell / 2) / r;
        if (nx * nx + ny * ny > 1) continue;
        const v = lit(nx, ny);
        if (v === false) out.push(`<rect x="${cx + x}" y="${cy + y}" width="${cell}" height="${cell}" fill="${dim}"/>`);
        else out.push(`<rect x="${cx + x}" y="${cy + y}" width="${cell}" height="${cell}" fill="${typeof v === "string" ? v : color}"/>`);
    }
    return out;
}

export function skySvg(date: Date, o: SkyOpts): { svg: string[]; sunAlt: number; phase: string } {
    const band = o.band ?? 6;
    const sun = sunPosition(date, o.lat, o.lon);
    const moon = moonPosition(date, o.lat, o.lon);
    const { zenith, mid, horizon } = skyColors(sun.alt);
    const lift = (c: RGB) => (o.light ? mix(c, [255, 255, 255], 0.08) : c);
    // everything is clipped to the sky so a low sun or its glow never spills over the footer
    const clipId = `sky-${o.light ? "l" : "d"}`;
    const out: string[] = [`<defs><clipPath id="${clipId}"><rect width="${o.width}" height="${o.horizonY}"/></clipPath></defs>`, `<g clip-path="url(#${clipId})">`];

    // gradient: zenith -> mid at 55% -> horizon
    for (let y = 0; y < o.horizonY; y += band) {
        const t = (y + band / 2) / o.horizonY;
        const c = t < 0.55 ? mix(zenith, mid, t / 0.55) : mix(mid, horizon, (t - 0.55) / 0.45);
        out.push(`<rect x="0" y="${y}" width="${o.width}" height="${Math.min(band, o.horizonY - y)}" fill="${toHex(lift(c))}"/>`);
    }

    // warm glow around a low sun (also just below the horizon)
    const sunXY = place({ alt: Math.max(sun.alt, 0), az: sun.az }, o.width, o.horizonY);
    if (sunXY && sun.alt < 12 && sun.alt > -8) {
        const strength = sun.alt > 0 ? 1 - sun.alt / 12 : 1 + sun.alt / 8;
        for (const [r, a] of [[150, 0.10], [100, 0.14], [60, 0.18]] as const) {
            out.push(`<ellipse cx="${sunXY[0]}" cy="${o.horizonY}" rx="${r * 1.6}" ry="${r}" fill="#ff9a50" opacity="${(a * strength).toFixed(3)}"/>`);
        }
    }

    // stars fade in through twilight
    const starAlpha = Math.max(0, Math.min(1, (-sun.alt - 4) / 10));
    if (starAlpha > 0) {
        const moonWash = moon.alt > 0 ? moonIllumination(date).fraction * 0.35 : 0;
        for (const [x, y, b] of stars(o.width, 6, o.horizonY - 30, 70)) {
            const a = starAlpha * (0.35 + 0.65 * b) * (1 - moonWash);
            if (a < 0.08) continue;
            const size = b > 0.93 ? 3 : 2;
            const tw = b > 0.6 ? `<animate attributeName="opacity" values="${a.toFixed(2)};${(a * 0.35).toFixed(2)};${a.toFixed(2)}" dur="${(1.8 + b * 2).toFixed(1)}s" begin="${(b * 3).toFixed(1)}s" repeatCount="indefinite"/>` : "";
            out.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#f4f1e6" opacity="${a.toFixed(2)}">${tw}</rect>`);
        }
    }

    // sun disc
    if (sun.alt > -1 && sunXY) {
        const color = sun.alt < 6 ? "#ff9d45" : sun.alt < 15 ? "#ffd27a" : "#fff3c4";
        out.push(...disc(sunXY[0], sunXY[1], 12, 3, () => true, color, color));
    }

    // moon with its real phase
    const moonXY = moon.alt > -1 ? place(moon, o.width, o.horizonY) : null;
    if (moonXY) {
        const { phase } = moonIllumination(date);
        const k = Math.cos(2 * Math.PI * phase); // 1 new, -1 full
        const waxing = phase < 0.5;
        const dim = toHex(lift(mix(zenith, [40, 46, 70], 0.5)));
        out.push(...disc(moonXY[0], moonXY[1], 10, 2, (nx, ny) => {
            const w = Math.sqrt(Math.max(0, 1 - ny * ny));
            const litSide = waxing ? nx > k * w : nx < -k * w;
            return litSide ? (nx * 0.6 + ny * 0.8 > 0.55 ? "#d9d3bd" : true) : false;
        }, "#f1ebd2", dim));
    }

    out.push("</g>");
    return { svg: out, sunAlt: sun.alt, phase: skyPhaseName(sun.alt) };
}
