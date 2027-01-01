"use client";

import { useEffect, useState } from "react";

const KEY = "tafel-theme";

export default function ThemeToggle() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    // Sync with the value the inline script applied before first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLight(document.documentElement.dataset.lpTheme === "light");
  }, []);

  const toggle = () => {
    const next = light ? "dark" : "light";
    document.documentElement.dataset.lpTheme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the toggle still works for this visit.
    }
    setLight(!light);
  };

  return (
    <button
      type="button"
      className="lp-theme"
      onClick={toggle}
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      title="Light or dark"
    >
      {light ? (
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </g>
        </svg>
      )}
    </button>
  );
}

/** Inline script that applies the saved theme before first paint. */
export const themeBootScript = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.lpTheme=t;}catch(e){}`;
