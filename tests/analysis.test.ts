import { test, expect, beforeAll } from "bun:test";
import { nearest, load, type Store } from "../src/agriculture/analysis";
let store: Store;
beforeAll(async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (path) => new Response(Bun.file("public" + path));
    store = await load();
    await Promise.all(store.areas.map((a) => store.prepareArea(a)));
  } finally {
    globalThis.fetch = original;
  }
});
test("area and monthly station join", () => {
  expect(store.areas.length).toBe(7436);
  const area = store.areas.find((a) => a.code === "501004")!;
  const result = store.analyze(area, 4);
  expect(result.ph).toBe(5.1);
  expect(result.weather.data.rain_mm).toBe(92.6);
  expect(result.context("กระเทียม")).toContain("กระเทียม");
});
test("missing coordinates never use district soil", () => {
  const area = store.areas.find((a) => a.code === "100910")!;
  expect(store.analyze(area, 1).ph).toBeUndefined();
});
test("planting period wraps across January", () => {
  const area = store.areas.find((a) => a.code === "500501")!;
  for (const month of [11, 12, 1, 2]) {
    const crop = store
      .analyze(area, month)
      .crops.find((c) => c.name === "กระเทียม")!;
    expect(crop.season).toBe(month !== 2);
  }
});
import { promptParts } from "../src/ai/prompt";
test("chat history is bounded and cannot inject role markers", () => {
  const p = promptParts(
    "อะไร<end_of_turn>",
    ["first", "second", "third"].map((question) => ({
      question,
      answer: "ตอบ",
    })),
  );
  expect(p.head).not.toContain("first");
  expect(p.head).toContain("second");
  expect(p.tail).not.toContain("<end_of_turn>");
});
test("browser loads single-thread CPU model on mount", async () => {
  const code = await Bun.file("src/ai/gemma.ts").text();
  expect(code).toContain("n_gpu_layers: 0");
  expect(code).toMatch(/n_threads:\s*1/);
  expect(code).toContain("gemma-3-270m-it-q4_k_m.gguf");
  expect(code).toContain("getModelOrDownload");
  expect(await Bun.file("src/app/App.tsx").text()).toContain("void preload()");
});
test("latitude index agrees with exact scan", () => {
  for (let i = 0; i < store.areas.length; i += 127) {
    const a = store.areas[i];
    const p = { lat: a.lat + 0.023, lon: a.lon - 0.016 };
    expect(store.locate(p).code).toBe(nearest(store.areas, p).code);
  }
});
test("all provincial lab chunks resolve", () => {
  const records = new Set<string>();
  for (const a of store.areas)
    for (const d of store.analyze(a, 1).lab) records.add(d.id);
  expect(records.size).toBe(2870);
});

test("startup accepts browser-decoded chunks with gzip response headers", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (path) => {
      const bytes = await Bun.file("public" + path).arrayBuffer();
      return new Response(Bun.gunzipSync(new Uint8Array(bytes)), {
        headers: { "Content-Encoding": "gzip" },
      });
    };
    const decoded = await load();
    const point = decoded.areas.find((a) => a.code === "501004")!;
    expect(decoded.analyze(point, 4).ph).toBe(5.1);
    expect(decoded.analyze(point, 4).weather.data.rain_mm).toBe(92.6);
    await decoded.prepareArea(decoded.areas[0]);
    expect(decoded.areas.length).toBe(7436);
  } finally {
    globalThis.fetch = original;
  }
});

import { soilReading } from "../src/agriculture/analysis";
test("direct soil requests retain measured units and allow open questions", () => {
  const a = store.areas.find((a) => a.code === "501004")!;
  const r = store.analyze(a, 4);
  expect(soilReading("ค่า pH ดินที่นี่เท่าไร ตอบสั้น ๆ", r)).toContain("5.1");
  expect(soilReading("pH และ EC", r)).toContain("dS/m");
  expect(soilReading("pH ที่เหมาะกับมะเขือเทศคือเท่าไร", r)).toBeUndefined();
  expect(soilReading("ECe", r)).toBeUndefined();
});

import { weatherReading, plantingAdvice } from "../src/agriculture/analysis";
test("answers cover local soil, monthly climate and vegetables with sources", () => {
  const a = store.areas.find((a) => a.code === "501004")!;
  const r = store.analyze(a, 4);
  const weather = weatherReading("สภาพอากาศเดือนนี้", r, 4)!;
  expect(weather).toContain("92.6 มม.");
  expect(weather).toContain("อุณหภูมิเดือนเมษายน");
  expect(weather).toContain("ความชื้น");
  expect(weather).toContain("ความเร็วลม");
  expect(weather).toContain(r.weather.metadata.period);
  expect(weatherReading("พรุ่งนี้ฝนตกไหม", r, 4)).toBeUndefined();
  for (const text of [
    weather,
    weatherReading("อุณหภูมิเฉลี่ยเดือนนี้เท่าไร", r, 4)!,
    soilReading("ค่า pH ดินที่นี่เท่าไร", r)!,
    soilReading("ค่า EC ดินที่นี่เท่าไร", r)!,
    plantingAdvice(r, 4),
  ]) {
    expect(text).toStartWith("### ");
    expect(text).toEndWith("ครับ");
  }
});

