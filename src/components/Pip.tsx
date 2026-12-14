import { motion, type Variants } from "framer-motion";

export type PipMood = "idle" | "happy" | "sad" | "cheer";

const MOUTHS: Record<PipMood, string> = {
  idle: "M54 117 Q60 121 66 117",
  happy: "M51 115 Q60 125 69 115",
  cheer: "M50 114 Q60 128 70 114 Z",
  sad: "M52 121 Q60 114 68 121",
};

const body: Variants = {
  idle: { y: [0, -2, 0], transition: { duration: 3, repeat: Infinity, ease: "easeInOut" } },
  happy: { y: [0, -14, 0], transition: { duration: 0.45, ease: "easeOut" } },
  cheer: { y: [0, -16, 0, -10, 0], transition: { duration: 1, repeat: Infinity, repeatDelay: 0.6 } },
  sad: { y: 2, transition: { duration: 0.3 } },
};

const sprout: Variants = {
  idle: { rotate: [-2, 2, -2], transition: { duration: 4, repeat: Infinity, ease: "easeInOut" } },
  happy: { rotate: [0, -8, 8, 0], transition: { duration: 0.5 } },
  cheer: { rotate: [-6, 6, -6], transition: { duration: 0.8, repeat: Infinity } },
  sad: { rotate: 16, transition: { type: "spring", stiffness: 120, damping: 10 } },
};

/** Pip: Numbloom's sprout-in-a-pot mascot. Original artwork, drawn in SVG. */
export function Pip({ mood = "idle", size = 120, className = "" }: { mood?: PipMood; size?: number; className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 120 140"
      width={size}
      height={(size * 140) / 120}
      className={className}
      role="img"
      aria-label={`Pip the sprout looks ${mood}`}
      variants={body}
      animate={mood}
      initial={false}
    >
      <ellipse cx="60" cy="137" rx="30" ry="3" fill="#1f2a37" opacity="0.12" />

      <motion.g variants={sprout} animate={mood} style={{ originX: "60px", originY: "82px" }}>
        <path d="M60 82 C 60 64, 57 48, 60 30" stroke="#0f766e" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M59 56 C 40 54, 27 42, 28 28 C 44 27, 57 38, 59 56 Z" fill="#2dd4bf" stroke="#0f766e" strokeWidth="3" />
        <path d="M61 46 C 80 44, 93 32, 92 18 C 76 17, 63 28, 61 46 Z" fill="#2dd4bf" stroke="#0f766e" strokeWidth="3" />
        <circle cx="60" cy="27" r="7.5" fill="#facc15" stroke="#c99a06" strokeWidth="2.5" />
      </motion.g>

      <path d="M28 92 L92 92 L84 133 Q60 138 36 133 Z" fill="#fb7185" stroke="#d94a62" strokeWidth="3" />
      <rect x="22" y="80" width="76" height="15" rx="7" fill="#fb7185" stroke="#d94a62" strokeWidth="3" />

      {mood === "sad" ? (
        <>
          <path d="M43 108 Q48 105 53 108" stroke="#1f2a37" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M67 108 Q72 105 77 108" stroke="#1f2a37" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="48" cy="107" r="4" fill="#1f2a37" />
          <circle cx="72" cy="107" r="4" fill="#1f2a37" />
          <circle cx="49.5" cy="105.5" r="1.3" fill="#fff" />
          <circle cx="73.5" cy="105.5" r="1.3" fill="#fff" />
        </>
      )}
      <circle cx="40" cy="116" r="4" fill="#fde2e7" opacity="0.9" />
      <circle cx="80" cy="116" r="4" fill="#fde2e7" opacity="0.9" />
      <path
        d={MOUTHS[mood]}
        stroke="#1f2a37"
        strokeWidth="3"
        fill={mood === "cheer" ? "#1f2a37" : "none"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </motion.svg>
  );
}
