import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/playfair-display/400-italic.css";
import "./styles/global.css";
import { ProblemBoundary, ProblemScreen } from "./components/problem/problem";
import { revealIntro, watchIntro } from "./intro";
import { upgradeHashLink } from "./routing/navigation";

upgradeHashLink();

watchIntro();

async function mountCountdown(root: ReactDOM.Root) {
  const { Countdown } = await import("./features/launch/countdown");
  root.render(
    <React.StrictMode><Countdown onOpen={() => window.location.reload()} /></React.StrictMode>,
  );
}

async function mountStorefront() {
  const root = ReactDOM.createRoot(document.getElementById("root")!);
  try {
    const { shopOpen } = await import("./features/launch/preview");
    if (!(await shopOpen())) {
      await mountCountdown(root);
      revealIntro();
      return;
    }
    const { loadPublishedContent, watchPublishedContent } = await import("./content/content");
    await loadPublishedContent();
    watchPublishedContent();
    const { default: App } = await import("./app/app");
    root.render(
      <React.StrictMode><ProblemBoundary full><App /></ProblemBoundary></React.StrictMode>,
    );
  } catch (error) {
    // A dropped connection or a page left open across an update.
    console.error("RMS could not start.", error);
    root.render(<ProblemScreen full />);
  }
  revealIntro();
}
void mountStorefront();
