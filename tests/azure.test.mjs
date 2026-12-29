import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AZURE_VOICE_REV,
  AZURE_OUTPUT_FORMAT,
  AZURE_VOICES,
  AZURE_REGIONS,
  DEFAULT_AZURE_VOICE,
  DEFAULT_AZURE_REGION,
  normalizeAzureVoice,
  normalizeAzureRegion,
  azureVoiceLabel,
  azurePartnerVoice,
  azureCacheKey,
  azureSsml,
  azureTts,
} from '../js/azure.js';
import { AIError } from '../js/ai.js';

const MP3 = new Uint8Array(4096).fill(7);

function audioRes({ status = 200, bytes = MP3, contentType = 'audio/mpeg' } = {}) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k) => (String(k).toLowerCase() === 'content-type' ? contentType : null) },
    arrayBuffer: async () => buf,
  };
}

function captureFetch(responder) {
  const calls = [];
  const fn = async (url, init) => {
    const call = { url, init };
    calls.push(call);
    return typeof responder === 'function' ? responder(call, calls.length) : await responder;
  };
  fn.calls = calls;
  return fn;
}

async function expectCode(promise, code) {
  try {
    await promise;
  } catch (e) {
    assert.ok(e instanceof AIError, 'phải là AIError');
    assert.equal(e.code, code);
    return e;
  }
  assert.fail('phải ném lỗi code ' + code);
}

test('danh sách giọng và vùng Azure đúng hình dạng', () => {
  assert.equal(AZURE_VOICE_REV, 1);
  assert.equal(DEFAULT_AZURE_VOICE, 'km-KH-SreymomNeural');
  assert.equal(DEFAULT_AZURE_REGION, 'eastus');
  assert.equal(AZURE_OUTPUT_FORMAT, 'audio-24khz-96kbitrate-mono-mp3');
  assert.equal(AZURE_VOICES.length, 2);
  assert.deepEqual(
    AZURE_VOICES.map((v) => v.id),
    ['km-KH-SreymomNeural', 'km-KH-PisethNeural']
  );
  assert.deepEqual(
    AZURE_VOICES.map((v) => v.gender),
    ['nu', 'nam']
  );
  assert.ok(AZURE_VOICES.every((v) => v.id.startsWith('km-KH-') && v.id.endsWith('Neural')));
  assert.ok(AZURE_VOICES.every((v) => typeof v.vi === 'string' && v.vi.length > 3));
  assert.ok(AZURE_REGIONS.length >= 10);
  assert.equal(new Set(AZURE_REGIONS.map((r) => r.id)).size, AZURE_REGIONS.length);
  assert.ok(AZURE_REGIONS.every((r) => normalizeAzureRegion(r.id) === r.id));
  assert.ok(AZURE_REGIONS.some((r) => r.id === 'southeastasia'));
});

test('chuẩn hoá giọng và vùng Azure', () => {
  assert.equal(normalizeAzureVoice('km-KH-PisethNeural'), 'km-KH-PisethNeural');
  assert.equal(normalizeAzureVoice('vi-VN-HoaiMyNeural'), DEFAULT_AZURE_VOICE);
  assert.equal(normalizeAzureVoice(''), DEFAULT_AZURE_VOICE);
  assert.equal(normalizeAzureVoice(undefined), DEFAULT_AZURE_VOICE);

  assert.equal(normalizeAzureRegion('WestUS'), 'westus');
  assert.equal(normalizeAzureRegion('  southeastasia '), 'southeastasia');
  assert.equal(normalizeAzureRegion(''), DEFAULT_AZURE_REGION);
  assert.equal(normalizeAzureRegion('không được'), DEFAULT_AZURE_REGION);
  assert.equal(normalizeAzureRegion('a'.repeat(40)), DEFAULT_AZURE_REGION);
});

test('nhãn giọng và giọng bạn diễn vai thứ hai', () => {
  const nu = azureVoiceLabel('km-KH-SreymomNeural');
  const nam = azureVoiceLabel('km-KH-PisethNeural');
  assert.match(nu, /^Sreymom — /);
  assert.match(nu, /nữ/);
  assert.match(nam, /^Piseth — /);
  assert.match(nam, /nam/);
  assert.ok(!nu.includes('-Sreymom'));
  assert.equal(azureVoiceLabel('zzz'), 'zzz');

  assert.equal(azurePartnerVoice('km-KH-SreymomNeural'), 'km-KH-PisethNeural');
  assert.equal(azurePartnerVoice('km-KH-PisethNeural'), 'km-KH-SreymomNeural');
  assert.equal(azurePartnerVoice('zzz'), 'km-KH-PisethNeural');
  assert.notEqual(azurePartnerVoice(DEFAULT_AZURE_VOICE), DEFAULT_AZURE_VOICE);
});

test('khoá cache Azure ổn định và phân biệt theo giọng', () => {
  const a = azureCacheKey('សួរ Good morning', DEFAULT_AZURE_VOICE);
  const b = azureCacheKey('  សួរ   good   morning ', DEFAULT_AZURE_VOICE);
  assert.match(a, /^azure\|km-KH-SreymomNeural\|[0-9a-z]+$/);
  assert.equal(a, b);
  assert.notEqual(a, azureCacheKey('សួរ Good morning', 'km-KH-PisethNeural'));
  assert.notEqual(a, azureCacheKey('សួរ Good night', DEFAULT_AZURE_VOICE));
  assert.equal(azureCacheKey('x', 'giọng-dị'), azureCacheKey('x', DEFAULT_AZURE_VOICE));
});

