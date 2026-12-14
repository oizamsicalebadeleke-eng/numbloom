import { useEffect, useState } from "react";
import { TIERS } from "../engine/league";
import { useApp } from "../stores/app";
import { useLeague } from "../stores/profile";
import { Button } from "./ui";

export const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/** The current time, ticking once a minute, so rivals keep earning while you watch. */
export function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function LeagueBadge() {
  const go = useApp((s) => s.go);
  const board = useLeague(useMinuteClock());
  const tier = TIERS[board.tier];
  return (
    <button
      type="button"
      data-testid="league-badge"
      onClick={() => go({ name: "league" })}
      aria-label={`${tier.name}${board.joined ? `, ${ordinal(board.you.rank)} place` : ""}. Open league`}
      className="flex items-center gap-1.5 rounded-xl px-2 py-1 font-display text-xl font-semibold hover:bg-mist cursor-pointer"
      style={{ color: tier.color }}
    >
      <span aria-hidden>{tier.icon}</span>
      {board.joined ? ordinal(board.you.rank) : tier.name.split(" ")[0]}
    </button>
  );
}

export function LeagueCard() {
  const go = useApp((s) => s.go);
  const board = useLeague(useMinuteClock());
  const tier = TIERS[board.tier];
  return (
    <div className="rounded-3xl border-2 border-mist bg-paper p-5" data-testid="league-card">
      <p className="font-display text-sm font-semibold uppercase tracking-wider" style={{ color: tier.color }}>
        {tier.icon} {tier.name}
      </p>
      <p className="mt-1 font-display text-2xl font-bold">
        {board.joined ? `${ordinal(board.you.rank)} place` : "Not joined yet"}
      </p>
      <p className="text-sm text-ink-soft">
        {board.joined
          ? `${board.you.xp} XP this week${board.you.zone === "promote" ? ": in the promotion zone!" : ""}`
          : "Finish a lesson to join this week's league."}
      </p>
      <Button variant="ghost" className="mt-3 w-full !py-2 text-base" onClick={() => go({ name: "league" })}>
        View league
      </Button>
    </div>
  );
}
