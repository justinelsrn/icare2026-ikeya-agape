"use client";

import { useEffect, useState } from "react";

const MIN_VISIBLE_MS = 1200; // let the 1 s logo animation play through once
const MAX_VISIBLE_MS = 2500; // never hold the app back longer than this, even on a slow load
const FADE_MS = 400; // keep in sync with .splash transition in globals.css

/**
 * Full-screen AGAPe logo splash, shown on every full page load and faded out once the page has
 * loaded. It is server-rendered so it covers the first paint.
 */
export function SplashLoader() {
  const [phase, setPhase] = useState<"visible" | "fading" | "gone">("visible");

  useEffect(() => {
    const shownAt = performance.now();
    let fadeTimer: number | undefined;
    let removeTimer: number | undefined;

    const dismiss = () => {
      if (fadeTimer !== undefined) return; // already dismissing
      const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - shownAt));
      fadeTimer = window.setTimeout(() => {
        setPhase("fading");
        removeTimer = window.setTimeout(() => setPhase("gone"), FADE_MS);
      }, wait);
    };

    if (document.readyState === "complete") dismiss();
    else window.addEventListener("load", dismiss, { once: true });
    const capTimer = window.setTimeout(dismiss, MAX_VISIBLE_MS);

    return () => {
      window.removeEventListener("load", dismiss);
      window.clearTimeout(capTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      className="splash"
      data-state={phase}
      role="status"
      aria-live="polite"
      aria-label="Loading AGAPe"
    >
      {/* Plain <img>: next/image would re-encode the animated GIF and drop its frames. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/agape-logo.gif"
        alt="AGAPe"
        width={1920}
        height={1080}
        fetchPriority="high"
        className="splash__logo"
      />
    </div>
  );
}
