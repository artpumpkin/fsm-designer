import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import { App } from "./App";
import { applyTheme, useTheme } from "./lib/theme";
import { registerServiceWorker } from "./pwa";
import "./styles.css";

applyTheme();

function ThemedToaster() {
  const { dark } = useTheme();
  return <Toaster theme={dark ? "dark" : "light"} position="bottom-center" richColors closeButton toastOptions={{ className: "!rounded-2xl" }} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <ThemedToaster />
  </StrictMode>,
);

// Register after load so the service worker never competes with the first render.
if (document.readyState === "complete") void registerServiceWorker();
else window.addEventListener("load", () => void registerServiceWorker(), { once: true });
