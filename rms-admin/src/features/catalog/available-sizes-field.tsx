import { useState } from "react";
import chart from "../../../shared/size-guide.json";
import { letterSizes, numberSizes, shortSize } from "../../../shared/product-sizes.mjs";
import type { SizeStock } from "../../../shared/content.types";
import "./available-sizes-field.styles.css";

type Draft = Record<string, { made: string; left: string }>;

// Each size the studio can tick, with the conversion shown beneath it.
const letterOptions = chart.map((group) => ({
  size: group.size,
  name: group.size,
  hint: `UK ${group.measurements.map((row) => row.uk).join(" / ")}`,
}));
const numberOptions = chart.flatMap((group) =>
  group.measurements.map((row) => ({ size: `UK ${row.uk}`, name: String(row.uk), hint: `US ${row.us} · ${group.size}` })),
);

function parseQty(value: string) {
  if (!/^\d{1,4}$/.test(value)) return null;
  const number = Number(value);
  return number <= 9999 ? number : null;
}

function draftFrom(sizes: string[], stock: SizeStock[] | undefined): Draft {
  return Object.fromEntries(
    sizes.map((size) => {
      const entry = stock?.find((item) => item.size === size);
      // A pre-order size shows as empty boxes, just as it was entered.
      const counted = entry && !entry.preorder;
      return [size, { made: counted ? String(entry.made) : "", left: counted ? String(entry.left) : "" }];
    }),
  );
}

export function AvailableSizesField({
  sizes,
  stock,
  trackStock,
  sizing,
  onChange,
}: {
  sizes: string[];
  sizing: "letters" | "uk";
  stock?: SizeStock[];
  trackStock: boolean;
  onChange: (sizes: string[], stock?: SizeStock[]) => void;
}) {
  const [chosen, setChosen] = useState(sizes);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(sizes, stock));
  const [everySize, setEverySize] = useState("");
  const options = sizing === "uk" ? numberOptions : letterOptions;
  const allSizes = sizing === "uk" ? numberSizes : letterSizes;
  function emit(nextChosen: string[], nextDraft: Draft) {
    setChosen(nextChosen);
    setDraft(nextDraft);
    const ordered = allSizes.filter((size) => nextChosen.includes(size));
    if (!trackStock) {
      onChange(ordered);
      return;
    }
    const nextStock = ordered.flatMap((size) => {
      const row = nextDraft[size] ?? { made: "", left: "" };
      // Both boxes empty: this size is taken as a pre-order.
      if (row.made.trim() === "" && row.left.trim() === "") return [{ size, made: 0, left: 0, preorder: true as const }];
      const made = parseQty(row.made);
      const left = parseQty(row.left);
      return made == null || left == null ? [] : [{ size, made, left }];
    });
    onChange(ordered, nextStock);
  }
  function toggle(size: string, on: boolean) {
    const nextChosen = on ? [...chosen, size] : chosen.filter((item) => item !== size);
    const nextDraft = { ...draft };
    if (on && !nextDraft[size]) nextDraft[size] = { made: "", left: "" };
    if (!on) delete nextDraft[size];
    emit(nextChosen, nextDraft);
  }
  function changeMade(size: string, made: string) {
    const row = draft[size] ?? { made: "", left: "" };
    const follow = row.left === "" || row.left === row.made;
    emit(chosen, { ...draft, [size]: { made, left: follow ? made : row.left } });
  }
  // One number for every size: fills "Made" for each chosen size (all sizes if none are chosen yet).
  // "Left" follows along unless it has already moved away from "Made" through orders.
  function applyEverySize() {
    if (parseQty(everySize) == null) return;
    const targets = chosen.length ? chosen : [...allSizes];
    const nextDraft = { ...draft };
    for (const size of targets) {
      const row = nextDraft[size] ?? { made: "", left: "" };
      const follow = row.left === "" || row.left === row.made;
      nextDraft[size] = { made: everySize, left: follow ? everySize : row.left };
    }
    emit(chosen.length ? chosen : targets, nextDraft);
  }
  return (
    <fieldset className="available-sizes-field">
      <legend>Available sizes</legend>
      <p>
        {trackStock
          ? "Choose each size you offer, then enter how many you made and how many are left. A paid order reduces what is left. Leave both empty to take that size as a pre-order."
          : "Choose the sizes customers can order. Leave all unchecked to mark this piece as sold out."}
      </p>
      {trackStock && (
        <div className="every-size">
          <label>
            Same for every size
            <input
              type="number"
              min="0"
              max="9999"
              step="1"
              inputMode="numeric"
              enterKeyHint="done"
              placeholder="e.g. 5"
              value={everySize}
              onChange={(event) => setEverySize(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                applyEverySize();
              }}
            />
          </label>
          <button
            type="button"
            className="button"
            disabled={parseQty(everySize) == null}
            onClick={applyEverySize}
          >
            {chosen.length ? `Apply to ${chosen.length} size${chosen.length === 1 ? "" : "s"}` : "Apply to all sizes"}
          </button>
        </div>
      )}
      <div className={`available-sizes-options${trackStock ? " tracks-stock" : ""}`}>
        {options.map((group) => {
          const on = chosen.includes(group.size);
          const row = draft[group.size] ?? { made: "", left: "" };
          return (
            <div key={group.size} className={on ? "is-on" : ""}>
              <label>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(event) => toggle(group.size, event.target.checked)}
                />
                <span>
                  <strong>{group.name}</strong>
                  <small>{group.hint}</small>
                </span>
              </label>
              {trackStock && on && (
                <div className="size-stock">
                  <label>
                    Made
                    <input
                      type="number"
                      min="0"
                      max="9999"
                      step="1"
                      inputMode="numeric"
                      aria-label={`How many size ${shortSize(group.size)} were made`}
                      value={row.made}
                      onChange={(event) => changeMade(group.size, event.target.value)}
                    />
                  </label>
                  <label>
                    Left
                    <input
                      type="number"
                      min="0"
                      max="9999"
                      step="1"
                      inputMode="numeric"
                      aria-label={`How many size ${shortSize(group.size)} are left`}
                      value={row.left}
                      onChange={(event) =>
                        emit(chosen, {
                          ...draft,
                          [group.size]: { ...row, left: event.target.value },
                        })
                      }
                    />
                  </label>
                  {row.made.trim() === "" && row.left.trim() === "" && (
                    <small className="size-preorder">Pre-order</small>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="available-sizes-actions">
        <button
          type="button"
          className="text-button"
          onClick={() => {
            const nextDraft = { ...draft };
            for (const size of allSizes)
              if (!nextDraft[size]) nextDraft[size] = { made: "", left: "" };
            emit([...allSizes], nextDraft);
          }}
        >
          Select all
        </button>
        <button type="button" className="text-button" onClick={() => emit([], {})}>
          Clear sizes
        </button>
      </div>
    </fieldset>
  );
}
