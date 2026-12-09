import { useRef, useState } from "react";
import { readReply, problemMessage } from "../../lib/problem";
import { useMoney } from "../currency/currency.context";

type Card = { code: string; balance: number; expiresAt?: string | null; expired?: boolean };

const validDay = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Accra" }).format(new Date(iso)) : "";

/** A gift card at checkout. `owed` is the total after offers; the card pays what it can of it. */
export function useGiftCard(owed: number) {
  const [input, setInput] = useState("");
  const [card, setCard] = useState<Card | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  const used = card ? Math.round(Math.min(card.balance, owed) * 100) / 100 : 0;
  async function apply() {
    const id = ++request.current;
    if (!input.trim()) { setError("Enter your gift card code."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/cms/gift-cards/balance", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: input.trim() }),
      });
      const next = await readReply<Card>(response, "The gift card could not be checked. Please try again.");
      if (id !== request.current) return;
      if (!(next.balance > 0)) { setCard(null); setError("This gift card has been used up."); return; }
      if (next.expired) { setCard(null); setError(`This gift card expired on ${validDay(next.expiresAt)}.`); return; }
      setCard(next); setInput(next.code);
    } catch (reason) {
      if (id === request.current) { setCard(null); setError(problemMessage(reason, "The gift card could not be checked. Please try again.")); }
    } finally { if (id === request.current) setBusy(false); }
  }
  function remove() { request.current++; setCard(null); setInput(""); setError(""); setBusy(false); }
  return { input, setInput, card, used, busy, error, apply, remove, due: Math.round((owed - used) * 100) / 100 };
}

export function GiftCardField({ gift, disabled }: { gift: ReturnType<typeof useGiftCard>; disabled: boolean }) {
  const shown = useMoney();
  return <fieldset className="checkout-promo" disabled={disabled || gift.busy}>
    <label htmlFor="gift-card">Gift card</label>
    <div className="checkout-promo-entry"><input id="gift-card" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={24}
      placeholder="RMS-GIFT-XXXX-XXXX" value={gift.input}
      onChange={e => gift.setInput(e.target.value.toUpperCase())}
      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void gift.apply(); } }} />
      <button type="button" className="button dark" onClick={() => void gift.apply()}>{gift.busy ? "Checking…" : "Apply"}</button></div>
    {gift.card && <p role="status">Gift card applied · {shown(gift.used)} of {shown(gift.card.balance)} used{gift.card.balance > gift.used ? `, ${shown(gift.card.balance - gift.used)} stays on the card` : ""}{gift.card.expiresAt && gift.card.balance > gift.used ? ` until ${validDay(gift.card.expiresAt)}` : ""}. <button type="button" className="text-link" onClick={gift.remove}>Remove</button></p>}
    {gift.error && <p className="form-error" role="alert">{gift.error}</p>}
  </fieldset>;
}
