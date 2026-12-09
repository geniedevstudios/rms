import { ArrowUpRight } from "lucide-react";
import type { FestiveLook } from "../../../shared/content.types";
import { useContent } from "../../app/content.context";
import { Field } from "../../components/ui";

const today = () => new Date().toISOString().slice(0, 10);
const storefront = (import.meta.env.VITE_STOREFRONT_URL || "http://127.0.0.1:5173/").replace(/\/?$/, "/");
const shortDay = (value: string) =>
  new Date(`${value}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** This year's dates, or next year's once they have passed. */
function upcoming(fromMonthDay: string, untilMonthDay: string) {
  const year = new Date().getUTCFullYear();
  const until = `${year}-${untilMonthDay}`;
  const next = until < today() ? year + 1 : year;
  return { from: `${next}-${fromMonthDay}`, until: `${next}-${untilMonthDay}` };
}

const seasons: { season: FestiveLook["season"]; name: string; about: string; swatch: string; dates: () => { from: string; until: string } }[] = [
  {
    season: "christmas",
    name: "Christmas",
    about: "Claret satin top bar, a ribbon and bow on the homepage photo, and gold stars and bows drifting down every page.",
    swatch: "#7d1b2a",
    dates: () => upcoming("12-01", "12-31"),
  },
  {
    season: "valentine",
    name: "Valentine’s",
    about: "Rose-pink satin top bar, a pink ribbon and bow on the homepage photo, and rose-gold stars and hearts drifting down every page.",
    swatch: "#c9798a",
    dates: () => upcoming("02-01", "02-15"),
  },
];

function status(look: FestiveLook | undefined) {
  if (!look?.enabled) return { label: "Off", tone: "" };
  if (look.until < today()) return { label: "Ended · set new dates", tone: "" };
  if (look.from > today()) return { label: `Starts ${shortDay(look.from)}`, tone: "amber" };
  return { label: "Showing now", tone: "green" };
}

/** Seasonal dressing for the shop. Each look shows between its dates once switched on and published. */
export function FestiveLooks() {
  const { content, update } = useContent();
  const looks = content.festive ?? [];
  const change = (season: FestiveLook["season"], patch: Partial<FestiveLook>) =>
    update((c) => {
      const list = c.festive ?? [];
      const current = list.find((look) => look.season === season);
      if (current) Object.assign(current, patch);
      else list.push({ season, enabled: false, ...seasons.find((item) => item.season === season)!.dates(), ...patch });
      c.festive = list;
    });
  return (
    <section className="panel promotion-festive">
      <div className="promotion-section-heading">
        <div>
          <h2>Festive look</h2>
          <p className="muted">
            Dress the shop for the season. A look shows from the start of its first day to the end of its last day, Ghana time, then the
            shop goes back to normal on its own. If both overlap, Christmas shows.
          </p>
        </div>
      </div>
      <div className="festive-looks">
        {seasons.map((item) => {
          const look = looks.find((entry) => entry.season === item.season);
          const dates = look ?? item.dates();
          const state = status(look);
          return (
            <article className={`festive-look${look?.enabled ? " is-on" : ""}`} key={item.season}>
              <div className="festive-look-heading">
                <i style={{ background: item.swatch }} aria-hidden="true" />
                <h3>{item.name}</h3>
                <span className={`badge ${state.tone}`}>{state.label}</span>
              </div>
              <p className="muted">{item.about}</p>
              <label className="promotion-toggle">
                <input type="checkbox" checked={!!look?.enabled} onChange={(event) => change(item.season, { enabled: event.target.checked })} />
                Show the {item.name} look
              </label>
              <div className="form-grid">
                <Field label="From">
                  <input
                    type="date"
                    value={dates.from}
                    onChange={(event) => event.target.value && change(item.season, { from: event.target.value })}
                  />
                </Field>
                <Field label="Until">
                  <input
                    type="date"
                    value={dates.until}
                    min={dates.from}
                    onChange={(event) => event.target.value && change(item.season, { until: event.target.value })}
                  />
                </Field>
              </div>
              {dates.from > dates.until && <p className="error" role="alert">The start date must be on or before the end date.</p>}
              <a className="text-button festive-preview" href={`${storefront}?festive=${item.season}#/`} target="_blank" rel="noreferrer">
                Preview on the shop <ArrowUpRight size={14} />
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
}
