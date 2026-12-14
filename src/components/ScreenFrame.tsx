import { useEffect, type ReactNode } from "react";
import { useApp } from "../stores/app";

/** A full screen with a back button. Esc also goes back to the path. */
export function ScreenFrame({ title, children }: { title: string; children: ReactNode }) {
  const go = useApp((s) => s.go);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && go({ name: "path" });
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center gap-4 border-b-2 border-mist bg-paper px-8 py-4">
        <button
          type="button"
          onClick={() => go({ name: "path" })}
          aria-label="Back to path"
          className="rounded-xl p-1 text-ink-soft hover:bg-mist cursor-pointer"
        >
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="font-display text-3xl font-bold text-leaf">{title}</h1>
      </header>
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
