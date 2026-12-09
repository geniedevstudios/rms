import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import type { GiftCardSettings } from "../../../shared/content.types";
import { useContent } from "../../app/content.context";
import { MediaField } from "../media/media-picker";
import { api } from "../../lib/api";

type GiftCard = {
  code: string; reference: string; status: "pending" | "active"; amount: number; balance: number;
  purchaserName: string; purchaserEmail: string; recipientName: string; recipientEmail: string;
  forSelf: boolean; message: string; deliverOn: string; createdAt: string; paidAt?: string;
  expiresAt?: string | null; expired?: boolean;
};

export const defaultGiftCards: GiftCardSettings = { enabled: false, amounts: [500, 1000, 2000, 3000], image: "", imageAlt: "" };
const cedis = (value: number) => `GH₵ ${value.toLocaleString("en-GH", { minimumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Gift card settings (published with the site) and the cards people have bought (live). */
export function GiftCardsEditor() {
  const { content, update } = useContent();
  const settings = content.giftCards ?? defaultGiftCards;
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const change = (fn: (s: GiftCardSettings) => void) =>
    update(c => { c.giftCards ??= structuredClone(defaultGiftCards); fn(c.giftCards); });
  function addAmount() {
    const value = Number(amount);
    if (!Number.isInteger(value) || value < 50 || value > 100000) { setError("Enter a whole number of cedis from 50 to 100,000."); return; }
    if (settings.amounts.includes(value)) { setError("That amount is already there."); return; }
    if (settings.amounts.length >= 8) { setError("Keep to 8 amounts."); return; }
    change(s => { s.amounts = [...s.amounts, value].sort((a, b) => a - b); });
    setAmount(""); setError("");
  }
  return <section className="panel promotion-gift-cards">
    <div className="promotion-section-heading"><div><h2>Gift cards</h2>
      <p className="muted">Sold at /gift-cards. The buyer chooses an amount, who it’s for, a message, and the day it’s emailed. It’s spent at checkout like money, over one order or several, within 90 days of arriving.</p></div></div>
    <label className="promotion-toggle"><input type="checkbox" checked={settings.enabled} onChange={e => change(s => { s.enabled = e.target.checked; })} /> Sell gift cards on the shop</label>
    <div className="gift-amounts" aria-label="Gift card amounts">
      {settings.amounts.map(value => <span className="gift-amount" key={value}>{cedis(value)}
        <button type="button" aria-label={`Remove ${cedis(value)}`} onClick={() => change(s => { s.amounts = s.amounts.filter(a => a !== value); })}><X size={13} /></button></span>)}
    </div>
    <div className="gift-amount-add">
      <input type="number" inputMode="numeric" min={50} max={100000} step={1} placeholder="Amount in GH₵" value={amount}
        onChange={e => setAmount(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addAmount(); } }} />
      <button type="button" className="button secondary" onClick={addAmount}><Plus size={15} /> Add amount</button>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    <MediaField label="Photograph on the gift card page (optional)" value={settings.image} onChange={m => change(s => { s.image = m.url; s.imageAlt = m.alt; })} />
    {settings.image && <button className="text-button" onClick={() => change(s => { s.image = ""; s.imageAlt = ""; })}>Remove photograph</button>}
    <GiftCardsSold />
  </section>;
}

function GiftCardsSold() {
  const [cards, setCards] = useState<GiftCard[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<GiftCard[]>("gift-cards").then(setCards).catch(reason => setError(reason instanceof Error ? reason.message : "Gift cards could not be loaded."));
  }, []);
  const paid = (cards ?? []).filter(c => c.status === "active");
  return <div className="gift-cards-sold">
    <h3>Bought</h3>
    {error ? <p className="error">{error}</p> : !cards ? <p className="muted">Loading…</p> : !paid.length ? <p className="promotion-empty">No gift cards bought yet.</p> :
      <div className="table-scroll"><table className="gift-card-table">
        <thead><tr><th>Code</th><th>Amount</th><th>Left</th><th>For</th><th>Bought by</th><th>Sending</th><th>Expires</th></tr></thead>
        <tbody>{paid.map(c => <tr key={c.code}>
          <td><code>{c.code}</code></td>
          <td>{cedis(c.amount)}</td>
          <td>{c.balance > 0 ? cedis(c.balance) : <span className="muted">Used up</span>}</td>
          <td>{c.forSelf ? <span className="muted">Themself</span> : <>{c.recipientName}<br /><small className="muted">{c.recipientEmail}</small></>}</td>
          <td>{c.purchaserName}<br /><small className="muted">{c.purchaserEmail}</small></td>
          <td>{c.deliverOn ? day(c.deliverOn) : c.paidAt ? `Sent ${day(c.paidAt)}` : "Right away"}</td>
          <td>{!c.expiresAt ? "—" : c.expired ? <span className="muted">Expired {day(c.expiresAt)}</span> : day(c.expiresAt)}</td>
        </tr>)}</tbody>
      </table></div>}
  </div>;
}
