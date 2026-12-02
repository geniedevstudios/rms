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

watchIntro();

async function mountStorefront() {
  const root = ReactDOM.createRoot(document.getElementById("root")!);
  try {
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
