import { describe, it, expect } from "vitest";
import { buildIcs, googleCalendarUrl, parseTime } from "@/lib/reminder";

describe("lembrete diário", () => {
  const now = new Date(2026, 11, 9, 21, 0); // 9/12, 21h local
  it("valida horário", () => {
    expect(parseTime("07:30")).toEqual({ h: 7, m: 30 });
    expect(parseTime("25:00")).toBeNull();
  });
  it("marca para amanhã se o horário já passou", () => {
    const ics = buildIcs("20:00", 10, "https://exemplo.com/dashboard", now);
    expect(ics).toContain("DTSTART:20261210T200000");
    expect(ics).toContain("RRULE:FREQ=DAILY");
    expect(ics).toContain("BEGIN:VALARM");
  });
  it("marca para hoje se ainda não passou", () => {
    const url = googleCalendarUrl("22:15", 15, "https://exemplo.com", now);
    expect(decodeURIComponent(url)).toContain("dates=20261209T221500/20261209T223000");
  });
});
