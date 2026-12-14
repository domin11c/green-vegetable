import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { load } from "./agriculture/analysis";
const root = createRoot(document.getElementById("root")!);
async function start(delay = 1000) {
  try {
    const store = await load();
    root.render(<App store={store} />);
  } catch (error) {
    console.warn("Area data unavailable", error);
    setTimeout(() => void start(Math.min(delay * 2, 30000)), delay);
  }
}
void start();
