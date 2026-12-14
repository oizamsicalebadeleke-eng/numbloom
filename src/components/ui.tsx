import { motion } from "framer-motion";
import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

type Variant = "primary" | "sun" | "coral" | "ghost";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-leaf text-white shadow-[0_4px_0_var(--color-leaf-dark)] hover:brightness-110",
  sun: "bg-sun text-ink shadow-[0_4px_0_var(--color-sun-dark)] hover:brightness-105",
  coral: "bg-coral text-white shadow-[0_4px_0_var(--color-coral-dark)] hover:brightness-105",
  ghost: "bg-paper text-ink-soft border-2 border-mist shadow-[0_4px_0_var(--color-mist)] hover:bg-white",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      {...props}
      className={`font-display font-semibold tracking-wide uppercase rounded-2xl px-7 py-3 text-lg
        transition-[transform,box-shadow,filter] active:translate-y-1 active:shadow-none
        disabled:bg-mist disabled:text-ink-soft/60 disabled:shadow-[0_4px_0_var(--color-mist-dark)]
        disabled:active:translate-y-0 disabled:cursor-not-allowed cursor-pointer
        ${VARIANTS[variant]} ${className}`}
    />
  );
}

/** Unlimited hearts: always ∞. Mistakes cost XP bonuses, never access. */
export function InfiniteHeart() {
  return (
    <div className="flex items-center gap-1.5 font-display font-semibold text-coral-dark" title="Unlimited hearts. Keep going!">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden>
        <path
          d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.6.7-1.4 2.2-2.6 4.3-2.6 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"
          fill="var(--color-coral)"
          stroke="var(--color-coral-dark)"
          strokeWidth="1.5"
        />
      </svg>
      <span className="text-2xl leading-none" aria-label="unlimited hearts">∞</span>
    </div>
  );
}

export function XpBadge({ xp }: { xp: number }) {
  return (
    <div className="flex items-center gap-1.5 font-display font-semibold text-sun-dark" title="Total XP">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
        <circle cx="12" cy="12" r="5" fill="var(--color-sun)" stroke="var(--color-sun-dark)" strokeWidth="1.5" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <rect key={deg} x="11" y="1" width="2" height="4" rx="1" fill="var(--color-sun-dark)" transform={`rotate(${deg} 12 12)`} />
        ))}
      </svg>
      <span className="text-xl leading-none" data-testid="total-xp">{xp} XP</span>
    </div>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div
      className="h-4 flex-1 rounded-full bg-mist overflow-hidden"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
    >
      <motion.div
        className="h-full rounded-full bg-leaf-bright relative"
        initial={false}
        animate={{ width: `${Math.max(value * 100, 3)}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 20 }}
      >
        <div className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/40" />
      </motion.div>
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-6 h-6 items-center justify-center rounded-md border-2 border-mist px-1 text-xs font-display text-ink-soft">
      {children}
    </kbd>
  );
}

/** An on/off switch with a label and a hint underneath. */
export function Switch({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span>
        <span className="block font-display font-semibold">{label}</span>
        <span className="text-sm text-ink-soft">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-mist-dark transition-colors
          before:block before:h-5 before:w-5 before:translate-x-0.5 before:rounded-full before:bg-white before:transition-transform
          checked:bg-leaf checked:before:translate-x-5.5"
        aria-label={label}
      />
    </label>
  );
}
