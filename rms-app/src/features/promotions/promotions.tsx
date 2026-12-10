import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { siteContent } from "../../content/content";
import { defaultPromotions } from "../../shared/promotions";
import type { PromotionAdvert } from "../../shared/content.types";
import { Link } from "../../routing/link";
import { Overlay } from "../../components/overlay/overlay";
import { useDialogs } from "../../components/dialogs/dialogs.context";
import { useRoute } from "../../routing/use-route";
import "./promotions.styles.css";

export function AnnouncementBar() {
  const banner = (siteContent.promotions ?? defaultPromotions).banner;
  if (!banner.enabled) return null;
  return <div className="announcement"><span>{banner.message}</span>{banner.buttonLabel &&
    <Link to={banner.buttonHref}>{banner.buttonLabel} <ArrowRight size={12} /></Link>}
  </div>;
}

const turnKey = "rms-popup-turn";
// Chosen once per page load, even if React renders twice.
let chosen: { popup: PromotionAdvert | undefined } | null = null;

/** One pop-up per page load. With several switched on, each visit shows the next one in turn. */
function choosePopup() {
  chosen ??= { popup: pickPopup() };
  return chosen.popup;
}
function pickPopup() {
  const promotions = siteContent.promotions;
  const live = [promotions?.popup, ...(promotions?.morePopups ?? [])].filter(
    (ad): ad is NonNullable<typeof ad> => Boolean(ad?.enabled),
  );
  if (live.length < 2) return live[0];
  let turn = 0;
  try {
    turn = Number(localStorage.getItem(turnKey)) || 0;
    localStorage.setItem(turnKey, String((turn + 1) % live.length));
  } catch {
    turn = Math.floor(Math.random() * live.length);
  }
  return live[turn % live.length];
}

export function PromotionPopup() {
  // Chosen once per page load, so the pop-up doesn't change while it is open.
  const [popup] = useState(choosePopup);
  const route = useRoute();
  const { dialog } = useDialogs();
  const excluded = /^\/(checkout|confirmation)(\/|\?|$)/.test(route);
  const [dismissed, setDismissed] = useState(excluded);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!popup?.enabled || dismissed || excluded || dialog) return;
    const timer = window.setTimeout(() => setReady(true), 900);
    return () => window.clearTimeout(timer);
  }, [popup?.enabled, dismissed, excluded, dialog]);
  if (!popup?.enabled || dismissed || excluded || dialog || !ready) return null;
  const topLine = popup.topLine ?? "An invitation from RMS";
  return <Overlay title={topLine.trim() || popup.title} quietTitle={!topLine.trim()} popup onClose={() => setDismissed(true)}>
    <div className="store-promotion">
      {popup.image && <img src={popup.image} alt={popup.imageAlt} />}
      <div className="store-promotion-copy"><span className="eyebrow">RIVERMINDSTYLE</span>
        <h2>{popup.title}</h2><p>{popup.message}</p>
        {popup.buttonLabel && <Link className="button dark" to={popup.buttonHref}>{popup.buttonLabel}<ArrowRight size={16} /></Link>}
        <button className="text-link" onClick={() => setDismissed(true)}>Continue exploring</button>
      </div>
      {popup.cornerImage && <img className={`store-promotion-corner is-${popup.cornerSide ?? "left"}`} src={popup.cornerImage} alt="" aria-hidden="true" />}
    </div>
  </Overlay>;
}
