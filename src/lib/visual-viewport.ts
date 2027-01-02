import { useEffect, useState } from "react";

export function visualViewportKeyboardOffset(
  layoutHeight: number,
  viewportHeight: number,
  offsetTop: number,
): number {
  return Math.max(0, layoutHeight - viewportHeight - offsetTop);
}

export function useVisualViewportKeyboardOffset(): number {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () =>
      setOffset(visualViewportKeyboardOffset(window.innerHeight, viewport.height, viewport.offsetTop));
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  return offset;
}
