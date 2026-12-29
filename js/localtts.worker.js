/**
 * Worker chạy giọng Khmer offline (VITS ONNX) bằng onnxruntime-web (wasm, 1 luồng).
 * Main thread đã tải sẵn các tệp và truyền thẳng bộ đệm vào đây.
 */

let session = null;
let ortLib = null;

async function init(msg) {
  const ortUrl = URL.createObjectURL(new Blob([msg.ortText], { type: 'text/javascript' }));
  const glueUrl = URL.createObjectURL(new Blob([msg.glueText], { type: 'text/javascript' }));
  const mod = await import(/* @vite-ignore */ ortUrl);
  ortLib = mod.InferenceSession ? mod : mod.default || mod;
  ortLib.env.wasm.wasmPaths = { mjs: glueUrl };
  ortLib.env.wasm.wasmBinary = new Uint8Array(msg.wasm);
  ortLib.env.wasm.numThreads = 1;
  session = await ortLib.InferenceSession.create(new Uint8Array(msg.model), {
    executionProviders: ['wasm'],
  });
  msg.wasm = null;
  msg.model = null;
  self.postMessage({ type: 'ready' });
}

async function synth(msg) {
  if (!session || !ortLib) throw new Error('Giọng offline chưa sẵn sàng.');
  const ids = msg.ids;
  const x = new ortLib.Tensor('int64', BigInt64Array.from(ids, (v) => BigInt(v)), [1, ids.length]);
  const xl = new ortLib.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]);
  const out = await session.run({ x, x_lengths: xl });
  const y = out.y || out[Object.keys(out)[0]];
  const data = y.data;
  const pcm = data instanceof Float32Array ? data : Float32Array.from(data);
  self.postMessage({ type: 'pcm', id: msg.id, pcm }, [pcm.buffer]);
}

self.onmessage = async (e) => {
  const msg = e.data || {};
  try {
    if (msg.type === 'init') await init(msg);
    else if (msg.type === 'synth') await synth(msg);
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, error: String(err?.message || err) });
  }
};
