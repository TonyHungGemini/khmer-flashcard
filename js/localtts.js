import { wavFromPcm } from './tts.js';

/**
 * Giọng Khmer offline chạy ngay trong trình duyệt (VITS → ONNX, onnxruntime-web):
 * sengtha/khmer-tts-female-v2 (CC-BY-SA-4.0), phần xử lý phông chữ và cách chia
 * câu viết lại theo ý tưởng từ ứng dụng iAny (Apache-2.0, github.com/sengtha/iAny).
 */

export const LOCAL_TTS_ID = 'sengtha-khmer-female-v2';
export const LOCAL_TTS_LABEL = 'Giọng offline (nữ)';
export const LOCAL_TTS_CACHE = 'sala-local-tts-v1';
export const LOCAL_TTS_REV = 1;
export const LOCAL_TTS_SAMPLE_RATE = 22050;

const HF = 'https://huggingface.co/sengtha/khmer-tts-female-v2/resolve/main';
const ORT_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist';

export const LOCAL_TTS_FILES = [
  { key: 'ort.wasm.min.mjs', url: `${ORT_BASE}/ort.wasm.min.mjs`, size: 53725, text: true },
  { key: 'ort-wasm-simd-threaded.mjs', url: `${ORT_BASE}/ort-wasm-simd-threaded.mjs`, size: 24738, text: true },
  { key: 'ort-wasm-simd-threaded.wasm', url: `${ORT_BASE}/ort-wasm-simd-threaded.wasm`, size: 14848852, bin: 'wasm' },
  { key: 'tts_meta.json', url: `${HF}/tts_meta.json`, size: 1922, text: true },
  { key: 'khmer_tts_v3.onnx', url: `${HF}/khmer_tts_v3.onnx`, size: 114696756, bin: 'model' },
];

export const LOCAL_TTS_BYTES = LOCAL_TTS_FILES.reduce((n, f) => n + f.size, 0);
export const LOCAL_TTS_MB = Math.round(LOCAL_TTS_BYTES / (1024 * 1024));

/* ------------------------- Khmer text → token ids ------------------------- */

const KH_UNITS = ['សូន្យ', 'មួយ', 'ពីរ', 'បី', 'បួន', 'ប្រាំ', 'ប្រាំមួយ', 'ប្រាំពីរ', 'ប្រាំបី', 'ប្រាំបួន'];
const KH_TENS = ['', 'ដប់', 'ម្ភៃ', 'សាមសិប', 'សែសិប', 'ហាសិប', 'ហុកសិប', 'ចិតសិប', 'ប៉ែតសិប', 'កៅសិប'];
const KH_SCALES = [
  [1000000, 'លាន'],
  [100000, 'សែន'],
  [10000, 'ម៉ឺន'],
  [1000, 'ពាន់'],
  [100, 'រយ'],
];

export function intToKhmer(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n === 0) return KH_UNITS[0];
  if (n < 10) return KH_UNITS[n];
  if (n < 20) return 'ដប់' + (n > 10 ? KH_UNITS[n - 10] : '');
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    return KH_TENS[t] + (u ? KH_UNITS[u] : '');
  }
  for (const [pv, word] of KH_SCALES) {
    if (n >= pv) {
      const hi = Math.floor(n / pv);
      const lo = n % pv;
      return intToKhmer(hi) + word + (lo ? intToKhmer(lo) : '');
    }
  }
  return '';
}

/** Số Ả Rập / Khmer + thập phân → chữ Khmer để giọng đọc đọc thành tiếng. */
export function normalizeKhmerNumbers(text) {
  const ascii = String(text || '').replace(/[០-៩]/g, (d) => String(d.charCodeAt(0) - 0x17e0));
  return ascii.replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, (m) => {
    const [intPart, frac] = m.replace(/,/g, '').split('.');
    const n = parseInt(intPart, 10);
    if (!Number.isFinite(n)) return m;
    let words = intToKhmer(n);
    if (frac) words += ' ចុច ' + [...frac].map((d) => KH_UNITS[parseInt(d, 10)] ?? '').join(' ');
    return ` ${words} `;
  });
}

