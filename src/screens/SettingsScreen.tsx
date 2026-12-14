import { DailyGoalCard } from "../components/progress";
import { ScreenFrame } from "../components/ScreenFrame";
import { Button, Switch } from "../components/ui";
import { useSettings } from "../stores/settings";
import { useUpdates } from "../updates";

function updateText(status: ReturnType<typeof useUpdates.getState>["status"]) {
  switch (status.kind) {
    case "idle":
      return "Updates are checked when Numbloom starts.";
    case "checking":
      return "Checking…";
    case "current":
      return "You have the latest version.";
    case "available":
      return `Version ${status.version} is ready to install.`;
    case "installing":
      return `Installing ${status.version}…`;
    case "error":
      return "Couldn't check for updates. Are you online? Try again later.";
  }
}

export function SettingsScreen() {
  const { timersOn, setTimersOn, soundOn, setSoundOn } = useSettings();
  const { status, check, install } = useUpdates();

  return (
    <ScreenFrame title="Settings">
      <div className="mx-auto flex max-w-xl flex-col gap-5 px-8 py-8">
        <section className="flex flex-col gap-4 rounded-3xl border-2 border-mist bg-paper p-5" aria-label="Lessons">
          <Switch label="Speed-round timers" hint="Turn off to take every lesson at your own pace." checked={timersOn} onChange={setTimersOn} />
          <Switch label="Sound effects" hint="Chimes for answers, lessons and unlocks." checked={soundOn} onChange={setSoundOn} />
        </section>

        <DailyGoalCard />

        <section className="rounded-3xl border-2 border-mist bg-paper p-5" aria-label="About">
          <p className="font-display text-lg font-semibold">Numbloom {__APP_VERSION__}</p>
          <p className="mt-1 text-sm text-ink-soft" data-testid="update-status">
            {updateText(status)}
          </p>
          <div className="mt-4 flex gap-3">
            {status.kind === "available" ? (
              <Button className="!py-2 text-base" onClick={() => void install()}>
                Update and restart
              </Button>
            ) : (
              <Button
                variant="ghost"
                className="!py-2 text-base"
                disabled={status.kind === "checking" || status.kind === "installing"}
                onClick={() => void check()}
              >
                Check for updates
              </Button>
            )}
          </div>
          <p className="mt-4 text-sm text-ink-soft">
            Your progress is saved on this computer only. Nothing is sent anywhere, except the update check, which asks
            GitHub for the latest version number.
          </p>
        </section>
      </div>
    </ScreenFrame>
  );
}
