import { useLayoutEffect, useRef, type ReactNode } from "react";
import { fitScale } from "./fitScale";

/** Phones scroll instead: shrunk to one phone screen, nothing would be readable. */
const PHONE = "(max-width: 800px)";

/**
 * The part of the TV under the header. Nobody can scroll a TV, so when the content is
 * taller than the screen its font size shrinks until everything fits. All TV sizes are in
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
    let scale = 1;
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
      scale = 1;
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
