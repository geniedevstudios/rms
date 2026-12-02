import "./problem.styles.css";
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { offlineMessage } from "../../lib/problem";

/** Shows a calm screen instead of a blank studio. A new `resetKey` (the section) tries again. */
export class ProblemBoundary extends Component<
  { children: ReactNode; resetKey?: string; full?: boolean },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("RMS studio page failed.", error, info.componentStack);
  }
  componentDidUpdate(previous: { resetKey?: string }) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className={`problem-screen${this.props.full ? " is-full" : ""}`} role="alert">
        <h1>This page needs a moment.</h1>
        <p>Something didn’t load properly. Refresh to continue from your last saved draft.</p>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Refresh the studio
        </button>
      </section>
    );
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
