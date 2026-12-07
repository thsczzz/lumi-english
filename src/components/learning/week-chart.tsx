/** Gráfico de barras simples (SVG) dos minutos estudados por dia. */
export function WeekChart({ days, goal }: { days: { day: string; minutes: number }[]; goal: number }) {
  const max = Math.max(goal, ...days.map((d) => d.minutes), 1);
  const labels = ["D", "S", "T", "Q", "Q", "S", "S"];
  return (
    <div className="flex h-40 items-end gap-2 sm:gap-3" role="img" aria-label={`Minutos assistidos nos últimos 7 dias: ${days.map((d) => d.minutes).join(", ")}`}>
      {days.map((d, i) => {
        const h = Math.round((d.minutes / max) * 100);
        const hit = d.minutes >= goal;
        const date = new Date(d.day + "T12:00:00Z");
        const isToday = i === days.length - 1;
        return (
          <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
            <div className="relative flex h-28 w-full items-end justify-center">
              <div className="absolute inset-x-0 border-t border-dashed border-white/10" style={{ bottom: `${(goal / max) * 100}%` }} />
              <div title={`${d.minutes} min`} className={`w-full max-w-9 rounded-t-lg transition-all duration-700 ${hit ? "bg-gradient-to-t from-primary to-lilac" : d.minutes > 0 ? "bg-primary/45" : "bg-white/6"}`} style={{ height: `${Math.max(h, 4)}%` }} />
            </div>
            <span className={`text-xs ${isToday ? "font-bold text-ink" : "text-subtle"}`}>{labels[date.getUTCDay()]}</span>
          </div>
        );
      })}
    </div>
  );
}
