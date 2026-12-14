import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useApp, type Screen } from "../stores/app";

const ITEMS: { label: string; icon: string; screen: Screen }[] = [
  { label: "League", icon: "🏅", screen: { name: "league" } },
  { label: "Achievements", icon: "✨", screen: { name: "achievements" } },
  { label: "Settings", icon: "⚙️", screen: { name: "settings" } },
];

/** Header menu: everything in the sidebar, reachable at any window width. */
export function AppMenu() {
  const go = useApp((s) => s.go);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="rounded-xl p-1.5 text-ink-soft hover:bg-mist cursor-pointer"
      >
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="menu"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute right-0 top-full z-30 mt-2 w-52 overflow-hidden rounded-2xl border-2 border-mist bg-paper py-1 shadow-lg"
          >
            {ITEMS.map((item, i) => (
              <li key={item.label} role="none">
                <button
                  type="button"
                  role="menuitem"
                  autoFocus={i === 0}
                  onClick={() => {
                    setOpen(false);
                    go(item.screen);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left font-display font-semibold hover:bg-mist focus:bg-mist focus:outline-none cursor-pointer"
                >
                  <span aria-hidden>{item.icon}</span>
                  {item.label}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
