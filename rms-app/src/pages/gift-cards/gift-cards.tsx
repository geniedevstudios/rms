import { useState, type FormEvent } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { siteContent } from "../../content/content";
import { Link } from "../../routing/link";
import { useMoney } from "../../features/currency/currency.context";
import { CurrencyNote } from "../../features/currency/currency-select";
import { money } from "../../lib/format-currency";
import { openPaystack, preparePaystack } from "../../features/payments/paystack";
import { readReply, problemMessage } from "../../lib/problem";
import { optimizedImage } from "../../shared/media-url.mjs";
import { WheelDatePicker, accraToday } from "../../shared/wheel-picker";
import { GiftCard3D, type GiftDesign } from "./gift-card-3d";
import "../checkout/checkout.styles.css";
import "./gift-cards.styles.css";

type Issued = {
  code: string; amount: number; forSelf: boolean; recipientName: string; recipientEmail: string;
  deliverOn: string; purchaserName: string; message: string; design: GiftDesign;
};

async function post<T>(path: string, body: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return readReply<T>(response, "The gift card could not be bought. Please try again.");
}
const shift = (day: string, count: number) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + count)).toISOString().slice(0, 10);
};
const written = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const finishes: { id: GiftDesign; label: string }[] = [
  { id: "burgundy", label: "Burgundy" },
  { id: "pearl", label: "Pearl" },
];

