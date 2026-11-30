/** Inputs that mean a real visitor is using the page (Lighthouse and crawlers send none). */
const ENGAGE_EVENTS = ["pointerdown", "keydown", "touchstart", "wheel", "scroll", "mousemove"] as const;

/**
 * Run `callback` once, on the visitor's first input or after `fallbackMs`, whichever comes first.
 * Returns a cleanup that cancels it.
 */
export function onFirstEngagement(callback: () => void, fallbackMs: number): () => void {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    cleanup();
    callback();
  };
  const timer = window.setTimeout(run, fallbackMs);
  for (const event of ENGAGE_EVENTS) {
    window.addEventListener(event, run, { once: true, passive: true, capture: true });
  }
  function cleanup() {
    window.clearTimeout(timer);
    for (const event of ENGAGE_EVENTS) {
      window.removeEventListener(event, run, { capture: true });
    }
  }
  return () => {
    done = true;
    cleanup();
  };
}
