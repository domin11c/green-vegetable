import { copyFile, cp, mkdir, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const out = "pages-site";
const chunks = join(out, "chunks");
await mkdir(join(chunks, "lab"), { recursive: true });
await cp("public/crops", join(out, "crops"), { recursive: true });
await copyFile("public/green-vegetable.svg", join(out, "green-vegetable.svg"));
await copyFile("public/planting-pin.svg", join(out, "planting-pin.svg"));
await copyFile("docs/ASSETS.md", join(out, "ASSETS.md"));
await copyFile("NOTICE.md", join(out, "NOTICE.md"));
await Bun.write(join(out, ".nojekyll"), "\n");
for (const name of ["core", "soil", "crops", "weather", "stats"]) {
  await copyFile("public/chunks/" + name + ".gz", join(chunks, name + ".bin"));
}

// Nine groups keep the complete repository within the browser upload limit.
const labs = new Map<string, unknown[]>();
const files = await readdir("public/chunks/lab");
for (const file of files.sort()) {
  if (!/^\d{2}\.gz$/.test(file)) continue;
  const bytes = await Bun.file("public/chunks/lab/" + file).arrayBuffer();
  const rows = JSON.parse(
    new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(bytes))),
  );
  const group = file[0];
  if (!labs.has(group)) labs.set(group, []);
  labs.get(group)!.push(...rows);
}
for (const [group, rows] of labs)
  await Bun.write(
    join(chunks, "lab", group + ".bin"),
    Bun.gzipSync(JSON.stringify(rows)),
  );

const original = await Bun.file("public/data/thai-agri.json").json();
const expected = original.documents.filter(
  (d: { metadata: { kind: string } }) => d.metadata.kind === "lab",
);
const seenIDs = new Set<string>();
for (const group of labs.keys()) {
  const payload = await Bun.file(
    join(chunks, "lab", group + ".bin"),
  ).arrayBuffer();
  const rows = JSON.parse(
    new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(payload))),
  );
  for (const row of rows) {
    if (row.id[4] !== group || seenIDs.has(row.id))
      throw Error("Unexpected lab record " + row.id);
    seenIDs.add(row.id);
  }
}
if (
  expected.length !== seenIDs.size ||
  expected.some((row: { id: string }) => !seenIDs.has(row.id))
)
  throw Error("Incomplete lab records");
console.log("Verified", seenIDs.size, "lab records");

const notices: string[] = [];
const seen = new Set<string>();
async function license(name: string, from: string) {
  let dir = join(from, "node_modules", name);
  if (!(await Bun.file(join(dir, "package.json")).exists()))
    dir = join("node_modules", name);
  const pkg = await Bun.file(join(dir, "package.json")).json();
  const id = name + "@" + pkg.version;
  if (seen.has(id)) return;
  seen.add(id);
  const docs = (await readdir(dir)).filter((f) =>
    /^licen[sc]e(?:\.(?:txt|md))?$/i.test(f),
  );
  const text = docs.length
    ? await Bun.file(join(dir, docs[0])).text()
    : String(pkg.license);
  notices.push(id + "\n" + text);
  for (const dep of Object.keys(pkg.dependencies ?? {}).sort())
    await license(dep, dir);
}
const pkg = await Bun.file("package.json").json();
for (const name of Object.keys(pkg.dependencies).sort())
  await license(name, ".");
await Bun.write(join(out, "THIRD-PARTY.txt"), notices.join("\n\n"));
const html = await Bun.file(join(out, "index.html")).text();
if (/(?:href|src)="\//.test(html))
  throw Error("Root-relative URL in index.html");
const all = await readdir(out, { recursive: true });
for (const f of all) {
  const info = await stat(join(out, f));
  if (info.size > 25 * 1024 * 1024)
    throw Error("File too large for web upload: " + f);
}
console.log(
  "GitHub Pages build ready in " + out + " with " + labs.size + " lab groups",
);