export function splitLocalSentences(text) {
  return String(text || '')
    .split(/(?<=[។!?.\n])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Chia câu dài thành mảnh ≤ maxChars để mỗi lượt tổng hợp nhanh và ổn định. */
export function splitForSpeech(text, maxChars = 110) {
  const chunks = [];
  const push = (s) => {
    const t = s.trim();
    if (t) chunks.push(t);
  };
  for (const sentence of splitLocalSentences(text)) {
    if (sentence.length <= maxChars) {
      push(sentence);
      continue;
    }
    let cur = '';
    for (const word of sentence.split(/\s+/).filter(Boolean)) {
      if (word.length > maxChars) {
        if (cur) {
          push(cur);
          cur = '';
        }
        for (let i = 0; i < word.length; i += maxChars) push(word.slice(i, i + maxChars));
        continue;
      }
      const cand = cur ? `${cur} ${word}` : word;
      if (cur && cand.length > maxChars) {
        push(cur);
        cur = word;
      } else {
        cur = cand;
      }
    }
    push(cur);
  }
  return chunks;
}

export function buildLocalVocab(meta) {
  const idOf = new Map();
  meta.vocab.forEach((c, i) => idOf.set(c, i));
  const blankId = idOf.get(meta.blank) ?? 0;
  return { idOf, blankId, addBlank: !!meta.add_blank, sampleRate: meta.sample_rate || LOCAL_TTS_SAMPLE_RATE };
}

export function localCleanText(text) {
  return normalizeKhmerNumbers(text).toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Chữ Khmer → token id (chèn blank giữa các ký tự nếu model yêu cầu). */
export function localTextToIds(text, vocab) {
  const clean = localCleanText(text);
  const ids = [];
  for (const ch of clean) {
    const id = vocab.idOf.get(ch);
    if (id !== undefined) ids.push(id);
  }
  if (!ids.length) return [];
  if (!vocab.addBlank) return ids;
  const out = [vocab.blankId];
  for (const id of ids) out.push(id, vocab.blankId);
  return out;
}

/** Float PCM (-1..1) → WAV 16-bit mono. */
export function localPcmToWav(pcm, sampleRate = LOCAL_TTS_SAMPLE_RATE) {
  const n = pcm.length;
  const bytes = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, Number(pcm[i]) || 0));
    const s = Math.round(v * 32767);
    bytes[i * 2] = s & 0xff;
    bytes[i * 2 + 1] = (s >> 8) & 0xff;
  }
  return wavFromPcm(bytes, sampleRate);
}

function hashText(t) {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/* ------------------------------- Trạng thái ------------------------------- */

const listeners = new Set();
let status = { status: 'idle', progress: 0, received: 0, total: LOCAL_TTS_BYTES, error: '', cached: false };
let worker = null;
let vocab = null;
let sampleRate = LOCAL_TTS_SAMPLE_RATE;
let initPromise = null;
let synthSeq = 0;
const pending = new Map();
let readyWaiters = [];

function emit(next) {
  status = { ...status, ...next };
  for (const fn of listeners) {
    try {
      fn(localTtsState());
    } catch {
      /* ignore */
    }
  }
}

export function localTtsState() {
  return { ...status };
}

export function onLocalTtsState(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function localTtsSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof WebAssembly !== 'undefined' &&
    typeof fetch !== 'undefined' &&
    typeof caches !== 'undefined'
  );
}

export function localTtsIsReady() {
  return status.status === 'ready' && !!worker;
}

function assetKey(key) {
  return `${location.origin}/__local-tts/${key}`;
}
function assetReq(key) {
  return new Request(assetKey(key));
}

async function openCache() {
  try {
    if (typeof caches === 'undefined') return null;
    return await caches.open(LOCAL_TTS_CACHE);
  } catch {
    return null;
  }
}

