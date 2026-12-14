import { mkdir } from "node:fs/promises";
const out = "public/chunks";
await mkdir(out + "/lab", { recursive: true });
const data = await Bun.file("public/data/thai-agri.json").json();
const groups: Record<string, unknown[]> = { weather: [], crops: [], stats: [] };
for (const d of data.documents) {
  const kind = d.metadata.kind;
  const key =
    kind === "lab"
      ? "lab/" + d.id.slice(4, 6)
      : kind === "station"
        ? "weather"
        : ["guide", "planting"].includes(kind)
          ? "crops"
          : "stats";
  (groups[key] ??= []).push(d);
}
function write(name: string, body: unknown) {
  return Bun.write(
    out + "/" + name + ".gz",
    Bun.gzipSync(body instanceof Uint8Array ? body : JSON.stringify(body)),
  );
}
const areas = data.areas.map(
  ({ code, lat, lon, province, district, subdistrict, point_level }: any) => ({
    code,
    lat,
    lon,
    province,
    district,
    subdistrict,
    point_level,
  }),
);
await Promise.all([
  write("core", {
    areas,
    profiles: data.profiles,
    provinces: Object.keys(groups)
      .filter((k) => k.startsWith("lab/"))
      .map((k) => k.slice(4)),
  }),
  write(
    "soil",
    new Uint8Array(await Bun.file("public/data/soil.bin").arrayBuffer()),
  ),
  ...Object.entries(groups).map(([key, value]) => write(key, value)),
]);
console.log(Object.keys(groups).length + 2, "data chunks");
