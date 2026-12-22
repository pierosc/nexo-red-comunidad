import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { isChristmasEnabled } from "../app/holiday";
import NexoApp from "../app/NexoApp";
import "../app/globals.css";
import "./pages.css";

const root = document.getElementById("root");

if (!root) throw new Error("No se encontró el contenedor principal de Nexo.");

createRoot(root).render(
  <StrictMode>
    <NexoApp
      config={{
        clerkPublishableKey: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? "",
        neonDataApiUrl: import.meta.env.VITE_NEON_DATA_API_URL ?? "",
        christmasEnabled: isChristmasEnabled(import.meta.env.VITE_CHRISTMAS_ENABLED),
        appUrl: new URL(import.meta.env.BASE_URL, window.location.origin).toString(),
      }}
    />
  </StrictMode>,
);
