import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDGE_CLIPS } from '../js/edgeclips.data.js';
import { SENTENCES, PASSAGES } from '../js/content.js';
import { hasKhmer } from '../js/text.js';
import {
  AZURE_VOICES,
  DEFAULT_AZURE_VOICE,
  azurePartnerVoice,
  azureCacheKey,
  azureBundleSize,
  azureClipBundled,
  azureBundledClipPath,
  azureBundledTts,
} from '../js/azure.js';
import { AIError } from '../js/ai.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MP3 = new Uint8Array(2048).fill(9);

function corpusTexts() {
  const texts = new Set();
  for (const s of SENTENCES) texts.add(s.k);
  for (const p of PASSAGES) for (const l of p.lines) texts.add(hasKhmer(l.k) ? l.k : l.p);
  return [...texts];
}

function clipRes({ status = 200, bytes = MP3, contentType = 'audio/mpeg' } = {}) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k) => (String(k).toLowerCase() === 'content-type' ? contentType : null) },
    arrayBuffer: async () => buf,
  };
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

test('manifest đủ toàn bộ corpus cho cả hai giọng', () => {
  const texts = corpusTexts();
  assert.ok(texts.length > 400);
  assert.equal(azureBundleSize(), texts.length * AZURE_VOICES.length);
  for (const v of AZURE_VOICES) {
    assert.ok(Array.isArray(EDGE_CLIPS[v.id]), `thiếu giọng ${v.id}`);
    assert.equal(EDGE_CLIPS[v.id].length, texts.length);
    for (const text of texts) {
      const key = azureCacheKey(text, v.id);
      assert.equal(azureClipBundled(key), true, `thiếu clip ${key}`);
      assert.equal(azureBundledClipPath(key), `audio/edge/${v.id}/${key.split('|')[2]}.mp3`);
    }
  }
  for (const p of PASSAGES) {
    for (const l of p.lines) {
      const t = hasKhmer(l.k) ? l.k : l.p;
      const primary = DEFAULT_AZURE_VOICE;
      assert.equal(azureClipBundled(azureCacheKey(t, primary)), true);
      assert.equal(azureClipBundled(azureCacheKey(t, azurePartnerVoice(primary))), true);
    }
  }
});

test('mọi clip trong manifest đều có tệp mp3 thật trong audio/edge', () => {
  for (const [voice, hashes] of Object.entries(EDGE_CLIPS)) {
    for (const h of hashes) {
      const rel = `audio/edge/${voice}/${h}.mp3`;
      const st = fs.statSync(path.join(ROOT, rel));
      assert.ok(st.size >= 500, `${rel} quá nhỏ (${st.size} byte)`);
      assert.equal(fs.readFileSync(path.join(ROOT, rel)).subarray(0, 1)[0] === 0xff || fs.readFileSync(path.join(ROOT, rel)).subarray(0, 3).toString() === 'ID3', true, `${rel} không phải mp3`);
    }
  }
});

test('khoá không có trong manifest thì báo không có clip đóng gói', () => {
  assert.equal(azureClipBundled(''), false);
  assert.equal(azureClipBundled(null), false);
  assert.equal(azureClipBundled('gemini|abc|xyz'), false);
  assert.equal(azureClipBundled(`azure|${DEFAULT_AZURE_VOICE}|zzzz`), false);
  assert.equal(azureClipBundled(`azure|km-KH-Khác|${EDGE_CLIPS[DEFAULT_AZURE_VOICE][0]}`), false);
  assert.equal(azureBundledClipPath(`azure|${DEFAULT_AZURE_VOICE}|zzzz`), '');
});

test('azureBundledTts tải đúng tệp clip và trả blob audio/mpeg', async () => {
  const key = azureCacheKey(SENTENCES[0].k, DEFAULT_AZURE_VOICE);
  const calls = [];
  const blob = await azureBundledTts({
    key,
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return clipRes();
    },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, azureBundledClipPath(key));
  assert.equal(blob.type, 'audio/mpeg');
  assert.equal(blob.size, MP3.byteLength);
  assert.equal(blob.azureVoice, DEFAULT_AZURE_VOICE);
  assert.equal(blob.azureRegion, 'bundled');
});

test('azureBundledTts phân biệt lỗi mạng, tệp rỗng, đã dừng và không có clip', async () => {
  const key = azureCacheKey(SENTENCES[0].k, DEFAULT_AZURE_VOICE);
  await expectCode(azureBundledTts({ key, fetchImpl: async () => { throw new TypeError('offline'); } }), 'bundle');
  await expectCode(azureBundledTts({ key, fetchImpl: async () => clipRes({ status: 404 }) }), 'bundle');
  await expectCode(azureBundledTts({ key, fetchImpl: async () => clipRes({ bytes: new Uint8Array(8) }) }), 'empty');
  const ac = new AbortController();
  ac.abort();
  await expectCode(azureBundledTts({ key, signal: ac.signal, fetchImpl: async () => clipRes() }), 'aborted');
  await expectCode(azureBundledTts({ key: `azure|${DEFAULT_AZURE_VOICE}|zzzz`, fetchImpl: async () => clipRes() }), 'nokey');
});
