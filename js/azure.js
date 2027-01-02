import { AIError } from './ai.js';
import { shortHash } from './text.js';
import { EDGE_CLIPS } from './edgeclips.data.js';

export const AZURE_VOICE_REV = 1;
export const DEFAULT_AZURE_VOICE = 'km-KH-SreymomNeural';
export const DEFAULT_AZURE_REGION = 'eastus';
export const AZURE_OUTPUT_FORMAT = 'audio-24khz-96kbitrate-mono-mp3';

export const AZURE_VOICES = [
  { id: 'km-KH-SreymomNeural', gender: 'nu', vi: 'nữ, tươi, rõ chữ' },
  { id: 'km-KH-PisethNeural', gender: 'nam', vi: 'nam, trầm, điềm đạm' },
];

export const AZURE_REGIONS = [
  { id: 'eastus', label: 'Mỹ — miền Đông' },
  { id: 'westus', label: 'Mỹ — miền Tây' },
  { id: 'centralus', label: 'Mỹ — trung tâm' },
  { id: 'southeastasia', label: 'Đông Nam Á (Singapore)' },
  { id: 'eastasia', label: 'Đông Á (Hong Kong)' },
  { id: 'japaneast', label: 'Nhật Bản (Tokyo)' },
  { id: 'koreacentral', label: 'Hàn Quốc' },
  { id: 'australiaeast', label: 'Úc — miền Đông' },
  { id: 'northeurope', label: 'Bắc Âu' },
  { id: 'westeurope', label: 'Tây Âu' },
  { id: 'francecentral', label: 'Pháp' },
  { id: 'swedencentral', label: 'Thụy Điển' },
];

const REGION_RE = /^[a-z][a-z0-9-]{2,24}$/;

export function normalizeAzureVoice(id) {
  return AZURE_VOICES.some((v) => v.id === id) ? id : DEFAULT_AZURE_VOICE;
}

export function normalizeAzureRegion(id) {
  const r = String(id || '').trim().toLowerCase();
  return REGION_RE.test(r) ? r : DEFAULT_AZURE_REGION;
}

export function azureVoiceLabel(id) {
  const v = AZURE_VOICES.find((x) => x.id === id);
  return v ? `${v.id.replace(/^km-KH-/, '').replace('Neural', '')} — ${v.vi}` : String(id || DEFAULT_AZURE_VOICE);
}

/** Giọng còn lại cho vai thứ hai trong đoạn hội thoại đọc nhại. */
export function azurePartnerVoice(id) {
  const v = AZURE_VOICES.find((x) => x.id === id) || AZURE_VOICES[0];
  return v.gender === 'nu' ? AZURE_VOICES[1].id : AZURE_VOICES[0].id;
}

export function azureCacheKey(text, voice) {
  const t = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  return `azure|${normalizeAzureVoice(voice)}|${shortHash(t)}`;
}

const BUNDLED = new Map(
  Object.entries(EDGE_CLIPS || {}).map(([voice, hashes]) => [voice, new Set(Array.isArray(hashes) ? hashes : [])])
);

function parseCacheKey(key) {
  const m = /^azure\|([^|]+)\|([0-9a-z]+)$/.exec(String(key || ''));
  return m ? { voice: m[1], hash: m[2] } : null;
}

/** Số clip giọng neural Microsoft đã đóng gói sẵn trong app (không cần khoá Azure). */
export function azureBundleSize() {
  let n = 0;
  for (const set of BUNDLED.values()) n += set.size;
  return n;
}

/** Khoá cache này có clip đóng gói sẵn trong app không. */
export function azureClipBundled(key) {
  const p = parseCacheKey(key);
  return !!(p && BUNDLED.get(p.voice)?.has(p.hash));
}

/** Đường dẫn tương đối của clip đóng gói sẵn, hoặc '' nếu không có. */
export function azureBundledClipPath(key) {
  const p = parseCacheKey(key);
  if (!p || !BUNDLED.get(p.voice)?.has(p.hash)) return '';
  return `audio/edge/${p.voice}/${p.hash}.mp3`;
}

