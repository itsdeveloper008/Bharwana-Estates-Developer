import { Building2, HeartHandshake, Hourglass } from "lucide-react";
import type { CompanyStat } from "@/lib/mock-data/team";

const STAT_ICONS = [Building2, HeartHandshake, Hourglass] as const;

/** Plain numbers in the server HTML: no scroll animation, so they show on every device. */
export function StatsCounter({ stats }: { stats: CompanyStat[] }) {
  return (
    <div className="mt-14 grid gap-8 border-t border-forest/10 pt-12 sm:grid-cols-3">
      {stats.map((stat, index) => {
        const Icon = STAT_ICONS[index % STAT_ICONS.length];
        return (
          <div key={stat.id} className="text-center sm:text-left">
            <Icon className="mx-auto h-5 w-5 text-gold sm:mx-0" strokeWidth={1.5} />
            <p className="mt-4 font-serif text-4xl text-gold-700 sm:text-5xl">
              {stat.value}
              {stat.suffix}
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              {stat.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}
