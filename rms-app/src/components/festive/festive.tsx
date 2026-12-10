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

const art = (name: string) => `${import.meta.env.BASE_URL}festive/${name}.webp`;

/** A velvet bow on the homepage photo. */
export function FestiveRibbon() {
  const season = festiveSeason();
  if (!season) return null;
  return (
    <div className="festive-wrap" aria-hidden="true">
      <img className="festive-bow" src={art(season === "valentine" ? "valentine-big-bow" : "big-bow")} alt="" decoding="async" />
    </div>
  );
}


// Fixed positions so every visit looks the same and nothing bunches up. Mostly snow, with bows and cherries between.
// Phones hide every second one, so bows and cherries sit in the odd slots (1st, 5th, 7th, 11th, 13th) that stay.
const drifters = [
  { left: 4, size: 28, delay: -9, time: 34, kind: "bow" },
  { left: 10, size: 22, delay: 0, time: 26, kind: "snow" },
  { left: 17, size: 16, delay: -17, time: 22, kind: "snow" },
  { left: 24, size: 28, delay: -4, time: 30, kind: "snow" },
  { left: 31, size: 26, delay: -22, time: 36, kind: "cherry" },
  { left: 38, size: 18, delay: -12, time: 24, kind: "snow" },
  { left: 45, size: 26, delay: -27, time: 38, kind: "bow" },
  { left: 52, size: 26, delay: -6, time: 28, kind: "snow" },
  { left: 59, size: 20, delay: -19, time: 25, kind: "snow" },
  { left: 66, size: 30, delay: -2, time: 32, kind: "snow" },
  { left: 73, size: 24, delay: -14, time: 35, kind: "cherry" },
  { left: 80, size: 16, delay: -24, time: 23, kind: "snow" },
  { left: 87, size: 28, delay: -3, time: 37, kind: "bow" },
  { left: 93, size: 24, delay: -8, time: 27, kind: "snow" },
  { left: 97, size: 18, delay: -16, time: 24, kind: "snow" },
] as const;

/** Snowflakes, velvet bows and cherries drifting down every page (gem hearts, pink bows and heart cherries for Valentine's), never in the way of a tap. */
export function FestiveSky() {
  const season = festiveSeason();
  if (!season) return null;
  return (
    <div className="festive-sky" aria-hidden="true">
      {drifters.map((item, index) => {
        // Valentine's: gem hearts take the snowflakes' places, with pink bows and heart cherries.
        const name = season === "valentine"
          ? (item.kind === "snow" ? "valentine-heart" : `valentine-${item.kind}`)
          : (item.kind === "snow" ? "snowflake" : item.kind);
        const kind = season === "valentine" && item.kind === "snow" ? "heart" : item.kind;
        return (
          <span
            key={index}
            className={`festive-drifter is-${kind}`}
            style={{ left: `${item.left}%`, width: item.size, animationDuration: `${item.time}s`, animationDelay: `${item.delay}s` }}
          >
            <img src={art(name)} alt="" decoding="async" />
          </span>
        );
      })}
    </div>
  );
}
