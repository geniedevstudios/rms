import "./problem.styles.css";
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { offlineMessage } from "../../lib/problem";

export function ProblemScreen({ full = false }: { full?: boolean }) {
  return (
    <section className={`empty-page problem-screen${full ? " is-full" : ""}`} role="alert">
      <span className="eyebrow">A SMALL PAUSE</span>
      <h1>Something didn’t go to plan.</h1>
      <p>Your bag is safe. Refresh the page, or return home and carry on from there.</p>
      <div className="problem-actions">
        <button type="button" className="button dark" onClick={() => window.location.reload()}>
          Refresh the page
        </button>
        <a className="text-link" href="#/" onClick={() => { if (full) setTimeout(() => window.location.reload()); }}>
          Return home
        </a>
      </div>
    </section>
  );
}

/** Shows a calm screen instead of a blank page. A new `resetKey` (the route) tries again. */
export class ProblemBoundary extends Component<
  { children: ReactNode; resetKey?: string; full?: boolean },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("RMS page failed.", error, info.componentStack);
  }
  componentDidUpdate(previous: { resetKey?: string }) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? <ProblemScreen full={this.props.full} /> : this.props.children;
  }
}

export function OfflineNotice() {
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  useEffect(() => {
    const update = () => setOffline(navigator.onLine === false);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline ? <p className="offline-notice" role="status">{offlineMessage}</p> : null;
}
