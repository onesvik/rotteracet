import { useLayoutEffect, useRef, type ReactNode } from "react";
import { fitScale } from "./fitScale";

/** Phones scroll instead: shrunk to one phone screen, nothing would be readable. */
const PHONE = "(max-width: 520px)";

/** A screen with little on it grows up to this, so it fills the TV instead of its top half. */
const GROW = 1.5;

/**
 * The width, in pixels, the layouts need for each step of the scale. The columns squeeze
 * instead of overflowing, so a narrow TV, like the dev page's pane, is capped by its width
 * too and looks like the big TV, only smaller.
 */
const WIDTH_PER_SCALE = 1000;

/**
 * The part of the TV under the header. Nobody can scroll a TV, so the content's font size
 * is the largest, up to GROW, at which everything fits. All TV sizes are in
 * em, so cards and gaps follow, and the grids get more columns.
 */
export function Fit({
  screen,
  center = false,
  children,
}: {
  /** Changes when a new screen shows. Within a screen the content only ever shrinks. */
  screen: string;
  center?: boolean;
  children: ReactNode;
}) {
  const outer = useRef<HTMLElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content) return;
    let scale = GROW;
    const fits = (s: number) => {
      content.style.fontSize = `${s}em`;
      const style = getComputedStyle(box);
      const room =
        box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      return content.offsetHeight <= room;
    };
    const shrink = () => {
      scale = window.matchMedia(PHONE).matches ? 1 : fitScale(fits, scale);
      content.style.fontSize = `${scale}em`;
    };
    const restart = () => {
      scale = Math.min(GROW, box.clientWidth / WIDTH_PER_SCALE);
      shrink();
    };
    restart();
    const observer = new ResizeObserver(shrink);
    observer.observe(content);
    window.addEventListener("resize", restart);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", restart);
    };
  }, [screen]);

  return (
    <section className={`tv-body ${center ? "center" : ""}`} ref={outer}>
      <div ref={inner}>{children}</div>
    </section>
  );
}
