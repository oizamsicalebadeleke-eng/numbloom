import { Fragment } from "react";
import { ScreenFrame } from "../components/ScreenFrame";
import { ordinal, useMinuteClock } from "../components/league";
import { BRACKET_SIZE, DEMOTE, PROMOTE, TIERS, TOP_TIER, weekEndsAt } from "../engine/league";
import { useLeague, useProfile } from "../stores/profile";

function timeLeft(ms: number) {
  const h = Math.max(0, Math.floor(ms / 3_600_000));
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h left`;
}

export function LeagueScreen() {
  const now = useMinuteClock();
  const board = useLeague(now);
  const leagueWeeks = useProfile((s) => s.leagueWeeks);
  const tier = TIERS[board.tier];

  return (
    <ScreenFrame title="League">
      <div className="mx-auto max-w-2xl px-8 py-8">
        <ol className="flex justify-center gap-3" aria-label="Leagues">
          {TIERS.map((t, i) => (
            <li
              key={t.id}
              title={t.name}
              aria-current={i === board.tier ? "true" : undefined}
              className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 text-3xl
                ${i === board.tier ? "scale-110 border-current bg-paper shadow" : i < board.tier ? "border-mist bg-paper" : "border-mist bg-mist grayscale opacity-50"}`}
              style={i === board.tier ? { color: t.color } : undefined}
            >
              {t.icon}
            </li>
          ))}
        </ol>
        <h2 className="mt-5 text-center font-display text-3xl font-bold" style={{ color: tier.color }} data-testid="league-name">
          {tier.name}
        </h2>
        <p className="mt-1 text-center text-ink-soft">
          {board.tier < TOP_TIER ? `Top ${PROMOTE} move up` : "The top league"}
          {board.tier > 0 && `, bottom ${DEMOTE} move down`} · {timeLeft(weekEndsAt(board.week).getTime() - now.getTime())}
        </p>

        {!board.joined && (
          <p className="mt-5 rounded-2xl bg-sun-light px-4 py-3 text-center font-semibold" role="status">
            Finish a lesson to join this week. Your rivals have already started!
          </p>
        )}

        <ol className="mt-6 overflow-hidden rounded-3xl border-2 border-mist bg-paper" aria-label="Standings">
          {board.rows.map((r) => (
            <Fragment key={r.id}>
              {r.rank === PROMOTE + 1 && board.tier < TOP_TIER && (
                <li className="flex items-center gap-2 bg-leaf-light px-5 py-1 text-xs font-semibold uppercase tracking-wider text-leaf" aria-hidden>
                  ▲ Promotion zone
                </li>
              )}
              {r.rank === BRACKET_SIZE - DEMOTE + 1 && board.tier > 0 && (
                <li className="flex items-center gap-2 bg-coral-light px-5 py-1 text-xs font-semibold uppercase tracking-wider text-coral-dark" aria-hidden>
                  ▼ Demotion zone
                </li>
              )}
              <li
                data-testid={r.isLearner ? "league-you" : "league-row"}
                data-rank={r.rank}
                data-zone={r.zone ?? undefined}
                className={`flex items-center gap-4 border-b border-mist px-5 py-2.5 last:border-b-0
                  ${r.isLearner ? "bg-leaf/10 font-semibold" : ""}`}
              >
                <span
                  className={`w-7 text-right font-display text-lg font-bold
                    ${r.zone === "promote" ? "text-leaf" : r.zone === "demote" ? "text-coral-dark" : "text-ink-soft"}`}
                >
                  {r.rank}
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mist text-2xl" aria-hidden>
                  {r.avatar}
                </span>
                <span className="flex-1">{r.name}</span>
                <span className="font-display font-semibold text-ink-soft">{r.xp} XP</span>
              </li>
            </Fragment>
          ))}
        </ol>

        {leagueWeeks.length > 0 && (
          <section className="mt-8" aria-label="Past weeks">
            <h3 className="font-display text-xl font-semibold">Past weeks</h3>
            <ul className="mt-3 flex flex-col gap-2">
              {[...leagueWeeks].reverse().slice(0, 6).map((w) => (
                <li key={w.week} className="flex items-center justify-between rounded-2xl border-2 border-mist bg-paper px-4 py-2">
                  <span>
                    Week of {w.week} · {TIERS[w.tier].icon} {TIERS[w.tier].name}
                  </span>
                  <span className="font-semibold">
                    {ordinal(w.rank)}
                    {w.outcome === "promoted" ? " · moved up ▲" : w.outcome === "demoted" ? " · moved down ▼" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </ScreenFrame>
  );
}