/** Đã tải đủ bộ giọng offline vào bộ nhớ máy chưa (không cần mạng để kiểm tra). */
export async function localTtsIsCached() {
  const cache = await openCache();
  if (!cache) return false;
  try {
    for (const f of LOCAL_TTS_FILES) {
      const hit = await cache.match(assetReq(f.key));
      if (!hit) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchAsset(file, onBytes) {
  const cache = await openCache();
  if (cache) {
    try {
      const hit = await cache.match(assetReq(file.key));
      if (hit) {
        const buf = await hit.arrayBuffer();
        onBytes(buf.byteLength);
        return { buf, fromCache: true };
      }
    } catch {
      /* thử tải mạng */
    }
  }
  const res = await fetch(file.url);
  if (!res.ok) throw new Error(`Không tải được ${file.key} (HTTP ${res.status})`);
  const chunks = [];
  let received = 0;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onBytes(value.byteLength);
    }
  } else {
    const b = new Uint8Array(await res.arrayBuffer());
    chunks.push(b);
    received = b.byteLength;
    onBytes(received);
  }
  if (!received) throw new Error(`Tệp ${file.key} rỗng.`);
  const blob = new Blob(chunks);
  if (cache) {
    await cache
      .put(assetReq(file.key), new Response(blob, { headers: { 'Content-Type': res.headers.get('content-type') || 'application/octet-stream' } }))
      .catch(() => {});
  }
  return { buf: await blob.arrayBuffer(), fromCache: false };
}

function handleWorkerMessage(e) {
  const m = e.data || {};
  if (m.type === 'ready') {
    const ws = readyWaiters;
    readyWaiters = [];
    for (const w of ws) w.resolve();
    return;
  }
  if (m.type === 'pcm') {
    const p = pending.get(m.id);
    if (p) {
      pending.delete(m.id);
      p.resolve(m.pcm);
    }
    return;
  }
  if (m.type === 'error') {
    const err = new Error(m.error || 'Lỗi giọng offline.');
    if (m.id != null && pending.has(m.id)) {
      pending.get(m.id).reject(err);
      pending.delete(m.id);
    } else {
      const ws = readyWaiters;
      readyWaiters = [];
      for (const w of ws) w.reject(err);
    }
  }
}

function failAll(err) {
  for (const p of pending.values()) p.reject(err);
  pending.clear();
  const ws = readyWaiters;
  readyWaiters = [];
  for (const w of ws) w.reject(err);
}

/** Tải (nếu chưa có) + nạp model vào worker. Gọi nhiều lần không tải lại. */
export function ensureLocalTtsLoaded() {
  if (localTtsIsReady()) return Promise.resolve(true);
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!localTtsSupported()) throw new Error('Trình duyệt này không chạy được giọng offline.');
    emit({ status: 'downloading', progress: 0, received: 0, total: LOCAL_TTS_BYTES, error: '' });
    let receivedTotal = 0;
    const report = (delta) => {
      receivedTotal += delta;
      const pct = Math.min(1, receivedTotal / LOCAL_TTS_BYTES);
      emit({ progress: pct, received: receivedTotal });
    };
    const parts = {};
    for (const f of LOCAL_TTS_FILES) {
      const { buf } = await fetchAsset(f, report);
      if (f.text) parts[f.key] = new TextDecoder().decode(buf);
      else parts[f.bin] = buf;
    }
    const meta = JSON.parse(parts['tts_meta.json']);
    vocab = buildLocalVocab(meta);
    sampleRate = vocab.sampleRate;
    emit({ status: 'loading', progress: 1 });
    if (!worker) {
      worker = new Worker(new URL('./localtts.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = handleWorkerMessage;
      worker.onerror = (ev) => {
        const err = new Error(ev?.message || 'Worker giọng offline lỗi.');
        failAll(err);
        emit({ status: 'error', error: err.message });
      };
    }
    const ready = new Promise((resolve, reject) => readyWaiters.push({ resolve, reject }));
    const transfer = [parts.wasm, parts.model].filter(Boolean);
    worker.postMessage(
      {
        type: 'init',
        ortText: parts['ort.wasm.min.mjs'],
        glueText: parts['ort-wasm-simd-threaded.mjs'],
        wasm: parts.wasm,
        model: parts.model,
        sampleRate,
      },
      transfer
    );
    await ready;
    emit({ status: 'ready', progress: 1, received: LOCAL_TTS_BYTES, error: '', cached: true });
    return true;
  })()
    .catch((e) => {
      const msg = e?.message || 'Không nạp được giọng offline.';
      emit({ status: 'error', error: msg });
      initPromise = null;
      throw e;
    });
  return initPromise;
}

