import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { IM_SESSION_TOKEN_KEY } from "./lib/useSession";
import "./styles.css";

/** When the window closes, drop saved token so the next launch starts at login. */
window.addEventListener("beforeunload", () => {
  try {
    localStorage.removeItem(IM_SESSION_TOKEN_KEY);
  } catch {
    /* ignore */
  }
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
);
