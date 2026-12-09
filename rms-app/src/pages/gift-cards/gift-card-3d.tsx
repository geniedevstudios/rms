import { useRef, type PointerEvent } from "react";
import { money } from "../../lib/format-currency";

export type GiftDesign = "burgundy" | "pearl";

/** The gift card, shown in 3D. Follows the mouse, turns over to show the note. */
export function GiftCard3D({
  amount, recipient, purchaser, forSelf, message, design, code, flipped = false, photo,
}: {
  amount: number; recipient: string; purchaser: string; forSelf: boolean; message: string;
  design: GiftDesign; code?: string; flipped?: boolean; photo?: string;
}) {
  const card = useRef<HTMLDivElement>(null);
  function tilt(event: PointerEvent<HTMLDivElement>) {
    const el = card.current;
    if (!el || event.pointerType !== "mouse" || flipped || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = event.currentTarget.getBoundingClientRect();
    el.style.setProperty("--ry", `${((event.clientX - box.left) / box.width - 0.5) * 26}deg`);
    el.style.setProperty("--rx", `${-((event.clientY - box.top) / box.height - 0.5) * 18}deg`);
  }
  function rest() {
    card.current?.style.removeProperty("--rx");
    card.current?.style.removeProperty("--ry");
  }
  const forName = (forSelf ? purchaser : recipient).trim();
  return (
    <div className={`gift-stage${photo ? " has-photo" : ""}`} onPointerMove={tilt} onPointerLeave={rest}
      style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
      {!photo && <div className="gift-orbit" aria-hidden="true" />}
      <div className="gift-position">
        <div ref={card} className={`gift-card3d is-${design}${flipped ? " is-flipped" : ""}`}
          role="img" aria-label={`RIVERMINDSTYLE gift card, ${money(amount)}${forName ? `, for ${forName}` : ""}`}>
          <div className="gift-side gift-front" aria-hidden="true">
            <div className="gift-grain" />
            <div className="gift-top">
              <span className="gift-brand">RMS<small>RIVERMINDSTYLE</small></span>
              <span className="gift-kind">GIFT CARD<b>A CHAPTER OF YOUR OWN</b></span>
            </div>
            <strong className="gift-amount">{money(amount)}</strong>
            <div className="gift-bottom">
              <span><small>{forSelf ? "RESERVED FOR" : "FOR"}</small><em>{forName || "SOMEONE YOU LOVE"}</em></span>
              {forSelf
                ? <span className="gift-seal"><i /><i /></span>
                : <span className="gift-from"><small>FROM</small><em>{purchaser.trim() || "YOU"}</em></span>}
            </div>
            <div className="gift-shine" />
          </div>
          <div className="gift-side gift-back" aria-hidden="true">
            <div className="gift-grain" />
            <small className="gift-back-label">{forSelf ? "A NOTE TO YOURSELF" : purchaser.trim() ? `A NOTE FROM ${purchaser.trim().toUpperCase()}` : "A NOTE"}</small>
            <p className="gift-note">{message.trim() || (forSelf ? "A piece for all you’re becoming." : "Your message appears here.")}</p>
            <div className="gift-back-bottom">
              <span>{code || "THE CODE ARRIVES BY EMAIL"}</span>
              <span>RIVERMINDSTYLE.COM</span>
            </div>
          </div>
        </div>
        <div className="gift-shadow" aria-hidden="true" />
      </div>
    </div>
  );
}
