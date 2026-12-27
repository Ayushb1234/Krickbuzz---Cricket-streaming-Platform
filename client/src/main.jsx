import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";

import App from "./App.jsx";

import AuthProvider from "./context/AuthProvider.jsx";

import { registerSW } from "virtual:pwa-register";

createRoot(
  document.getElementById("root")
).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
);

if (import.meta.env.PROD) {
  registerSW({
    immediate: true,

    onOfflineReady() {
      console.log(
        "Krikbuzz is ready for offline use"
      );
    },

    onRegisterError(error) {
      console.error(
        "Service worker registration failed",
        error
      );
    },
  });
}
