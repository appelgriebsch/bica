import type { LangSegments } from "@/data/types";

/**
 * #325: renders explicit language segments. Each marked run gets a span with
 * its own lang attribute, so screen readers switch phoneme rules for
 * Portuguese runs inside English sentences (WCAG 3.1.2). Unmarked runs
 * inherit the document language (English).
 */
export function LangText({ segments }: { segments: LangSegments }) {
  return (
    <>
      {segments.map((seg, i) =>
        seg.lang ? (
          <span key={i} lang={seg.lang}>
            {seg.text}
          </span>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}