function synthChunk(ids) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      reject(new Error('Giọng offline chưa sẵn sàng.'));
      return;
    }
    const id = ++synthSeq;
    pending.set(id, { resolve, reject });
    worker.postMessage({ type: 'synth', id, ids });
  });
}

/** Tổng hợp đoạn chữ Khmer → float PCM 22.05 kHz (ghép các mảnh câu). */
export async function localSynthPcm(text, { onProgress } = {}) {
  if (!localTtsIsReady() || !vocab) await ensureLocalTtsLoaded();
  if (!vocab) throw new Error('Giọng offline chưa sẵn sàng.');
  const chunks = splitForSpeech(text, 110)
    .map((s) => localTextToIds(s, vocab))
    .filter((a) => a.length > 0);
  if (!chunks.length) throw new Error('Chưa có chữ Khmer để đọc.');
  const gap = Math.round(sampleRate * 0.12);
  const pieces = [];
  let total = 0;
  for (let i = 0; i < chunks.length; i++) {
    const pcm = await synthChunk(chunks[i]);
    pieces.push(pcm);
    total += pcm.length + (i < chunks.length - 1 ? gap : 0);
    onProgress?.((i + 1) / chunks.length);
  }
  const out = new Float32Array(total);
  let off = 0;
  for (let i = 0; i < pieces.length; i++) {
    out.set(pieces[i], off);
    off += pieces[i].length + gap;
  }
  return { pcm: out, sampleRate, duration: out.length / sampleRate };
}

/** Tổng hợp → WAV Blob, có lưu Cache Storage để nghe lại nhanh. */
export async function localSynthWav(text) {
  const clean = localCleanText(text);
  if (!clean) throw new Error('Chưa có chữ Khmer để đọc.');
  const ckey = `wav|${LOCAL_TTS_ID}|${LOCAL_TTS_REV}|${sampleRate}|${hashText(clean)}`;
  const cache = await openCache();
  if (cache) {
    try {
      const hit = await cache.match(assetReq(ckey));
      if (hit) return await hit.blob();
    } catch {
      /* bỏ qua cache lỗi */
    }
  }
  const { pcm } = await localSynthPcm(text);
  const wav = localPcmToWav(pcm, sampleRate);
  const blob = new Blob([wav], { type: 'audio/wav' });
  if (cache) {
    await cache
      .put(assetReq(ckey), new Response(blob, { headers: { 'Content-Type': 'audio/wav' } }))
      .catch(() => {});
  }
  return blob;
}

/** Dừng mọi lượt tổng hợp đang chờ (không xoá model đã nạp). */
export function localTtsCancelPending() {
  for (const p of pending.values()) p.reject(new Error('Đã dừng.'));
  pending.clear();
}

/** Xoá giọng offline khỏi máy (model, runtime và WAV đã lưu). */
export async function removeLocalTts() {
  localTtsCancelPending();
  if (worker) {
    try {
      worker.terminate();
    } catch {
      /* ignore */
    }
    worker = null;
  }
  vocab = null;
  initPromise = null;
  try {
    if (typeof caches !== 'undefined') await caches.delete(LOCAL_TTS_CACHE);
  } catch {
    /* ignore */
  }
  emit({ status: 'idle', progress: 0, received: 0, total: LOCAL_TTS_BYTES, error: '', cached: false });
}
