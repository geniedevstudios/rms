import { useEffect, useState } from "react";
import { launchAt } from "../../shared/launch.mjs";
import { serverNow } from "./preview";
import "./countdown.css";

const waitlistUrl = "https://wishlist.rivermindstyle.com";

const units = [
  ["Days", 86_400_000],
  ["Hours", 3_600_000],
  ["Minutes", 60_000],
  ["Seconds", 1_000],
] as const;

function parts(left: number) {
  let rest = Math.max(0, left);
  return units.map(([label, size]) => {
    const value = Math.floor(rest / size);
    rest -= value * size;
    return [label, String(value).padStart(2, "0")] as const;
  });
}

export function Countdown({ onOpen }: { onOpen: () => void }) {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(timer);
  }, []);
  const left = launchAt - now;
  useEffect(() => {
    if (left > 0) return;
    // Spread the first wave over a couple of seconds so everyone doesn't arrive in the same instant.
    const timer = setTimeout(onOpen, Math.random() * 2000);
    return () => clearTimeout(timer);
  }, [left <= 0]);
  const shown = parts(left);
  return (
    <section className="countdown" aria-labelledby="countdown-title">
      <div className="countdown-inner">
        <img className="countdown-mark" src="/intro-mark.png" alt="" width="970" height="840" />
        <p className="countdown-name">RIVERMINDSTYLE</p>
        <h1 id="countdown-title" className="countdown-title">
          The shop opens <em>at midnight.</em>
        </h1>
        <div className="countdown-clock" role="timer" aria-live="off">
          {shown.map(([label, value]) => (
            <div className="countdown-unit" key={label}>
              <span className="countdown-value">{value}</span>
              <span className="countdown-label">{label}</span>
            </div>
          ))}
        </div>
        <p className="countdown-date">Thursday 10 December · 00:00 GMT</p>
        <div className="countdown-waitlist">
          <p className="countdown-waitlist-text">Want in first? Join the waitlist for launch news and member offers.</p>
          <a className="countdown-button" href={waitlistUrl}>
            Join the waitlist
          </a>
        </div>
        <a className="countdown-link" href="https://www.instagram.com/rivermindstyle_/" target="_blank" rel="noreferrer">
          Follow @rivermindstyle_
        </a>
      </div>
    </section>
  );
}
