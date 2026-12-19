// Status strip at the bottom of each card. The strip used to be one line, which
// ran past the right edge once streak, weekly and yearly counts were all in it.
// Segments now wrap onto extra lines and the card grows to fit them.

const CHAR_W = 7.3; // 12px monospace is ~0.6em per glyph; a little slack for fallback fonts
const LINE_H = 16;
const PAD_X = 16;

function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function wrapSegments(segments: string[], width: number): string[] {
    const max = Math.floor((width - 2 * PAD_X) / CHAR_W);
    const lines: string[] = [];
    let cur = "";
    for (const seg of segments.filter(Boolean)) {
        const next = cur ? `${cur} · ${seg}` : seg;
        if (cur && next.length > max) {
            lines.push(cur);
            cur = seg;
        } else {
            cur = next;
        }
    }
    if (cur) lines.push(cur);
    return lines;
}

// Returns the <text> element and how many pixels the card has to grow.
// The first line sits where the old single line was (height - 10).
export function footerSvg(segments: string[], width: number, height: number, fill: string): { svg: string; extra: number } {
    const lines = wrapSegments(segments, width);
    const extra = Math.max(0, lines.length - 1) * LINE_H;
    const spans = lines.map((l, i) => `<tspan x="${PAD_X}" y="${height - 10 + i * LINE_H}">${esc(l)}</tspan>`).join("");
    return { svg: `<text font-family="monospace" font-size="12" fill="${fill}">${spans}</text>`, extra };
}

// "updated 00:56 UTC+3": the card is rebuilt on a schedule, so the time shown is
// when it was drawn, not the time the reader looks at it.
export function updatedStamp(now: Date, offsetMin: number): string {
    const local = new Date(now.getTime() + offsetMin * 60000);
    const hh = String(local.getUTCHours()).padStart(2, "0");
    const mm = String(local.getUTCMinutes()).padStart(2, "0");
    const sign = offsetMin < 0 ? "-" : "+";
    const abs = Math.abs(offsetMin);
    const tz = abs % 60 ? `${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}` : `${abs / 60}`;
    return `updated ${hh}:${mm} UTC${sign}${tz}`;
}

export function plural(n: number, one: string, many: string): string {
    return `${n} ${n === 1 ? one : many}`;
}
