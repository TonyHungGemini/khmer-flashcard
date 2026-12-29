import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TTS_MODELS,
  DEFAULT_TTS_MODEL,
  DEFAULT_TTS_VOICE,
  TTS_VOICES,
  VOICE_GROUPS,
  voicesByGender,
  voiceLabel,
  ttsCacheKey,
  b64ToBytes,
  wavFromPcm,
  geminiTts,
} from '../js/tts.js';
import { AIError } from '../js/ai.js';

const b64 = (bytes) => Buffer.from(bytes).toString('base64');

function jsonRes(status, data) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}
function okAudio(data, mimeType) {
  return jsonRes(200, { candidates: [{ content: { parts: [{ inlineData: { mimeType, data } }] } }] });
}
function captureFetch(responder) {
  const calls = [];
  const fn = async (url, init) => {
    const call = { url, body: init?.body ? JSON.parse(init.body) : null, init };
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

test('danh sách giọng đọc và mô hình TTS đúng hình dạng', () => {
  assert.equal(TTS_MODELS.length, 2);
  assert.equal(DEFAULT_TTS_MODEL, TTS_MODELS[0]);
  assert.equal(DEFAULT_TTS_VOICE, 'Kore');
  assert.equal(TTS_VOICES.length, 13);
  assert.equal(new Set(TTS_VOICES.map((v) => v.id)).size, 13);
  assert.deepEqual(voicesByGender('nam').map((v) => v.id), [
    'Orus',
    'Charon',
    'Fenrir',
    'Puck',
    'Iapetus',
    'Enceladus',
    'Algieba',
    'Alnilam',
  ]);
  assert.equal(voicesByGender('nu').length, 5);
  assert.ok(voicesByGender('nu').some((v) => v.id === DEFAULT_TTS_VOICE));
  assert.deepEqual(VOICE_GROUPS.map((g) => g.id), ['nam', 'nu']);
  for (const v of TTS_VOICES) assert.ok(v.gender === 'nam' || v.gender === 'nu');
});

test('voiceLabel hiển thị tên và mô tả giọng', () => {
  assert.equal(voiceLabel('Kore'), 'Kore — vững, rõ ràng');
  assert.equal(voiceLabel('Orus'), 'Orus — trầm, chắc');
  assert.equal(voiceLabel('CustomX'), 'CustomX');
  assert.equal(voiceLabel(''), DEFAULT_TTS_VOICE);
  assert.equal(voiceLabel(undefined), DEFAULT_TTS_VOICE);
});

test('ttsCacheKey bỏ khoảng trắng, không phân biệt hoa thường và tách theo giọng', () => {
  const a = ttsCacheKey('  Xin   Chào ', 'Kore');
  const b = ttsCacheKey('xin chào', 'Kore');
  assert.equal(a, b);
  assert.ok(a.startsWith('Kore|'));
  assert.notEqual(a, ttsCacheKey('xin chào', 'Leda'));
  assert.equal(ttsCacheKey('abc'), ttsCacheKey('abc', DEFAULT_TTS_VOICE));
  assert.match(a.split('|')[1], /^[0-9a-z]+$/);
});

test('b64ToBytes giải mã base64 kể cả có xuống dòng', () => {
  const raw = [0, 1, 127, 128, 254, 255];
  const encoded = b64(raw);
  const withBreaks = encoded.slice(0, 4) + '\n' + encoded.slice(4);
  assert.deepEqual([...b64ToBytes(encoded)], raw);
  assert.deepEqual([...b64ToBytes(withBreaks)], raw);
  assert.deepEqual([...b64ToBytes('')], []);
});

test('wavFromPcm gắn header RIFF/WAVE 44 byte chuẩn PCM 16-bit mono', () => {
  const pcm = new Uint8Array([1, 2, 3, 4, 5]);
  const out = wavFromPcm(pcm, 24000);
  assert.equal(out.length, 49);
  const view = new DataView(out.buffer);
  const ascii = (o, n) => String.fromCharCode(...out.slice(o, o + n));
  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(view.getUint32(4, true), 36 + 5);
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(view.getUint32(16, true), 16);
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 24000);
  assert.equal(view.getUint32(28, true), 48000);
  assert.equal(view.getUint16(32, true), 2);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(ascii(36, 4), 'data');
  assert.equal(view.getUint32(40, true), 5);
  assert.deepEqual([...out.slice(44)], [1, 2, 3, 4, 5]);

  const custom = wavFromPcm(pcm, 16000);
  const v2 = new DataView(custom.buffer);
  assert.equal(v2.getUint32(24, true), 16000);
  assert.equal(v2.getUint32(28, true), 32000);

  const def = new DataView(wavFromPcm(pcm).buffer);
  assert.equal(def.getUint32(24, true), 24000);
});

test('geminiTts từ chối đầu vào rỗng hoặc thiếu khoá', async () => {
  const e1 = await expectCode(geminiTts({ key: 'k', text: '   ' }), 'empty');
  assert.equal(e1.message, 'Chưa có nội dung để đọc.');
  const e2 = await expectCode(geminiTts({ key: '', text: 'សួស្តី' }), 'nokey');
  assert.equal(e2.message, 'Chưa có khoá AI. Thêm khoá Gemini trong Cài đặt nhé.');
});

test('geminiTts gửi đúng yêu cầu AUDIO và trả blob wav khi API trả wav sẵn', async () => {
  const bytes = [10, 20, 30, 40];
  const f = captureFetch(okAudio(b64(bytes), 'audio/wav'));
  const blob = await geminiTts({ key: ' k1 ', text: '  សួស្តី  ', fetchImpl: f });
  assert.equal(blob.type, 'audio/wav');
  assert.equal(blob.size, 4);
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], bytes);
  assert.equal(f.calls.length, 1);
  assert.equal(
    f.calls[0].url,
    `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_TTS_MODEL}:generateContent?key=k1`
  );
  const body = f.calls[0].body;
  assert.equal(body.contents[0].parts[0].text, 'សួស្តី');
  assert.deepEqual(body.generationConfig.responseModalities, ['AUDIO']);
  assert.equal(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, DEFAULT_TTS_VOICE);
});

