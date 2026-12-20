import { Monitor, Moon, Sun } from "lucide-react";
import { useProgress } from "@/lib/progress-store";
import type { ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemePicker({ label = "Theme", labelId }: { label?: string; labelId?: string }) {
  const theme = useProgress((s) => s.theme);
  const setTheme = useProgress((s) => s.setTheme);

  return (
    <div>
      <p id={labelId} className="text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="mt-2 flex flex-wrap gap-2"
      >
        {OPTIONS.map(({ value, label: optionLabel, icon: Icon }) => {
          const on = theme === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTheme(value)}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-4 text-sm font-medium transition-colors duration-[var(--motion-quick)]",
                on
                  ? "bg-accent text-accent-fg"
                  : "bg-surface text-fg shadow-[var(--shadow-border)] hover:shadow-[var(--shadow-border-hover)]",
              )}
            >
              <Icon aria-hidden className="size-4" />
              {optionLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
