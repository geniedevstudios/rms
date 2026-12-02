import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "./styles/admin.styles.css";
import { OfflineNotice, ProblemBoundary } from "./components/problem/problem";
import App from "./app/app";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ProblemBoundary full>
      <App />
      <OfflineNotice />
    </ProblemBoundary>
  </React.StrictMode>,
);