test('SSML gửi đi đúng ngôn ngữ, giọng và escapes ký tự XML', () => {
  const ssml = azureSsml('a & b <c> សួរ', 'km-KH-PisethNeural');
  assert.match(ssml, /^<speak version="1.0" xmlns="http:\/\/www\.w3\.org\/2001\/10\/synthesis" xml:lang="km-KH">/);
  assert.match(ssml, /<voice name="km-KH-PisethNeural">/);
  assert.match(ssml, /a &amp; b &lt;c&gt; សួរ/);
  assert.match(ssml, /<\/voice><\/speak>$/);
  assert.match(azureSsml('x', 'không hợp lệ'), /<voice name="km-KH-SreymomNeural">/);
  assert.match(azureSsml('   '), /<voice name="km-KH-SreymomNeural"><\/voice>/);
});

test('azureTts trả blob audio và gọi đúng endpoint/vùng', async () => {
  const fetchImpl = captureFetch(audioRes());
  const blob = await azureTts({
    key: 'AZKEY',
    region: 'WestUS',
    voice: 'km-KH-PisethNeural',
    text: 'សួរ សុំ',
    fetchImpl,
  });
  assert.equal(fetchImpl.calls.length, 1);
  const { url, init } = fetchImpl.calls[0];
  assert.equal(url, 'https://westus.tts.speech.microsoft.com/cognitiveservices/v1');
  assert.equal(init.method, 'POST');
  assert.equal(init.headers['Ocp-Apim-Subscription-Key'], 'AZKEY');
  assert.equal(init.headers['Content-Type'], 'application/ssml+xml');
  assert.equal(init.headers['X-Microsoft-OutputFormat'], AZURE_OUTPUT_FORMAT);
  assert.match(init.body, /km-KH-PisethNeural/);
  assert.ok(blob instanceof Blob);
  assert.equal(blob.type, 'audio/mpeg');
  assert.equal(blob.azureVoice, 'km-KH-PisethNeural');
  assert.equal(blob.azureRegion, 'westus');
  assert.equal(blob.size, MP3.byteLength);
});

test('azureTts giữ content-type audio của Azure nếu có', async () => {
  const fetchImpl = captureFetch(audioRes({ contentType: 'audio-24khz-48kbitrate-mono-mp3' }));
  const blob = await azureTts({ key: 'K', text: 'x', fetchImpl });
  assert.equal(blob.type, 'audio-24khz-48kbitrate-mono-mp3');
  assert.equal(blob.azureRegion, DEFAULT_AZURE_REGION);
});

test('azureTts báo lỗi khi thiếu nội dung hoặc thiếu khoá', async () => {
  const fetchImpl = captureFetch(audioRes());
  await expectCode(azureTts({ key: 'K', text: '   ', fetchImpl }), 'empty');
  await expectCode(azureTts({ key: '   ', text: 'x', fetchImpl }), 'nokey');
  assert.equal(fetchImpl.calls.length, 0);

  const bad = captureFetch(audioRes());
  await azureTts({ key: 'K', region: 'bad region', text: 'x', fetchImpl: bad });
  assert.equal(bad.calls[0].url, `https://${DEFAULT_AZURE_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`);
});

test('azureTts phân biệt lỗi khoá sai và vượt hạn mức', async () => {
  for (const status of [400, 401, 403]) {
    const e = await expectCode(
      azureTts({ key: 'K', text: 'x', fetchImpl: captureFetch(audioRes({ status })) }),
      'invalid'
    );
    assert.match(e.message, /Azure/);
  }
  const q = await expectCode(
    azureTts({ key: 'K', text: 'x', fetchImpl: captureFetch(audioRes({ status: 429 })) }),
    'quota'
  );
  assert.match(q.message, /miễn phí/);
  const n = await expectCode(
    azureTts({ key: 'K', text: 'x', fetchImpl: captureFetch(audioRes({ status: 503 })) }),
    'network'
  );
  assert.match(n.message, /Azure/);
});

test('azureTts báo lỗi khi mạng rơi, phản hồi rỗng hoặc quá thời gian', async () => {
  await expectCode(
    azureTts({
      key: 'K',
      text: 'x',
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    }),
    'network'
  );
  await expectCode(azureTts({ key: 'K', text: 'x', fetchImpl: captureFetch(audioRes({ bytes: new Uint8Array(8) })) }), 'empty');

  const slow = async (url, init) =>
    new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    });
  const e = await expectCode(azureTts({ key: 'K', text: 'x', timeoutMs: 20, fetchImpl: slow }), 'timeout');
  assert.match(e.message, /lâu/);
});

test('azureTts tôn trọng signal huỷ từ ngoài', async () => {
  const ctrl = new AbortController();
  const fetchImpl = async (url, init) =>
    new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    });
  const pending = azureTts({ key: 'K', text: 'x', signal: ctrl.signal, fetchImpl });
  ctrl.abort();
  const e = await expectCode(pending, 'aborted');
  assert.equal(e.message, 'Đã dừng.');

  const done = new AbortController();
  done.abort();
  await expectCode(azureTts({ key: 'K', text: 'x', signal: done.signal, fetchImpl }), 'aborted');
});