import { useEffect } from "react";

/**
 * Window keyboard shortcuts for a question. Ignores keys typed into editable fields and
 * modifier combos, so shortcuts never fight with typing or OS shortcuts.
 */
export function useKeys(handler: (key: string, e: KeyboardEvent) => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && !e.target.readOnly;
      if (e.defaultPrevented || typing || e.metaKey || e.ctrlKey || e.altKey) return;
      handler(e.key.toLowerCase(), e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handler, enabled]);
}
