import { problemMessage, readReply } from "../../lib/problem";
import { PriceTag } from "../../features/sale/price-tag";
import {
  checkoutToken,
  saveCheckout,
  rememberCheckout,
  finishCheckoutFollowup,
  followupRequest,
} from "../../features/checkout-followup/checkout-followup";
import "./checkout.styles.css";
import { PromoCodeField, usePromoCode } from "../../features/promotions/promo-code";
import { useEffect, useRef, useState } from "react";
import { useCart } from "../../features/cart/cart.context";
import { useOrders } from "../../features/orders/orders.context";
import { go } from "../../routing/navigation";
import { Link } from "../../routing/link";
import { ArrowRight, ArrowLeft, Check } from "lucide-react";
import { SelectMenu } from "../../components/select-menu/select-menu";
import { findPiece } from "../../data/catalog";
import { resolveColourway } from "../../data/size-guide";
import { pieceLine } from "../../features/products/colour";
import { money } from "../../lib/format-currency";
import { CurrencyNote } from "../../features/currency/currency-select";
import { useMoney } from "../../features/currency/currency.context";
import { useAccount } from "../../features/account/account.context";
import {
  paymentReference,
  preparePaystack,
  startPaystack,
  verifyPaystack,
} from "../../features/payments/paystack";
export function Checkout() {
  useEffect(() => {
    void preparePaystack().catch(() => undefined);
    void fetch("/api/cms/shipping/countries")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { countries?: { code: string; name: string }[] } | null) => {
        if (body?.countries?.length) setCountries(body.countries);
      })
      .catch(() => undefined);
  }, []);
  const { items: bag, subtotal, clearCart, restoreCart } = useCart();
  const shown = useMoney();
  const { customer } = useAccount();
  const promo = usePromoCode(bag, subtotal, () => String(formRef.current ? new FormData(formRef.current).get("email") || "" : ""));
  const { placeOrder } = useOrders();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [unconfirmed, setUnconfirmed] = useState<{ reference: string; items: typeof bag } | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState("");
  const [countries, setCountries] = useState<{ code: string; name: string }[]>([
    { code: "GH", name: "Ghana" },
  ]);
  const [country, setCountry] = useState("GH");
  const [rates, setRates] = useState<
    { id: string; carrier: string; service: string; days: number | null; cedis: number }[]
  >([]);
  const [rateId, setRateId] = useState("");
  const [quoting, setQuoting] = useState(false);
  const [shippingError, setShippingError] = useState("");
  const abroad = country !== "GH";
  const selected = rates.find((rate) => rate.id === rateId) || null;
  const due =
    (Math.round(promo.total * 100) + Math.round((selected?.cedis || 0) * 100)) / 100;
  const formRef = useRef<HTMLFormElement>(null);
  const quoteTimer = useRef<number | undefined>(undefined);
  const pieceKey = bag.map((item) => `${item.productId}:${item.quantity}`).join("|");
  async function loadRates(form: HTMLFormElement, code: string) {
    const data = new FormData(form);
    const address = {
      street: String(data.get("street-address") || "").trim(),
      city: String(data.get("address-level2") || "").trim(),
      state: String(data.get("address-level1") || "").trim(),
      zip: String(data.get("postal-code") || "").trim(),
      country: code,
    };
    const name = `${data.get("given-name") || ""} ${data.get("family-name") || ""}`.trim();
    const phone = String(data.get("tel") || "").trim();
    const email = String(data.get("email") || "").trim();
    if (!address.street || !address.city || !address.zip || !name || !phone || !email) return;
    setQuoting(true);
    setShippingError("");
    setRates([]);
    setRateId("");
    try {
      const response = await fetch("/api/cms/shipping/rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email,
          address,
          pieces: bag.reduce((sum, item) => sum + item.quantity, 0),
        }),
      });
      const body = await readReply<{ rates?: typeof rates }>(response, "Delivery prices could not be checked.");
      const next = Array.isArray(body.rates) ? body.rates : [];
      setRates(next);
      if (!next.length) setShippingError("No carrier can deliver to this address yet.");
    } catch (reason) {
      setShippingError(
        problemMessage(reason, "Delivery prices could not be checked."),
      );
    } finally {
      setQuoting(false);
    }
  }
  function scheduleRates(form: HTMLFormElement, code = country) {
    window.clearTimeout(quoteTimer.current);
    if (code === "GH") return;
    quoteTimer.current = window.setTimeout(() => void loadRates(form, code), 700);
  }
  useEffect(() => {
    if (!abroad || !formRef.current) return;
    scheduleRates(formRef.current, country);
  }, [pieceKey, abroad, country]);
  // Signed-in customers get their email and name filled in. Anything already typed stays.
  useEffect(() => {
    const form = formRef.current;
    if (!customer || !form) return;
    const fill = (name: string, value: string) => {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLInputElement && !field.value) field.value = value;
    };
    fill("email", customer.email);
    fill("given-name", customer.givenName);
    fill("family-name", customer.familyName);
    if (abroad) scheduleRates(form, country);
  }, [customer, bag.length > 0]);
  useEffect(() => {
    const query = new URLSearchParams(location.hash.split("?")[1] || "");
    const token = query.get("recovery");
    const stop = query.get("stopReminder");
    if (!token && !stop) return;
    if (stop) {
      setRecoveryNotice("Use the button below to stop cart reminders.");
      return;
    }
    let cancelled = false;
    void followupRequest("/recover", { token })
      .then((result) => {
        if (cancelled) return;
        restoreCart(
          result.items.filter((item: { productId: string }) =>
            findPiece(item.productId),
          ),
        );
        setRecoveryNotice(
          "Your saved bag is ready. Please check current prices and enter your contact details.",
        );
        history.replaceState(
          null,
          "",
          location.pathname + location.search + "#/checkout",
        );
      })
      .catch((reason) => {
        if (!cancelled) setRecoveryNotice(problemMessage(reason, "Your saved bag could not be opened."));
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const stopReminder = new URLSearchParams(
    location.hash.split("?")[1] || "",
  ).get("stopReminder");
  if (stopReminder)
    return (
      <section className="empty-page">
        <h1>Cart reminders</h1>
        <p>{recoveryNotice}</p>
        <button
          className="button dark"
          onClick={() => {
            void followupRequest("/stop", { token: stopReminder })
              .then(() =>
                setRecoveryNotice(
                  "Cart reminders have been stopped for your email.",
                ),
              )
              .catch((reason) => setRecoveryNotice(problemMessage(reason)));
          }}
        >
          Stop cart reminders
        </button>
        <Link to="/shop">Return to the wardrobe</Link>
      </section>
    );
  // Paystack has taken the payment; only our confirmation is outstanding.
  const confirmPayment = async (paid: { reference: string; items: typeof bag }) => {
    const confirmed = await verifyPaystack(paid.reference);
    const order = placeOrder(paid.items, confirmed.reference, confirmed.email, {
      total: confirmed.total, subtotal: confirmed.subtotal, discount: confirmed.discount, promoCode: confirmed.promoCode,
    });
    if (!order) throw new Error("The order could not be saved.");
    finishCheckoutFollowup();
    clearCart();
    go(`/confirmation/${order.id}`);
  };
  const checkAgain = async () => {
    if (!unconfirmed || paying) return;
    setPaying(true);
    setError("");
    try {
      await confirmPayment(unconfirmed);
    } catch (reason) {
      console.error("Payment confirmation failed.", reason);
      setError("We still can’t confirm it. Please wait a moment and check again.");
    } finally {
      setPaying(false);
    }
  };
  const complete = async (form: HTMLFormElement) => {
    if (paying || promo.busy) return;
    const data = new FormData(form);
    const email = String(data.get("email") || "");
    const name =
      `${data.get("given-name") || ""} ${data.get("family-name") || ""}`.trim();
    const phone = String(data.get("tel") || "");
    const items = bag.map((item) => ({ ...item }));
    const reference = paymentReference();
    let paymentStarted = false;
    let paid: { reference: string; items: typeof bag } | null = null;
    setPaying(true);
    setError("");
    try {
      if (abroad && !rateId) throw new Error("Choose a delivery option.");
      const saved = await saveCheckout(form, items, reference, promo.quote?.promoCode, rateId);
      if (saved.total !== due)
        throw new Error("The price has changed. Refresh your bag or reapply your promo code before paying.");
      paymentStarted = true;
      const paidReference = await startPaystack({
        email,
        name,
        phone,
        items,
        reference,
      });
      paid = { reference: paidReference, items };
      await confirmPayment(paid);
    } catch (reason) {
      if (paid) {
        console.error("Payment confirmation failed.", reason);
        setUnconfirmed(paid);
        return;
      }
      if (paymentStarted) void followupRequest("/issue", {
        token: checkoutToken(),
        reference,
        reason: "interrupted",
      }).catch(() => undefined);
      setError(
        problemMessage(reason, "The payment could not be completed. Please try again."),
      );
    } finally {
      setPaying(false);
    }
  };
  if (unconfirmed)
    return (
      <section className="empty-page" role="alert">
        <span className="eyebrow">PAYMENT RECEIVED</span>
        <h1>We’re confirming your order.</h1>
        <p>Please don’t pay again. Keep this reference: <strong>{unconfirmed.reference}</strong></p>
        {error && <p className="form-error">{error}</p>}
        <button type="button" className="button dark" disabled={paying} onClick={() => void checkAgain()}>
          {paying ? "Checking…" : "Check again"}
        </button>
      </section>
    );
  if (!bag.length)
    return (
      <div className="empty-page">
        <h1>Your next chapter awaits.</h1>
        <p>
          {recoveryNotice || "Add a piece to your bag to explore checkout."}
        </p>
        <Link to="/shop" className="button dark">
          Explore the wardrobe <ArrowRight size={16} />
        </Link>
      </div>
    );
  return (
    <section className="checkout section">
      <Link to="/shop" className="text-link">
        <ArrowLeft size={15} /> Continue shopping
      </Link>
      <div className="page-intro">
        <span className="eyebrow">ONE STEP CLOSER</span>
        <h1>Make it yours.</h1>
      </div>
      <div className="checkout-layout">
        <form
          ref={formRef}
          onBlur={(event) => rememberCheckout(event.currentTarget, bag)}
          onChange={(event) => {
            rememberCheckout(event.currentTarget, bag);
            const code = String(new FormData(event.currentTarget).get("country") || country);
            scheduleRates(event.currentTarget, code);
          }}
          onSubmit={(e) => {
            e.preventDefault();
            void complete(e.currentTarget);
          }}
        >
          <h2>01 / Contact</h2>
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
          </label>
          <label className="checkout-reminder">
            <input type="checkbox" name="reminderConsent" /> Email me one
            reminder if I leave my bag unfinished for 24 hours.
          </label>
          {recoveryNotice && <p role="status">{recoveryNotice}</p>}
          <h2>02 / Delivery details</h2>
          <div className="form-row">
            <label>
              First name
              <input name="given-name" autoComplete="given-name" required />
            </label>
            <label>
              Last name
              <input name="family-name" autoComplete="family-name" required />
            </label>
          </div>
          <label>
            Street address
            <input
              name="street-address"
              autoComplete="street-address"
              required
            />
          </label>
          <div className="form-row">
            <label>
              City
              <input
                name="address-level2"
                autoComplete="address-level2"
                required
              />
            </label>
            <div className="field">
              <label htmlFor="checkout-country">Country</label>
              <SelectMenu
                id="checkout-country"
                name="country"
                label="Country"
                autoComplete="country-name"
                value={country}
                onChange={(value) => {
                  setCountry(value);
                  setRates([]);
                  setRateId("");
                  setShippingError("");
                }}
                options={countries.map((item) => ({ value: item.code, label: item.name }))}
              />
            </div>
          </div>
          {abroad && (
            <div className="form-row">
              <label>
                State or region
                <input name="address-level1" autoComplete="address-level1" required />
              </label>
              <label>
                Postal code
                <input name="postal-code" autoComplete="postal-code" required />
              </label>
            </div>
          )}
          <label>
            Phone number
            <input
              name="tel"
              type="tel"
              autoComplete="tel"
              required
              minLength={7}
              placeholder="+233"
            />
          </label>
          <label>
            Note
            <textarea
              name="note"
              rows={4}
              maxLength={500}
              placeholder="Optional. A fit note, a delivery note, anything we should know."
            />
          </label>
          <h2>03 / Delivery & payment</h2>
          {abroad ? (
            <div className="delivery-options">
              {rates.map((rate) => (
                <button
                  type="button"
                  key={rate.id}
                  className={`delivery-option${rate.id === rateId ? " is-selected" : ""}`}
                  onClick={() => setRateId(rate.id)}
                >
                  <span>
                    <strong>{rate.carrier}</strong>
                    <p>
                      {rate.service}
                      {rate.days ? ` · ${rate.days} day${rate.days === 1 ? "" : "s"}` : ""}
                    </p>
                  </span>
                  <strong>{shown(rate.cedis)}</strong>
                </button>
              ))}
              {!rates.length && (
                <p className="delivery-status">
                  {quoting
                    ? "Checking DHL, UPS, and FedEx."
                    : shippingError || "Add the address to see delivery prices."}
                </p>
              )}
            </div>
          ) : (
            <div className="demo-delivery">
              <Check size={18} />
              <div>
                <strong>Delivery · Arranged after your order</strong>
                <p>Our team will contact you to schedule delivery. Pay the order total with Paystack.</p>
              </div>
            </div>
          )}
          {error && <p className="form-error">{error}</p>}
          <CurrencyNote charge={money(due)} />
          <button type="submit" className="button dark full" disabled={paying || promo.busy || quoting || (abroad && !rateId)}>
            {paying ? "Waiting for Paystack" : `Pay ${shown(due)}`}{" "}
            <ArrowRight size={17} />
          </button>
        </form>
        <aside className="checkout-summary">
          <h2>Your selection</h2>
          {bag.map((item) => {
            const p = findPiece(item.productId)!;
            const colourway = resolveColourway(p, item.colourwayId);
            return (
              <div key={`${p.id}-${item.colourwayId || ""}-${item.size}`} className="checkout-item">
                <img src={colourway?.image || p.image} alt={p.name} />
                <div>
                  <h3>{p.name}</h3>
                  <p>{pieceLine(item.color || colourway?.color, item.size, item.quantity)}</p>
                  <span><PriceTag product={p} colourwayId={item.colourwayId || colourway?.id} quantity={item.quantity} /></span>
                </div>
              </div>
            );
          })}
          <PromoCodeField promo={promo} disabled={paying} />
          <div className="checkout-totals">
            <div>
              <span>Subtotal</span>
              <span>{shown(promo.quote?.subtotal ?? subtotal)}</span>
            </div>
            {promo.quote && <div><span>Discount · {promo.quote.promoCode}</span><span>−{shown(promo.quote.discount)}</span></div>}
            <div>
              <span>Delivery</span>
              <span>
                {abroad
                  ? selected
                    ? `${selected.carrier} · ${shown(selected.cedis)}`
                    : "Choose a carrier"
                  : "Arranged after order"}
              </span>
            </div>
            <div className="checkout-total">
              <strong>Total</strong>
              <strong>{shown(due)}</strong>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
