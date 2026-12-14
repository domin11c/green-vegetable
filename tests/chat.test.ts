import { test, expect, mock } from "bun:test";
const calls: string[] = [];
let size = 253114880;
class FakeEngine {
  modelManager = {
    async getModelOrDownload({ url }: { url: string }, opts: any) {
      calls.push(url);
      opts.progressCallback({ loaded: size / 2 });
      opts.progressCallback({ loaded: size });
      return { size, remove: async () => calls.push("removed") };
    },
  };
  isSupportWebGPU() {
    return true;
  }
  async exit() {}
  async loadModel(_: unknown, config: any) {
    expect(config.n_threads).toBe(1);
    calls.push("layers:" + config.n_gpu_layers);
    calls.push("loaded");
  }
  async tokenize(s: string) {
    return Array.from(s);
  }
  async detokenize(t: string[]) {
    return t.join("");
  }
  async createChatCompletion(opts: any) {
    const prompt = opts.messages[0].content;
    expect(opts.messages[0].role).toBe("user");
    expect(prompt).toContain("pH 5.1");
    expect(prompt).toContain("ปลูกอะไร");
    expect(prompt.length).toBeLessThan(2048);
    for (const content of ["**คำ", "ตอบ**"])
      opts.onData({ choices: [{ delta: { content } }] });
    return "**คำตอบ**";
  }
}
mock.module("@wllama/wllama", () => ({ Wllama: FakeEngine }));
mock.module("@wllama/wllama/esm/wasm/wllama.wasm?url", () => ({
  default: "dummy.wasm",
}));
test("prepare and stream using simulated model", async () => {
  const { prepare, answerQuestion } = await import("../src/ai/gemma");
  const { engine } = await prepare((s) => calls.push(s));
  expect(calls).toContain("กำลังโหลด 50%");
  expect(calls.at(-1)).toBe("loaded");
  expect(calls).toContain("layers:0");
  const controller = new AbortController();
  const args = [
    engine,
    "pH 5.1" + "x".repeat(4000),
    "ปลูกอะไร",
    [],
    controller.signal,
    (s: string) => calls.push(s),
  ] as const;
  expect(await answerQuestion(...args)).toBe("**คำตอบ**ครับ");
  expect(calls.at(-1)).toBe("**คำตอบ**");
  controller.abort();
  await expect(answerQuestion(...args)).rejects.toThrow();
});
test("GPU reuses the same Gemma file", async () => {
  const { prepare, modelUrl } = await import("../src/ai/gemma");
  const gpu = await prepare(() => {}, true);
  expect(gpu.useGPU).toBe(true);
  expect(calls).toContain("layers:99");
  expect(calls.filter((v) => v === modelUrl).length).toBe(2);
});
test("reject incomplete file before initialization", async () => {
  size = 12;
  const { prepare } = await import("../src/ai/gemma");
  await expect(prepare(() => {})).rejects.toThrow("Incomplete GGUF");
  expect(calls.at(-1)).toBe("removed");
});

import { politeReply } from "../src/ai/prompt";
test("answers finish politely even when the model omits or repeats the closing", () => {
  for (const raw of [
    "",
    "ลองตรวจดิน",
    "ลองตรวจดินครับครับ!",
    "ลองตรวจดินค่ะ",
    "ลองตรวจดินครับผม",
    "**ลองตรวจดินครับ**",
    "อ่านข้อมูลครับ<end_of_turn>",
  ]) {
    const text = politeReply(raw);
    expect(text.endsWith("ครับ")).toBeTrue();
    expect(text).not.toContain("ครับครับ");
    expect(politeReply(text)).toBe(text);
  }
});
