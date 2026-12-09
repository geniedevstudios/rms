import { useEffect } from "react";
import { siteContent } from "../../content/content";
import "./festive.styles.css";

type Season = "christmas" | "valentine";
const known = (value: string | null): value is Season => value === "christmas" || value === "valentine";

/** The look to show now: set in the studio with dates (Ghana time), or ?festive=… to preview one. */
function festiveSeason(): Season | "" {
  const asked = new URLSearchParams(window.location.search).get("festive");
  if (asked === "off") return "";
  if (known(asked)) return asked;
  const today = new Date().toISOString().slice(0, 10);
  const looks = (siteContent.festive ?? []).filter((look) => look.enabled && look.from <= today && today <= look.until);
  return (looks.find((look) => look.season === "christmas") ?? looks[0])?.season ?? "";
}

/** A satin ribbon wrapped down the homepage photo, tied in a bow. */
export function FestiveRibbon() {
  const season = festiveSeason();
  if (!season) return null;
  return (
    <div className="festive-wrap" aria-hidden="true">
      <span className="festive-ribbon" />
      <svg className="festive-bow" viewBox="0 0 160 120">
        <defs>
          <linearGradient id="satin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--festive-light)" />
            <stop offset=".45" stopColor="var(--festive)" />
            <stop offset="1" stopColor="var(--festive-deep)" />
          </linearGradient>
          <linearGradient id="satinSide" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--festive-deep)" />
            <stop offset=".5" stopColor="var(--festive-light)" />
            <stop offset="1" stopColor="var(--festive-deep)" />
          </linearGradient>
        </defs>
        {/* Tails */}
        <path d="M74 58 C68 78 58 96 46 116 L60 110 L66 120 C74 100 79 80 80 62Z" fill="url(#satinSide)" />
        <path d="M86 58 C92 78 102 96 114 116 L100 110 L94 120 C86 100 81 80 80 62Z" fill="url(#satinSide)" />
        {/* Loops */}
        <path d="M80 52 C60 22 22 8 12 26 C4 42 20 64 46 66 C60 67 72 62 80 56Z" fill="url(#satin)" />
        <path d="M80 52 C100 22 138 8 148 26 C156 42 140 64 114 66 C100 67 88 62 80 56Z" fill="url(#satin)" />
        {/* Inner folds */}
        <path d="M78 53 C62 36 38 30 30 38 C40 40 58 46 74 57Z" fill="var(--festive-deep)" opacity=".55" />
        <path d="M82 53 C98 36 122 30 130 38 C120 40 102 46 86 57Z" fill="var(--festive-deep)" opacity=".55" />
        {/* Sheen */}
        <path d="M22 26 C34 18 54 24 66 38" stroke="#fff" strokeOpacity=".28" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M138 26 C126 18 106 24 94 38" stroke="#fff" strokeOpacity=".28" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {/* Knot */}
        <rect x="70" y="44" width="20" height="20" rx="6" fill="url(#satin)" />
        <rect x="70" y="44" width="20" height="20" rx="6" fill="none" stroke="var(--festive-deep)" strokeOpacity=".5" />
      </svg>
    </div>
  );
}

// Fixed positions so every visit looks the same and nothing bunches up.
const drifters = [
  { left: 4, size: 12, delay: 0, time: 26, kind: "star" },
  { left: 13, size: 26, delay: -9, time: 34, kind: "bow" },
  { left: 22, size: 9, delay: -17, time: 22, kind: "star" },
  { left: 31, size: 15, delay: -4, time: 30, kind: "star" },
  { left: 40, size: 24, delay: -22, time: 36, kind: "bow" },
  { left: 49, size: 10, delay: -12, time: 24, kind: "star" },
  { left: 58, size: 14, delay: -27, time: 28, kind: "star" },
  { left: 67, size: 27, delay: -6, time: 38, kind: "bow" },
  { left: 76, size: 11, delay: -19, time: 25, kind: "star" },
  { left: 85, size: 16, delay: -2, time: 32, kind: "star" },
  { left: 93, size: 24, delay: -14, time: 35, kind: "bow" },
  { left: 97, size: 9, delay: -24, time: 23, kind: "star" },
] as const;

/** Small gold stars and satin bows drifting down every page, behind dialogs and never in the way of a tap. */
export function FestiveSky() {
  const season = festiveSeason();
  // The top bar's colours come from this attribute on the page.
  useEffect(() => {
    if (season) document.documentElement.dataset.festive = season;
    else delete document.documentElement.dataset.festive;
  }, [season]);
  if (!season) return null;
  return (
    <div className="festive-sky" aria-hidden="true">
      {drifters.map((item, index) => (
        <span
          key={index}
          className={`festive-drifter is-${item.kind}`}
          style={{ left: `${item.left}%`, width: item.size, height: item.size, animationDuration: `${item.time}s`, animationDelay: `${item.delay}s` }}
        >
          {item.kind === "bow" && season === "valentine" ? (
            // Valentine's: hearts take the bows' places.
            <svg viewBox="0 0 24 22"><path d="M12 21 C5 15 1 11 1 6.5 C1 3 3.6 1 6.6 1 C9 1 10.8 2.4 12 4.4 C13.2 2.4 15 1 17.4 1 C20.4 1 23 3 23 6.5 C23 11 19 15 12 21Z" /></svg>
          ) : item.kind === "star" ? (
            <svg viewBox="0 0 20 20"><path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z" /></svg>
          ) : (
            <svg viewBox="0 0 24 20">
              <path d="M12 9 C8 2 1 2 1 7 C1 12 8 12 12 10Z M12 9 C16 2 23 2 23 7 C23 12 16 12 12 10Z" />
              <path d="M11 10 L7 19 L9 18 L11 19Z M13 10 L17 19 L15 18 L13 19Z" />
              <circle cx="12" cy="9.5" r="2" />
            </svg>
          )}
        </span>
      ))}
    </div>
  );
}
