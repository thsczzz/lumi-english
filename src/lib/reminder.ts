/**
 * Lembrete diário sem servidor: um evento repetido no calendário do aluno
 * (Google Agenda ou arquivo .ics para iPhone/Outlook), no horário local do aparelho.
 */
const pad = (n: number) => String(n).padStart(2, "0");

export function parseTime(time: string): { h: number; m: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return { h, m: min };
}

/** Próxima ocorrência do horário (hoje, se ainda não passou; senão amanhã), em hora local "flutuante". */
function startStamp(time: string, now: Date) {
  const t = parseTime(time) ?? { h: 20, m: 0 };
  const d = new Date(now);
  d.setHours(t.h, t.m, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  const end = new Date(d.getTime() + 15 * 60_000);
  const fmt = (x: Date) => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  return { start: fmt(d), end: fmt(end) };
}

const TITLE = "Inglês com o Lumi 🎬";

function details(url: string, goal: number) {
  return `Hora da sua meta de ${goal} minutos de inglês. Assista um episódio e revise suas palavras: ${url}`;
}

export function googleCalendarUrl(time: string, goal: number, appUrl: string, now = new Date()) {
  const { start, end } = startStamp(time, now);
  const q = new URLSearchParams({
    action: "TEMPLATE", text: TITLE, dates: `${start}/${end}`, recur: "RRULE:FREQ=DAILY", details: details(appUrl, goal),
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

export function buildIcs(time: string, goal: number, appUrl: string, now = new Date()) {
  const { start, end } = startStamp(time, now);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lumi English//Lembrete//PT-BR", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:lumi-lembrete-${start}@lumi`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${end}`,
    "RRULE:FREQ=DAILY", `SUMMARY:${esc(TITLE)}`, `DESCRIPTION:${esc(details(appUrl, goal))}`, `URL:${appUrl}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(TITLE)}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
