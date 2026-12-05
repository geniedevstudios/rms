import { problemMessage, readReply } from "../../lib/problem";
import { mediaSlot } from "../../content/content";
import "../collection/collection.styles.css";
import "./custom.styles.css";
import { type FormEvent, useState, useRef } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { SelectMenu } from "../../components/select-menu/select-menu";
import { consultationFee, customDesigns } from "../../data/custom-designs";
import { money } from "../../lib/format-currency";
import { openPaystack, preparePaystack } from "../../features/payments/paystack";
import { rememberAppointment } from "../confirmation/appointment";
import { go } from "../../routing/navigation";
import {
  accraToday,
  nextStudioDay,
  WheelDatePicker,
} from "../../shared/wheel-picker.tsx";
import { CustomDesignCard } from "./custom-design-card";
import { EmailSuggestion } from "../../components/email-suggestion/email-suggestion";

type PaidBooking = {
  reference: string;
  booking: { name: string; service: string; meeting: string; vision: string; appointment: string };
};

const services = ["Styling consultation", "Bespoke tailoring"];

function comingDay() {
  const [year, month, date] = accraToday().split("-").map(Number);
  return nextStudioDay(new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10));
}

export function Custom() {
  const requestId = useRef<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const signature = useRef("");
  const [day, setDay] = useState(comingDay);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const [unconfirmed, setUnconfirmed] = useState<PaidBooking | null>(null);

  const scrollTo = (id: string) => (event: { preventDefault: () => void }) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  // Paystack has taken the payment; only our confirmation is outstanding.
  const confirmBooking = async ({ reference, booking }: PaidBooking) => {
    const recorded = await fetch("/api/cms/consultations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    });
    const saved = await readReply<{ id?: string; fee?: number }>(recorded, "The appointment could not be saved.");
    const receiptId = saved.id || reference;
    rememberAppointment({
      id: receiptId,
      name: booking.name,
      service: booking.service,
      meeting: booking.meeting,
      appointment: booking.appointment,
      fee: typeof saved.fee === "number" ? saved.fee : consultationFee,
      vision: booking.vision || undefined,
    });
    go(`/confirmation/${receiptId}`);
  };
  const checkAgain = async () => {
    if (!unconfirmed || sending) return;
    setSending(true);
    setProblem("");
    try {
      await confirmBooking(unconfirmed);
    } catch (error) {
      console.error("Appointment confirmation failed.", error);
      setProblem("We still can’t confirm it. Please wait a moment and check again.");
    } finally {
      setSending(false);
    }
  };

  const book = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const booking = {
      name: String(data.get("name") || ""),
      email: String(data.get("email") || ""),
      phone: String(data.get("phone") || ""),
      service: String(data.get("service") || ""),
      meeting: String(data.get("meeting") || ""),
      vision: String(data.get("vision") || ""),
      appointment: day,
    };
    const nextSignature = JSON.stringify(booking);
    if (signature.current !== nextSignature) {
      signature.current = nextSignature;
      requestId.current = null;
    }
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const id = (requestId.current ||=
      "CST-" +
      [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase());
    setSending(true);
    setProblem("");
    let paid: PaidBooking | null = null;
    try {
      const started = await fetch("/api/cms/consultations/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...booking, id }),
      });
      const payment = await readReply<{ accessCode?: string; reference?: string }>(
        started,
        "Payment could not be started. Please try again.",
      );
      if (!payment.accessCode || !payment.reference)
        throw new Error("Payment could not be started. Please try again.");
      await preparePaystack();
      const reference = await openPaystack(payment.accessCode, payment.reference);
      paid = { reference, booking };
      await confirmBooking(paid);
    } catch (error) {
      if (paid) {
        console.error("Appointment confirmation failed.", error);
        setUnconfirmed(paid);
        return;
      }
      setProblem(problemMessage(error, "We could not send the request. Try again."));
    } finally {
      setSending(false);
    }
  };

  if (unconfirmed)
    return (
      <section className="empty-page" role="alert">
        <span className="eyebrow">PAYMENT RECEIVED</span>
        <h1>We’re confirming your appointment.</h1>
        <p>Please don’t pay again. Keep this reference: <strong>{unconfirmed.reference}</strong></p>
        {problem && <p className="form-error">{problem}</p>}
        <button type="button" className="button dark" disabled={sending} onClick={() => void checkAgain()}>
          {sending ? "Checking…" : "Check again"}
        </button>
      </section>
    );

  return (
    <>
      <section className="collection-hero">
        <img
          src={mediaSlot("custom-hero").src}
          alt={mediaSlot("custom-hero").alt}
        />
        <div>
          <span className="eyebrow">CUSTOM MADE</span>
          <h1>
            Custom made
            <br />
            dresses
          </h1>
          <p>
            Dresses cut to you, from designs already in the atelier. Open a
            design to choose your size. The time in the workroom is on its
            page.
          </p>
          <a
            href="#custom-designs"
            className="text-link"
            onClick={scrollTo("custom-designs")}
          >
            Explore custom designs <ArrowDown size={15} />
          </a>
        </div>
      </section>

      <section id="custom-designs" className="section custom-designs">
        <div className="page-intro">
          <span className="eyebrow">DESIGNS YOU CAN ORDER</span>
          <h2>Made for you, from the atelier.</h2>
          <p>
            Open a design to choose your size. Each one is made to your
            measurements.
          </p>
        </div>
        <div className="product-grid">
          {customDesigns.map((design) => (
            <CustomDesignCard key={design.id} design={design} />
          ))}
        </div>
      </section>

      <section className="collection-hero custom-bespoke">
        <img
          src={mediaSlot("custom-detail").src}
          alt={mediaSlot("custom-detail").alt}
        />
        <div>
          <span className="eyebrow">BEYOND THE DESIGNS</span>
          <h2>
            A piece that
            <br />
            is only yours
          </h2>
          <p>
            A styling consultation or bespoke tailoring starts here. The fee
            of {money(consultationFee)} requests the appointment. Choose a day,
            then pay. The studio may reschedule that day based on availability.
          </p>
          <a
            href="#custom-booking"
            className="text-link"
            onClick={scrollTo("custom-booking")}
          >
            Book a consultation <ArrowDown size={15} />
          </a>
        </div>
      </section>

      <section id="custom-booking" className="section custom-booking">
        <div className="page-intro">
          <span className="eyebrow">BOOK AN APPOINTMENT</span>
          <h2>Tell us how to reach you.</h2>
          <p>
            The appointment fee is {money(consultationFee)}. Pay when you
            request the day.
          </p>
        </div>
        <form className="custom-form" onSubmit={book}>
            <div className="form-row">
              <label>
                Full name
                <input name="name" required autoComplete="name" />
              </label>
              <label>
                Email
                <input ref={emailRef} name="email" type="email" required autoComplete="email" />
                <EmailSuggestion inputRef={emailRef} />
              </label>
            </div>
            <div className="form-row">
              <label>
                Phone
                <input name="phone" type="tel" required autoComplete="tel" />
              </label>
              <div className="field">
                <label htmlFor="custom-service">Service type</label>
                <SelectMenu
                  id="custom-service"
                  name="service"
                  label="Service type"
                  required
                  placeholder="Select a service"
                  options={services.map((service) => ({
                    value: service,
                    label: service,
                  }))}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="custom-meeting">Appointment</label>
              <SelectMenu
                id="custom-meeting"
                name="meeting"
                label="Appointment"
                required
                placeholder="Online meeting or atelier visit"
                options={[
                  { value: "Online meeting", label: "Online meeting" },
                  { value: "Atelier visit", label: "Atelier visit" },
                ]}
              />
            </div>
            <div className="field">
              <span>Preferred day</span>
              <WheelDatePicker value={day} onChange={setDay} />
              <p className="custom-note">
                Appointments are Monday–Saturday, 10 am–6 pm, Ghana time.
                The last appointment starts at 5 pm. The studio may reschedule
                this day based on availability. You’ll
                get an email when it is confirmed, or if it needs to move.
              </p>
            </div>
            <label>
              <span className="field-name">
                Your vision <em>Optional</em>
              </span>
              <textarea
                name="vision"
                rows={4}
                placeholder="A note about the piece you have in mind"
              />
            </label>
            {problem && <p className="form-error">{problem}</p>}
            <button className="button dark" type="submit" disabled={sending}>
              {sending ? "Opening payment…" : "Request the appointment"}{" "}
              <ArrowRight size={16} />
            </button>
        </form>
      </section>
    </>
  );
}
