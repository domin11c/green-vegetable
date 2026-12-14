import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../release/", import.meta.url));
const paths = new Map();
for await (const name of new Bun.Glob("**/*").scan({
  cwd: root,
  onlyFiles: true,
})) {
  paths.set("/" + name.replaceAll("\\", "/"), Bun.file(join(root, name)));
}
if (!paths.has("/index.html")) throw Error("Run bun run build first");
paths.set("/", paths.get("/index.html"));

const server = Bun.serve({
  hostname: process.env.HOST || "127.0.0.1",
  port: Number(process.env.PORT || 4176),
  fetch(request) {
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    const { pathname } = new URL(request.url);
    if (pathname === "/healthz") return new Response("ok");
    const file = paths.get(pathname);
    if (!file) return new Response("Not found", { status: 404 });
    const headers = {
      "Content-Type": pathname.endsWith(".wasm")
        ? "application/wasm"
        : file.type,
      "Content-Length": String(file.size),
      "Cache-Control": pathname.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy":
        "camera=(), microphone=(), geolocation=(self), webgpu=(self)",
      "X-Frame-Options": "SAMEORIGIN",
    };
    return new Response(request.method === "HEAD" ? null : file, { headers });
  },
});
console.log("Green Vegetable", server.url.href);
