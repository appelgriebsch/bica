import { progressAreas, type LevelProgress } from "@/data/curriculum";

/**
 * #229 (ADR 0033): You's "Progress by Level" table — finished/total per Level and
 * area, derived at render time by `progressByLevel`. Renders a same-height
 * placeholder until the store is read, so there is no flash of zeros.
 */
export function ProgressByLevel({
  status,
  rows,
}: {
  status: "loading" | "failed" | "ok";
  rows: LevelProgress[];
}) {
  const loading = status !== "ok";
  let finished = 0;
  let total = 0;
  for (const row of rows) {
    for (const area of progressAreas) {
      const cell = row.areas[area.key];
      finished += cell.done;
      total += cell.total;
    }
  }
  const allFinished = total > 0 && finished === total;
  const lead = loading
    ? status === "loading"
      ? "Finished items per Level."
      : "Counts appear once your saved progress can be read."
    : finished === 0
      ? "Nothing yet. Finish a lesson, drill, bulletin or page and it counts here."
      : allFinished
        ? "Every item finished. Revise any of them from Practice."
        : "Finished items per Level. Each counts once, however the quiz went.";

  return (
    <section
      aria-labelledby="progress-by-level-heading"
      aria-busy={status === "loading" || undefined}
    >
      <h2 id="progress-by-level-heading" className="font-display text-xl font-medium">
        Progress by Level
      </h2>
      <p className="mt-1 min-h-[2.5rem] text-sm text-muted">{lead}</p>
      <div className="mt-3 overflow-x-auto rounded-[var(--radius-lg)] bg-surface shadow-[var(--shadow-border)]">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Finished items per Level and area</caption>
          <thead>
            <tr>
              <th scope="col" className="px-2 py-2 text-left">
                <span className="sr-only">Level</span>
              </th>
              {progressAreas.map((area) => (
                <th
                  key={area.key}
                  scope="col"
                  className="px-2 py-2 text-right text-xs font-medium text-muted"
                >
                  {area.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.level} className="border-t border-border">
                <th scope="row" className="px-2 py-1.5 text-left text-sm font-medium">
                  {row.level}
                </th>
                {progressAreas.map((area) => {
                  const { done, total: cellTotal } = row.areas[area.key];
                  const empty = cellTotal === 0;
                  const complete = !loading && !empty && done === cellTotal;
                  const srText = loading
                    ? "not loaded"
                    : empty
                      ? "None yet"
                      : `${row.level}, ${area.label}: ${done} of ${cellTotal} finished`;
                  return (
                    <td key={area.key} className="px-2 py-1.5 text-right">
                      <span className="sr-only">{srText}</span>
                      <span aria-hidden="true" className="tabular-nums">
                        {loading ? (
                          <>
                            {"–/"}
                            {cellTotal}
                          </>
                        ) : empty ? (
                          "–"
                        ) : (
                          <>
                            <span className="font-display">{done}</span>
                            <span className="text-subtle">/{cellTotal}</span>
                          </>
                        )}
                      </span>
                      <span
                        aria-hidden="true"
                        className="mt-1 block h-1 overflow-hidden rounded-full bg-soft"
                      >
                        <span
                          className={`block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-[var(--motion-fast)] ${
                            complete ? "bg-success" : "bg-accent"
                          }`}
                          style={{ width: `${empty ? 0 : (done / cellTotal) * 100}%` }}
                        />
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
