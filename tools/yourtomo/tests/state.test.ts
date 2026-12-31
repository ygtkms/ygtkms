// Tests for the date and activity helpers that pick the cat's mood and props.
// The owner's offset is read once at import, so set it before loading the module.
import { describe, expect, test } from "bun:test";

process.env.PET_TZ_OFFSET_MINUTES = "180"; // Türkiye, UTC+3, as in profil.yml
const s = await import("../src/state.ts");

const at = (iso: string) => new Date(iso);

describe("owner-local time (UTC+3)", () => {
    test("offset is read from the environment", () => {
        expect(s.TZ_OFFSET_MIN).toBe(180);
    });

    test("hour wraps past midnight", () => {
        expect(s.ownerHour(at("2026-12-31T20:30:00Z"))).toBe(23);
        expect(s.ownerHour(at("2026-12-31T21:30:00Z"))).toBe(0);
    });

    test("greeting follows the local hour, not UTC", () => {
        expect(s.greetingFor(at("2026-12-31T03:00:00Z"))).toStartWith("good morning");   // 06:00 local
        expect(s.greetingFor(at("2026-12-31T20:00:00Z"))).toStartWith("up late");        // 23:00 local
        expect(s.greetingFor(at("2026-12-31T15:00:00Z"), "Yiğit")).toBe("good evening! welcome to Yiğit's corner");
    });

    test("new year's props cover Dec 31 and Jan 1 local, nothing else", () => {
        expect(s.season(at("2026-12-30T20:59:00Z"))).toBe("");     // Dec 30, 23:59 local
        expect(s.season(at("2026-12-30T21:00:00Z"))).toBe("nye");  // Dec 31, 00:00 local
        expect(s.season(at("2027-01-01T20:59:00Z"))).toBe("nye");  // Jan 1, 23:59 local
        expect(s.season(at("2027-01-01T21:00:00Z"))).toBe("");     // Jan 2, 00:00 local
        expect(s.season(at("2026-10-15T12:00:00Z"))).toBe("pumpkin");
    });

    test("weekend starts at local midnight on Saturday", () => {
        expect(s.isWeekend(at("2027-01-01T20:59:00Z"))).toBe(false); // Friday 23:59 local
        expect(s.isWeekend(at("2027-01-01T21:00:00Z"))).toBe(true);  // Saturday 00:00 local
    });

    test("account anniversary uses the local date", () => {
        expect(s.isBirthday("2017-01-01T09:00:00Z", at("2026-12-31T21:30:00Z"))).toBe(true);
        expect(s.isBirthday("2017-01-01T09:00:00Z", at("2026-12-31T20:30:00Z"))).toBe(false);
        expect(s.isBirthday(null)).toBe(false);
        expect(s.isBirthday("not a date")).toBe(false);
    });
});

describe("streak", () => {
    const days = (...counts: number[]) => counts.map((count, i) => ({ date: `2026-12-${10 + i}`, count }));

    test("counts consecutive days back from today", () => {
        expect(s.currentStreak(days(0, 2, 1, 4))).toBe(3);
    });

    test("an empty today does not break the streak", () => {
        expect(s.currentStreak(days(1, 3, 2, 0))).toBe(3);
    });

    test("two empty days end it", () => {
        expect(s.currentStreak(days(5, 5, 0, 0))).toBe(0);
    });

    test("no data is zero", () => {
        expect(s.currentStreak(null)).toBe(0);
        expect(s.currentStreak([])).toBe(0);
    });
});

describe("milestones and digest", () => {
    test("celebrates the first step crossed, never on the first run", () => {
        expect(s.milestone(undefined, 30)).toBeNull();
        expect(s.milestone(9, 10)).toBe(10);
        expect(s.milestone(9, 60)).toBe(10);
        expect(s.milestone(10, 24)).toBeNull();
    });

    test("weekly digest counts pushes and merged PRs from the last 7 days only", () => {
        const now = at("2026-12-31T12:00:00Z");
        const events = [
            { type: "PushEvent", created_at: "2026-12-30T10:00:00Z" },
            { type: "PushEvent", created_at: "2026-12-20T10:00:00Z" },
            { type: "PullRequestEvent", created_at: "2026-12-29T10:00:00Z", payload: { action: "closed", pull_request: { merged: true } } },
            { type: "PullRequestEvent", created_at: "2026-12-29T11:00:00Z", payload: { action: "closed", pull_request: { merged: false } } },
            { type: "PullRequestEvent", created_at: "2026-12-29T12:00:00Z", payload: { action: "opened", pull_request: {} } },
        ];
        expect(s.weeklyDigest(events, now)).toEqual({ pushes: 1, merged: 1 });
    });

    test("working-on bubble shows the short repo name of the newest push", () => {
        expect(s.lastPushedRepo([
            { type: "WatchEvent", repo: { name: "a/x" } },
            { type: "PushEvent", repo: { name: "ygtkms/goldsrc-exporter" } },
            { type: "PushEvent", repo: { name: "ygtkms/older" } },
        ])).toBe("goldsrc-exporter");
        expect(s.lastPushedRepo([])).toBeNull();
    });
});
