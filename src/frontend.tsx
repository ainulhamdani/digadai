import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./index.css";

function start() {
  const node = document.getElementById("root");
  if (!node) return;
  createRoot(node).render(<App />);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