export function GiftCards() {
  const settings = siteContent.giftCards;
  const shown = useMoney();
  const amounts = settings?.amounts ?? [];
  const today = accraToday();
  const [amount, setAmount] = useState(amounts[1] ?? amounts[0] ?? 0);
  const [forSelf, setForSelf] = useState(false);
  const [later, setLater] = useState(false);
  const [deliverOn, setDeliverOn] = useState(() => shift(today, 1));
  const [recipientName, setRecipientName] = useState("");
  const [purchaserName, setPurchaserName] = useState("");
  const [message, setMessage] = useState("");
  const [design, setDesign] = useState<GiftDesign>("burgundy");
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unconfirmed, setUnconfirmed] = useState("");
  const [issued, setIssued] = useState<Issued | null>(null);

  if (!settings?.enabled || !amounts.length)
    return <section className="empty-page">
      <span className="eyebrow">THE GIFT CARD</span>
      <h1>Gift cards are on their way.</h1>
      <p>Come back soon, or write to hello@rivermindstyle.com.</p>
      <Link to="/shop" className="button dark">Explore the shop <ArrowRight size={16} /></Link>
    </section>;

  async function confirm(reference: string) {
    const card = await post<Issued>("/api/cms/gift-cards/confirm", { reference });
    setUnconfirmed("");
    setIssued(card);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function buy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) || "").trim();
    setBusy(true);
    setError("");
    let paidReference = "";
    try {
      const started = await post<{ accessCode: string; reference: string }>("/api/cms/gift-cards", {
        amount, forSelf, design, message: message.trim(),
        purchaserName: purchaserName.trim(), purchaserEmail: text("purchaserEmail"),
        recipientName: recipientName.trim(), recipientEmail: text("recipientEmail"),
        deliverOn: !forSelf && later ? deliverOn : "",
      });
      await preparePaystack();
      paidReference = await openPaystack(started.accessCode, started.reference);
      await confirm(paidReference);
    } catch (reason) {
      if (paidReference) { setUnconfirmed(paidReference); return; }
      setError(problemMessage(reason, "The gift card could not be bought. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  async function checkAgain() {
    setBusy(true);
    setError("");
    try { await confirm(unconfirmed); }
    catch { setError("We still can’t confirm it. Please wait a moment and check again."); }
    finally { setBusy(false); }
  }

  if (issued)
    return <section className="section gift-page gift-done">
      <span className="gift-done-mark"><Check size={20} /></span>
      <span className="eyebrow">THE GIFT CARD</span>
      <h1>{issued.forSelf ? "Your gift card is ready." : issued.deliverOn ? `Set for ${written(issued.deliverOn)}.` : "Your gift is on its way."}</h1>
      <p>{issued.forSelf
        ? "We’ve emailed it to you as well. Enter the code under Gift card at checkout."
        : issued.deliverOn
          ? `We’ll email it to ${issued.recipientName} on the morning of ${written(issued.deliverOn)}. The code goes only to them, so it stays a surprise. Your receipt is in your inbox.`
          : `We’ve emailed it to ${issued.recipientName}. The code goes only to them, so it stays a surprise. Your receipt is in your inbox.`}</p>
      <GiftCard3D amount={issued.amount} recipient={issued.recipientName} purchaser={issued.purchaserName}
        forSelf={issued.forSelf} message={issued.message} design={issued.design} code={issued.code} />
      {issued.code && <p className="gift-code" aria-label="Your gift card code"><small>YOUR CODE</small><span>{issued.code}</span></p>}
      <Link to="/shop" className="button dark">Explore the shop <ArrowRight size={16} /></Link>
    </section>;

  return <section className="section checkout gift-page">
    <div className="gift-layout">
      <div className="gift-visual">
        <GiftCard3D amount={amount} recipient={recipientName} purchaser={purchaserName} forSelf={forSelf}
          message={message} design={design} flipped={flipped}
          photo={settings.image ? optimizedImage(settings.image, 1200) : undefined} />
        <div className="gift-controls">
          <div className="gift-finish" role="group" aria-label="Card colour">
            {finishes.map((f) => (
              <button key={f.id} type="button" className={`gift-swatch is-${f.id}`} aria-pressed={design === f.id}
                aria-label={f.label} onClick={() => setDesign(f.id)} />
            ))}
            <span>{finishes.find((f) => f.id === design)?.label}</span>
          </div>
          <button type="button" className="gift-turn" onClick={() => setFlipped((v) => !v)}>
            <RotateCcw size={14} /><span>{flipped ? "Show the front" : "Turn the card"}</span>
          </button>
        </div>
      </div>
      <form className="gift-form" onSubmit={buy}>
        <span className="eyebrow">THE GIFT CARD</span>
        <h1>For someone you love.</h1>
        <p className="gift-lead">Spend it on any piece, over one order or several. Sent by email, right away or on the day you choose.</p>

        <fieldset className="gift-choice" disabled={busy}>
          <legend>Amount</legend>
          <div className="gift-options">
            {amounts.map((value) => (
              <label key={value} className={amount === value ? "is-chosen" : ""}>
                <input type="radio" name="amount" checked={amount === value} onChange={() => setAmount(value)} />
                {shown(value)}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="gift-choice" disabled={busy}>
          <legend>Who is it for?</legend>
          <div className="gift-options gift-two">
            <label className={!forSelf ? "is-chosen" : ""}><input type="radio" name="for" checked={!forSelf} onChange={() => setForSelf(false)} />Someone else</label>
            <label className={forSelf ? "is-chosen" : ""}><input type="radio" name="for" checked={forSelf} onChange={() => setForSelf(true)} />Myself</label>
          </div>
        </fieldset>

        {!forSelf && <>
          <h2>Their details</h2>
          <div className="form-row">
            <label>Their name<input name="recipientName" required maxLength={80} autoComplete="off" value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)} onFocus={() => setFlipped(false)} /></label>
            <label>Their email<input name="recipientEmail" type="email" required maxLength={254} autoComplete="off" autoCapitalize="none"
              onFocus={() => setFlipped(false)} /></label>
          </div>
          <label>A message (optional)
            <textarea name="message" maxLength={400} value={message} onChange={(e) => setMessage(e.target.value)}
              onFocus={() => setFlipped(true)} placeholder="Happy birthday. Something for you, from me." />
            <small className="gift-count">{message.length}/400 · shown on the back of the card</small>
          </label>
          <fieldset className="gift-choice" disabled={busy}>
            <legend>When should we send it?</legend>
            <div className="gift-options gift-two">
              <label className={!later ? "is-chosen" : ""}><input type="radio" name="when" checked={!later} onChange={() => setLater(false)} />Right after payment</label>
              <label className={later ? "is-chosen" : ""}><input type="radio" name="when" checked={later} onChange={() => setLater(true)} />On a day I choose</label>
            </div>
            {later && <div className="field gift-date">
              <span>Sending day · it arrives that morning, Ghana time</span>
              <WheelDatePicker value={deliverOn} onChange={setDeliverOn} from={shift(today, 1)} until={shift(today, 365)} allDays />
            </div>}
          </fieldset>
        </>}

        <h2>Your details</h2>
        <div className="form-row">
          <label>Your name<input name="purchaserName" required maxLength={80} autoComplete="name" value={purchaserName}
            onChange={(e) => setPurchaserName(e.target.value)} onFocus={() => setFlipped(false)} /></label>
          <label>Your email<input name="purchaserEmail" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" /></label>
        </div>

        {unconfirmed ? <div className="gift-pending" role="status">
          <p>Your payment went through. We’re still confirming it with Paystack.</p>
          <button type="button" className="button dark full" disabled={busy} onClick={() => void checkAgain()}>{busy ? "Checking…" : "Check again"}</button>
        </div> : <button type="submit" className="button dark full" disabled={busy}>
          {busy ? "Opening payment…" : `Buy gift card · ${shown(amount)}`}
        </button>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <CurrencyNote charge={money(amount)} />
        <p className="gift-fine">Gift cards are valid for 90 days from the day they arrive and can’t be exchanged for cash. Questions? See our <Link to="/faq" className="text-link">FAQs</Link>.</p>
      </form>
    </div>
  </section>;
}
