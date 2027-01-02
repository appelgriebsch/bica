export function updateBottomChrome(
  nav: HTMLElement | null,
  root: HTMLElement = document.documentElement,
) {
  if (!nav) {
    root.style.removeProperty("--bottom-chrome");
    return;
  }
  const padding = Number.parseFloat(getComputedStyle(nav).paddingBottom) || 0;
  const height = Math.max(0, nav.getBoundingClientRect().height - padding);
  root.style.setProperty("--bottom-chrome", `${height}px`);
}
