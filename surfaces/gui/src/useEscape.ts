import { useEffect, useRef } from "react";

const layers: (() => void)[] = [];

window.addEventListener("keydown", (e) => {
  // A field that used Escape itself (cancel an edit, close its menu) prevents the default.
  if (e.key === "Escape" && !e.defaultPrevented) layers[layers.length - 1]?.();
});

/** Close on Escape, topmost layer only: a dialog inside a window closes before the window does. */
export function useEscape(onEscape: () => void, active = true) {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const close = () => latest.current();
    layers.push(close);
    return () => {
      layers.splice(layers.indexOf(close), 1);
    };
  }, [active]);
}
