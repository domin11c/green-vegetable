import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const pages = mode === "pages";
  return {
    base: pages ? "./" : "/",
    worker: { format: "es" },
    build: { outDir: pages ? "pages-site" : "release", copyPublicDir: !pages },
    // The public demo must not inherit a developer's Maps key.
    define: pages
      ? { "import.meta.env.VITE_GOOGLE_MAPS_API_KEY": JSON.stringify("") }
      : {},
  };
});
