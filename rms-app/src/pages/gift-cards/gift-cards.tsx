import { useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import { siteContent } from "../../content/content";
import { Link } from "../../routing/link";
import { useMoney } from "../../features/currency/currency.context";
import { CurrencyNote } from "../../features/currency/currency-select";
import { money } from "../../lib/format-currency";
import { openPaystack, preparePaystack } from "../../features/payments/paystack";
import { readReply, problemMessage } from "../../lib/problem";
import { optimizedImage } from "../../shared/media-url.mjs";
import "../checkout/checkout.styles.css";
import "./gift-cards.styles.css";

type Issued = { code: string; amount: number; forSelf: boolean; recipientName: string; recipientEmail: string; deliverOn: string };

async function post<T>(path: string, body: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return readReply<T>(response, "The gift card could not be bought. Please try again.");
}
const isoDay = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const written = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function GiftCards() {
  const settings = siteContent.giftCards;
  const shown = useMoney();
  const amounts = settings?.amounts ?? [];
  const [amount, setAmount] = useState(amounts[1] ?? amounts[0] ?? 0);
  const [forSelf, setForSelf] = useState(false);
  const [later, setLater] = useState(false);
  const [message, setMessage] = useState("");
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
        amount, forSelf, message: forSelf ? "" : message.trim(),
        purchaserName: text("purchaserName"), purchaserEmail: text("purchaserEmail"),
        recipientName: text("recipientName"), recipientEmail: text("recipientEmail"),
        deliverOn: !forSelf && later ? text("deliverOn") : "",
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
          ? `We’ll email it to ${issued.recipientName} on the morning of ${written(issued.deliverOn)}. A receipt is in your inbox.`
          : `We’ve emailed it to ${issued.recipientName}. A receipt is in your inbox.`}</p>
      <GiftCardFace amount={issued.amount} code={issued.code} />
      <p className="gift-keep">Keep this code safe: it is the gift card.</p>
      <Link to="/shop" className="button dark">Explore the shop <ArrowRight size={16} /></Link>
    </section>;

  return <section className="section checkout gift-page">
    <div className="gift-layout">
      <div className="gift-visual">
        {settings.image
          ? <img src={optimizedImage(settings.image, 1200)} alt={settings.imageAlt} />
          : <GiftCardFace amount={amount} />}
      </div>
      <form className="gift-form" onSubmit={buy}>
        <span className="eyebrow">THE GIFT CARD</span>
        <h1>A gift, chosen by them.</h1>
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
            <label>Their name<input name="recipientName" required maxLength={80} autoComplete="off" /></label>
            <label>Their email<input name="recipientEmail" type="email" required maxLength={254} autoComplete="off" autoCapitalize="none" /></label>
          </div>
          <label>A message (optional)
            <textarea name="message" maxLength={400} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Happy birthday. Something for you, from me." />
            <small className="gift-count">{message.length}/400</small>
          </label>
          <fieldset className="gift-choice" disabled={busy}>
            <legend>When should we send it?</legend>
            <div className="gift-options gift-two">
              <label className={!later ? "is-chosen" : ""}><input type="radio" name="when" checked={!later} onChange={() => setLater(false)} />Right after payment</label>
              <label className={later ? "is-chosen" : ""}><input type="radio" name="when" checked={later} onChange={() => setLater(true)} />On a day I choose</label>
            </div>
            {later && <label className="gift-date">Sending day · arrives in the morning, Ghana time
              <input name="deliverOn" type="date" required min={isoDay(1)} max={isoDay(365)} defaultValue={isoDay(1)} />
            </label>}
          </fieldset>
        </>}

        <h2>Your details</h2>
        <div className="form-row">
          <label>Your name<input name="purchaserName" required maxLength={80} autoComplete="name" /></label>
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
        <p className="gift-fine">Gift cards can’t be exchanged for cash. Questions? See our <Link to="/faq" className="text-link">FAQs</Link>.</p>
      </form>
    </div>
  </section>;
}

function GiftCardFace({ amount, code }: { amount: number; code?: string }) {
  return <div className="gift-face" aria-label={`Gift card, ${money(amount)}`}>
    <span>RIVERMINDSTYLE</span>
    <strong>{money(amount)}</strong>
    {code ? <code>{code}</code> : <em>Gift card</em>}
  </div>;
}