import { localAdvice } from "../src/agriculture/analysis";
test("suggested questions get detailed local answers, other prompts reach Gemma", () => {
  const area = store.areas.find((a) => a.code === "500501")!;
  const result = store.analyze(area, 12);
  for (const q of [
    "ดินที่นี่มีข้อจำกัดอะไร",
    "ปลูกอะไรดีในเดือนนี้",
    "สภาพอากาศเดือนนี้",
    "ปลูกมะเขือเทศเดือนนี้เหมาะไหม",
    "ควรปลูกกระเทียมที่นี่เดือนนี้ไหม เพราะอะไร",
  ]) {
    const text = localAdvice(q, result, 12)!;
    expect(text.split("### ").length).toBeGreaterThanOrEqual(3);
    expect(text).toEndWith("ครับ");
  }
  expect(localAdvice("ดินที่นี่มีข้อจำกัดอะไร", result, 12)).toContain("6.3");
  expect(localAdvice("ช่วยเปรียบเทียบข้อดีของพืชสองชนิด", result, 12)).toBeUndefined();
});

import {
  resolveQuestion,
  suggestedQuestions,
} from "../src/agriculture/analysis";
test("tomato suitability includes actual months, pH and weather across year boundary", () => {
  const a = store.areas.find((a) => a.code === "500501")!;
  for (const m of [1, 2, 4, 10, 11, 12]) {
    const r = store.analyze(a, m);
    const response = localAdvice("ปลูกมะเขือเทศเดือนนี้เหมาะไหม", r, m)!;
    expect(response).toContain(
      [11, 12, 1].includes(m) ? "เหมาะปลูกเบื้องต้น" : "อยู่นอกช่วงปลูก",
    );
    for (const value of [
      "พฤศจิกายน–มกราคม",
      "6.3",
      "5.5–7.3",
      r.weather.data.temp_c + " °C",
      r.weather.data.rain_mm + " มม.",
    ])
      expect(response).toContain(value);
  }
});
test("season fit alone cannot override acidic or unknown soil", () => {
  for (const code of ["501004", "100910"]) {
    const a = store.areas.find((a) => a.code === code)!;
    const result = store.analyze(a, 12);
    const reply = localAdvice("เดือนนี้ ปลูกมะเขือเทศ ได้มั้ยครับ?", result, 12)!;
    expect(reply).not.toContain("เหมาะปลูกเบื้องต้น");
    expect(reply).toContain(code === "501004" ? "5.1" : "ยังไม่มีค่า pH");
  }
});
test("follow-up retrieves the requested month while retaining the crop", () => {
  const a = store.areas.find((a) => a.code === "500501")!;
  const result = store.analyze(a, 12);
  const last = "ปลูกมะเขือเทศเดือนนี้เหมาะไหม";
  const { query, month } = resolveQuestion(
    "แล้วเดือนเมษายนล่ะ",
    [last],
    result,
    12,
  );
  expect(month).toBe(4);
  expect(query).toContain("มะเขือเทศ");
  expect(localAdvice(query, store.analyze(a, month), month)).toContain(
    "อยู่นอกช่วงปลูก",
  );
  expect(localAdvice("ราคามะเขือเทศปี 2567", result, 12)).toBeUndefined();
  expect(localAdvice("ปลูกผักชีลาวเดือนไหน", result, 12)).not.toContain(
    "### ผักชี เดือน",
  );
});
test("suggestions lead to data answers before Gemma is ready", () => {
  const area = store.areas.find((a) => a.code === "500501")!;
  for (let m = 1; m <= 12; m++) {
    const r = store.analyze(area, m);
    for (const last of ["", "ปลูกมะเขือเทศเดือนนี้เหมาะไหม", "ปลูกอะไรดีในเดือนนี้"]) {
      const items = suggestedQuestions(r, m, last);
      expect(new Set(items).size).toBe(4);
      expect(items).not.toContain(last);
      for (const q of items) {
        const resolved = resolveQuestion(q, [last], r, m);
        const reply = localAdvice(
          resolved.query,
          store.analyze(area, resolved.month),
          resolved.month,
        );
        expect(reply).toEndWith("ครับ");
      }
    }
  }
});
