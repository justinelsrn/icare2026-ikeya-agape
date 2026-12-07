"use client";

import { useEffect, useState } from "react";

import { SPLASH_SEEN_KEY } from "./splash-key";

const MIN_VISIBLE_MS = 1200; // let the 1 s logo animation play through once
const MAX_VISIBLE_MS = 2500; // never hold the app back longer than this, even on a slow load
const FADE_MS = 400; // keep in sync with .splash transition in globals.css

/**
 * Full-screen AGAPe logo splash, shown on the first page load of a session and faded out once the
 * page has loaded. It is server-rendered so it covers the first paint; the inline script in
 * layout.tsx hides it before paint on repeat loads (data-splash="seen" on <html>).
 */
export function SplashLoader() {
  const [phase, setPhase] = useState<"visible" | "fading" | "gone">("visible");

  useEffect(() => {
    // Repeat load: the html[data-splash="seen"] rule in globals.css already hides the splash.
    if (document.documentElement.dataset.splash === "seen") return;

    const shownAt = performance.now();
    let fadeTimer: number | undefined;
    let removeTimer: number | undefined;

    const dismiss = () => {
      if (fadeTimer !== undefined) return; // already dismissing
      const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - shownAt));
      fadeTimer = window.setTimeout(() => {
        setPhase("fading");
        try {
          sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
        } catch {
          // Storage blocked (private mode): the splash simply shows again next load.
        }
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
