import { load } from "../src/agriculture/analysis";
globalThis.fetch = async (path) => new Response(Bun.file("public" + path));
const store = await load();
await Promise.all(store.areas.map((area) => store.prepareArea(area)));
const qs = ["ราคากระเทียม 2567", "ปลูกอะไรดี", "แตงกวา", "มะเขือเทศ"];
const times = [];
for (let round = 0; round < 6; round++) {
  const start = performance.now();
  for (let i = 0; i < 500; i++) {
    const { lat, lon } = store.areas[(i * 137) % store.areas.length];
    store.analyze({ lat, lon }, (i % 12) + 1).context(qs[i % 4]);
  }
  if (round) times.push(performance.now() - start);
}
console.log(times, "median ms", times.sort((a, b) => a - b)[2]);
