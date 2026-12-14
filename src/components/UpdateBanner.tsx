import { useUpdates } from "../updates";
import { Button } from "./ui";

/** "A new version is ready". Only on the path screen, so an update never interrupts a lesson. */
export function UpdateBanner() {
  const { status, dismissed, install, dismiss } = useUpdates();
  if (dismissed || (status.kind !== "available" && status.kind !== "installing")) return null;
  const installing = status.kind === "installing";
  return (
    <div role="status" data-testid="update-banner" className="mb-6 flex items-center gap-4 rounded-2xl border-2 border-leaf bg-leaf-light px-4 py-3">
      <span className="text-3xl" aria-hidden>
        🎁
      </span>
      <p className="flex-1">
        {installing ? (
          <>
            Updating to Numbloom {status.version}
            {status.progress !== null && ` (${Math.round(status.progress * 100)}%)`}. Numbloom will restart in a moment.
          </>
        ) : (
          <>
            <strong>Numbloom {status.version}</strong> is ready. Your progress stays safe.
          </>
        )}
      </p>
      {!installing && (
        <>
          <button type="button" onClick={dismiss} className="font-display font-semibold text-ink-soft cursor-pointer">
            Later
          </button>
          <Button className="!py-2 text-base" onClick={() => void install()}>
            Update and restart
          </Button>
        </>
      )}
    </div>
  );
}
