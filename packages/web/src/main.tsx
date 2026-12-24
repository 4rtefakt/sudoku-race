import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import { I18nProvider } from "./i18n/index.js";
import { IdentityProvider } from "./hooks/useIdentity.js";
import { initTheme } from "./lib/theme.js";
import { initInstall } from "./lib/install.js";
import "./styles.css";

initTheme();
initInstall();
// Service worker : coquille de l'appli en cache (jamais l'API), pour l'installation et un démarrage rapide.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <I18nProvider>
      <IdentityProvider>
        <App />
      </IdentityProvider>
    </I18nProvider>
  </React.StrictMode>,
);