test('geminiTts gói PCM thô thành WAV với đúng tần số lấy từ mimeType', async () => {
  const bytes = [5, 6, 7, 8];
  const f1 = captureFetch(okAudio(b64(bytes), 'audio/L16;codec=pcm;rate=24000'));
  const b1 = await geminiTts({ key: 'k', text: 'ក', voice: 'Leda', fetchImpl: f1 });
  assert.equal(b1.type, 'audio/wav');
  assert.equal(b1.size, 48);
  const u1 = new Uint8Array(await b1.arrayBuffer());
  assert.equal(String.fromCharCode(...u1.slice(0, 4)), 'RIFF');
  assert.equal(new DataView(u1.buffer).getUint32(24, true), 24000);
  assert.deepEqual([...u1.slice(44)], bytes);
  assert.equal(f1.calls[0].body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Leda');

  const f2 = captureFetch(okAudio(b64(bytes), 'audio/L16;rate=16000'));
  const b2 = await geminiTts({ key: 'k', text: 'ក', fetchImpl: f2 });
  const u2 = new Uint8Array(await b2.arrayBuffer());
  assert.equal(new DataView(u2.buffer).getUint32(24, true), 16000);

  const f3 = captureFetch(okAudio(b64(bytes), 'audio/pcm'));
  const b3 = await geminiTts({ key: 'k', text: 'ក', fetchImpl: f3 });
  assert.equal(b3.size, 48);
  const u3 = new Uint8Array(await b3.arrayBuffer());
  assert.equal(new DataView(u3.buffer).getUint32(24, true), 24000);
});

test('geminiTts thử mô hình kế tiếp khi mô hình đầu không nhận giọng', async () => {
  const f = captureFetch((call, n) =>
    n === 1 ? jsonRes(400, { error: { message: 'bad' } }) : okAudio(b64([1, 2]), 'audio/wav')
  );
  const blob = await geminiTts({ key: 'k', models: ['m1', 'm2'], text: 'ក', fetchImpl: f });
  assert.equal(blob.size, 2);
  assert.equal(f.calls.length, 2);
  assert.ok(f.calls[0].url.includes('/m1:generateContent'));
  assert.ok(f.calls[1].url.includes('/m2:generateContent'));
});

test('geminiTts dịch mã lỗi 400/404/429/5xx sang thông điệp chuyển giọng dự phòng', async () => {
  const e400 = await expectCode(
    geminiTts({ key: 'k', models: ['m1'], text: 'ក', fetchImpl: captureFetch(() => jsonRes(400, {})) }),
    'invalid'
  );
  assert.equal(e400.message, 'Giọng đọc này chưa dùng được — Sala chuyển sang giọng trong máy.');

  const e404 = await expectCode(
    geminiTts({ key: 'k', models: ['m1'], text: 'ក', fetchImpl: captureFetch(() => jsonRes(404, {})) }),
    'model'
  );
  assert.equal(e404.message, 'Giọng đọc này chưa dùng được — Sala chuyển sang giọng trong máy.');

  const e429 = await expectCode(
    geminiTts({ key: 'k', models: ['m1'], text: 'ក', fetchImpl: captureFetch(() => jsonRes(429, {})) }),
    'quota'
  );
  assert.equal(e429.message, 'Giọng người thật hết lượt miễn phí trong ngày — Sala chuyển sang giọng trong máy.');

  const e500 = await expectCode(
    geminiTts({ key: 'k', models: ['m1'], text: 'ក', fetchImpl: captureFetch(() => jsonRes(503, {})) }),
    'server'
  );
  assert.equal(e500.message, 'Máy chủ AI đang bận. Thử lại sau một lát nhé.');
});

test('geminiTts báo lỗi khi API trả về không có dữ liệu âm thanh', async () => {
  const f = captureFetch(jsonRes(200, { candidates: [{ content: { parts: [{ text: 'không có audio' }] } }] }));
  const e = await expectCode(geminiTts({ key: 'k', text: 'ក', fetchImpl: f }), 'empty');
  assert.equal(e.message, 'Giọng đọc chưa sinh ra được. Thử lại nhé.');
});

test('geminiTts không thử lại khi lỗi mạng hoặc bị huỷ', async () => {
  const f = captureFetch(() => {
    throw new TypeError('offline');
  });
  const e = await expectCode(geminiTts({ key: 'k', models: ['m1', 'm2'], text: 'ក', fetchImpl: f }), 'network');
  assert.ok(e.message.includes('Chưa kết nối được tới Google'));
  assert.equal(f.calls.length, 1);

  const slow = (url, init) =>
    new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
  const ac = new AbortController();
  const p = geminiTts({ key: 'k', models: ['m1', 'm2'], text: 'ក', signal: ac.signal, fetchImpl: slow });
  ac.abort();
  const e2 = await expectCode(p, 'aborted');
  assert.equal(e2.message, 'Đã dừng.');
});

test('geminiTts dùng mô hình mặc định khi danh sách models rỗng', async () => {
  const f = captureFetch(okAudio(b64([9]), 'audio/wav'));
  await geminiTts({ key: 'k', models: [], text: 'ក', fetchImpl: f });
  assert.ok(f.calls[0].url.includes(`/${DEFAULT_TTS_MODEL}:generateContent`));
});
