import { politeReply, clean, promptParts, type Turn } from "./prompt";
import { Wllama } from "@wllama/wllama";
import wasm from "@wllama/wllama/esm/wasm/wllama.wasm?url";

export const modelUrl =
  "https://huggingface.co/gguf-org/gemma-3-270m-it-gguf/resolve/0845b7e54ef2673cc691ab508e3ac6da7e392ad9/gemma-3-270m-it-q4_k_m.gguf";
const modelBytes = 253114880;
const config = { n_threads: 1, n_ctx: 2048, n_batch: 128 };

export async function prepare(update: (value: string) => void, gpu = false) {
  const engine = new Wllama({ default: wasm }, { suppressNativeLog: true });
  let previous = -1;
  const model = await engine.modelManager.getModelOrDownload(
    { url: modelUrl },
    {
      progressCallback: ({ loaded }) => {
        const percent = Math.min(100, Math.floor((loaded * 100) / modelBytes));
        if (percent !== previous)
          update(
            percent === 100 ? "กำลังเตรียม Gemma 3" : "กำลังโหลด " + percent + "%",
          );
        previous = percent;
      },
    },
  );
  if (model.size !== modelBytes) {
    await model.remove();
    throw Error("Incomplete GGUF");
  }
  let useGPU = gpu && engine.isSupportWebGPU();
  if (useGPU) {
    try {
      await engine.loadModel(model, { ...config, n_gpu_layers: 99 });
    } catch {
      await engine.exit();
      useGPU = false;
    }
  }
  if (!useGPU) await engine.loadModel(model, { ...config, n_gpu_layers: 0 });
  return { engine, useGPU };
}

export async function answerQuestion(
  engine: Wllama,
  context: string | null,
  question: string,
  history: Turn[],
  signal: AbortSignal,
  output: (s: string) => void,
) {
  const { head, tail } = promptParts(question, history, context !== null);
  const budget =
    config.n_ctx - 360 - (await engine.tokenize(head + tail)).length;
  if (budget < 128) throw Error("Question too long");
  let evidence = "";
  if (context !== null) {
    const tokens = await engine.tokenize(clean(context), { parseSpecial: false });
    evidence = await engine.detokenize(tokens.slice(0, budget));
  }
  signal.throwIfAborted();
  let answer = "";
  await engine.createChatCompletion({
    messages: [{ role: "user", content: head + evidence + tail }],
    max_tokens: 320,
    temperature: 0,
    stream: true,
    abortSignal: signal,
    onData: ({ choices }) => {
      const delta = choices[0]?.delta?.content;
      if (delta && !signal.aborted) output((answer += delta));
    },
  });
  if (!context) {
    const plain = (s: string) => s.replace(/[\s*?.!]/g, "").replace(/(?:ครับ|ค่ะ|คะ)+$/, "");
    const body = plain(answer);
    if (!body || body === plain(question) || /^(?:สวัสดี|ไม่ทราบ|ผมไม่ทราบ)$/.test(body))
      return "ผมยังไม่แน่ใจคำตอบข้อนี้ครับ";
  }
  if (!answer.trim()) throw Error("Empty reply");
  return politeReply(answer);
}