/** Tải clip giọng neural đã đóng gói sẵn trong máy (cùng giọng km-KH của Microsoft, không cần khoá). */
export async function azureBundledTts({ key, timeoutMs = 15000, signal, fetchImpl = fetch } = {}) {
  const rel = azureBundledClipPath(key);
  if (!rel) throw new AIError('nokey', 'Câu này chưa có giọng lưu sẵn trong máy.');
  if (signal?.aborted) throw new AIError('aborted', 'Đã dừng.');
  const url = typeof document !== 'undefined' && document.baseURI ? new URL(rel, document.baseURI).href : rel;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort('timeout'), timeoutMs);
  const onAbort = () => ctrl.abort('external');
  if (signal) {
    if (signal.aborted) ctrl.abort('external');
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  const notLoaded = new AIError('bundle', 'Chưa tải được giọng về máy — cần mạng cho lần đầu nghe câu này.');
  let buf;
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal });
    if (!res || !res.ok) throw notLoaded;
    buf = await res.arrayBuffer();
  } catch (e) {
    if (signal?.aborted) throw new AIError('aborted', 'Đã dừng.');
    if (e?.code === 'bundle') throw e;
    throw notLoaded;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
  if (!buf || buf.byteLength < 64) throw new AIError('empty', 'Giọng chưa sinh ra được. Thử lại nhé.');
  const p = parseCacheKey(key);
  const blob = new Blob([buf], { type: 'audio/mpeg' });
  blob.azureVoice = normalizeAzureVoice(p?.voice);
  blob.azureRegion = 'bundled';
  return blob;
}

export function azureSsml(text, voice = DEFAULT_AZURE_VOICE) {
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="km-KH"><voice name="${normalizeAzureVoice(voice)}">${esc(
    String(text || '').trim()
  )}</voice></speak>`;
}

/** Sinh một đoạn giọng tiếng Khmer bằng giọng neural của Microsoft Azure Speech. */
export async function azureTts({
  key,
  region = DEFAULT_AZURE_REGION,
  voice = DEFAULT_AZURE_VOICE,
  text,
  timeoutMs = 20000,
  signal,
  fetchImpl = fetch,
}) {
  const content = String(text || '').trim();
  if (!content) throw new AIError('empty', 'Chưa có nội dung để đọc.');
  const k = String(key || '').trim();
  if (!k) throw new AIError('nokey', 'Chưa có khoá Azure — dán khoá trong Cài đặt nhé.');
  const r = normalizeAzureRegion(region);
  if (!REGION_RE.test(r)) throw new AIError('invalid', 'Vùng Azure chưa hợp lệ — chọn lại vùng trong Cài đặt nhé.');
  if (signal?.aborted) throw new AIError('aborted', 'Đã dừng.');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort('timeout'), timeoutMs);
  const onAbort = () => ctrl.abort('external');
  if (signal) {
    if (signal.aborted) ctrl.abort('external');
    else signal.addEventListener('abort', onAbort, { once: true });
  }

  let res;
  try {
    res = await fetchImpl(`https://${r}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': k,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': AZURE_OUTPUT_FORMAT,
        'User-Agent': 'Sala-Khmer-Flashcard',
      },
      body: azureSsml(content, voice),
      signal: ctrl.signal,
    });
  } catch {
    if (signal?.aborted) throw new AIError('aborted', 'Đã dừng.');
    if (ctrl.signal.aborted) throw new AIError('timeout', 'Giọng Azure về hơi lâu. Thử lại nhé.');
    throw new AIError('network', 'Chưa kết nối được tới Azure để lấy giọng đọc.');
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }

  if (!res.ok) {
    let code = 'network';
    if (res.status === 401 || res.status === 403 || res.status === 400) code = 'invalid';
    else if (res.status === 429) code = 'quota';
    const message =
      code === 'invalid'
        ? 'Khoá hoặc vùng Azure chưa đúng — Sala chuyển sang giọng khác nhé.'
        : code === 'quota'
          ? 'Giọng Azure đã vượt mức miễn phí hôm nay — Sala chuyển sang giọng khác nhé.'
          : 'Chưa lấy được giọng từ Azure — Sala chuyển sang giọng khác nhé.';
    throw new AIError(code, message);
  }

  const buf = await res.arrayBuffer();
  if (!buf || buf.byteLength < 64) throw new AIError('empty', 'Giọng Azure chưa sinh ra được. Thử lại nhé.');
  const type = String(res.headers?.get?.('content-type') || '');
  const blob = new Blob([buf], { type: type.includes('audio') ? type : 'audio/mpeg' });
  blob.azureVoice = normalizeAzureVoice(voice);
  blob.azureRegion = r;
  return blob;
}