import "./newsletter.styles.css";
import { useRef, useState, type FormEvent } from "react";
import { EmailSuggestion } from "../../components/email-suggestion/email-suggestion";
import { problemMessage, readReply } from "../../lib/problem";
import { Check, ArrowRight } from "lucide-react";
export function Newsletter() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") || "");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/cms/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      await readReply(response, "Please try again.");
      setDone(true);
    } catch (caught) {
      setError(problemMessage(caught, "Please try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="newsletter">
      <div>
        <span className="eyebrow">LET’S STAY CLOSE</span>
        <h2>A little RMS in your inbox.</h2>
        <p>
          New collections, considered stories and a first look at what’s next.
        </p>
      </div>
      <form onSubmit={submit}>
        {done ? (
          <div role="status" className="newsletter-success">
            <Check size={19} />
            <span>
              You’re on the list.
            </span>
          </div>
        ) : (
          <>
            <label className="newsletter-input">
              <span className="sr-only">Your email address</span>
              <input
                ref={emailRef}
                name="email"
                type="email"
                required
                placeholder="Your email address"
                aria-label="Your email address"
                disabled={busy}
              />
              <button type="submit" aria-label="Join the newsletter" disabled={busy}>
                <ArrowRight size={21} />
              </button>
            </label>
            <EmailSuggestion inputRef={emailRef} />
            {error ? <p className="newsletter-error" role="alert">{error}</p> : null}
            <p className="newsletter-note">
              By joining, you agree to hear from RIVERMINDSTYLE. Unsubscribe
              anytime.
            </p>
          </>
        )}
      </form>
    </section>
  );
}
