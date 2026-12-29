import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCAL_TTS_FILES,
  LOCAL_TTS_BYTES,
  LOCAL_TTS_MB,
  LOCAL_TTS_SAMPLE_RATE,
  intToKhmer,
  normalizeKhmerNumbers,
  splitLocalSentences,
  splitForSpeech,
  buildLocalVocab,
  localCleanText,
  localTextToIds,
  localPcmToWav,
} from '../js/localtts.js';

test('intToKhmer đọc số theo cách nói tiếng Khmer', () => {
  assert.equal(intToKhmer(0), 'សូន្យ');
  assert.equal(intToKhmer(5), 'ប្រាំ');
  assert.equal(intToKhmer(10), 'ដប់');
  assert.equal(intToKhmer(11), 'ដប់មួយ');
  assert.equal(intToKhmer(21), 'ម្ភៃមួយ');
  assert.equal(intToKhmer(100), 'មួយរយ');
  assert.equal(intToKhmer(123), 'មួយរយម្ភៃបី');
  assert.equal(intToKhmer(2500), 'ពីរពាន់ប្រាំរយ');
  assert.equal(intToKhmer(100000), 'មួយសែន');
  assert.equal(intToKhmer(1000000), 'មួយលាន');
  assert.equal(intToKhmer(-3), '');
});

test('normalizeKhmerNumbers đổi số Ả Rập và số Khmer thành chữ', () => {
  assert.match(normalizeKhmerNumbers('15'), /ដប់ប្រាំ/);
  assert.match(normalizeKhmerNumbers('១២៣'), /មួយរយម្ភៃបី/);
  assert.match(normalizeKhmerNumbers('1,000'), /មួយពាន់/);
  assert.match(normalizeKhmerNumbers('2.5'), /ពីរ ចុច ប្រាំ/);
});

test('splitLocalSentences tách câu theo dấu Khmer và xuống dòng', () => {
  const parts = splitLocalSentences('សួស្តី។ ខ្ញុំទៅផ្សារ! លាហើយ');
  assert.equal(parts.length, 3);
  assert.equal(parts[0], 'សួស្តី។');
  assert.equal(parts[2], 'លាហើយ');
  assert.deepEqual(splitLocalSentences('   '), []);
});

test('splitForSpeech chia câu dài thành mảnh ngắn không vượt quá giới hạn', () => {
  const short = 'សួស្តី។ ខ្ញុំទៅផ្សារ។';
  assert.equal(splitForSpeech(short, 110).length, 2);
  const words = Array.from({ length: 40 }, () => 'សួស្តី').join(' ');
  const chunks = splitForSpeech(words, 30);
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.length <= 30, `mảnh quá dài: ${c.length}`);
  assert.equal(chunks.join(' '), words);
  const noSpace = 'ក'.repeat(50);
  const hard = splitForSpeech(noSpace, 20);
  assert.equal(hard.length, 3);
  assert.ok(hard.every((c) => c.length <= 20));
});

test('buildLocalVocab và localTextToIds chèn blank giữa các ký tự', () => {
  const meta = { vocab: ['<pad>', '@', 'ក', 'ខ', '១'], blank: '@', add_blank: true, sample_rate: 22050 };
  const vocab = buildLocalVocab(meta);
  assert.equal(vocab.blankId, 1);
  assert.equal(vocab.sampleRate, 22050);
  assert.deepEqual(localTextToIds('កខ', vocab), [1, 2, 1, 3, 1]);
  assert.deepEqual(localTextToIds('ក x ខ', vocab), [1, 2, 1, 3, 1]);
  assert.deepEqual(localTextToIds('xyz', vocab), []);
  assert.deepEqual(localTextToIds('', vocab), []);
});

test('localTextToIds không chèn blank khi model không yêu cầu', () => {
  const meta = { vocab: ['<pad>', 'ក', 'ខ'], blank: '<pad>', add_blank: false, sample_rate: 22050 };
  const vocab = buildLocalVocab(meta);
  assert.deepEqual(localTextToIds('កខ', vocab), [1, 2]);
});

test('localCleanText gộp khoảng trắng, viết thường và đọc số', () => {
  const out = localCleanText('  សួស្តី   12  ');
  assert.match(out, /^សួស្តី /);
  assert.ok(out.includes('ដប់ពីរ'));
  assert.ok(!out.includes('  '));
});

test('localPcmToWav xuất WAV 16-bit mono đúng mẫu và tốc độ', () => {
  const pcm = new Float32Array([0, 1, -1, 2, -2]);
  const wav = localPcmToWav(pcm, LOCAL_TTS_SAMPLE_RATE);
  const text = (off, n) => String.fromCharCode(...wav.slice(off, off + n));
  assert.equal(text(0, 4), 'RIFF');
  assert.equal(text(8, 4), 'WAVE');
  assert.equal(text(36, 4), 'data');
  assert.equal(wav.length, 44 + pcm.length * 2);
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), LOCAL_TTS_SAMPLE_RATE);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), pcm.length * 2);
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(46, true), 32767);
  assert.equal(view.getInt16(48, true), -32767);
  assert.equal(view.getInt16(50, true), 32767);
  assert.equal(view.getInt16(52, true), -32767);
});

test('danh sách tệp giọng offline có đủ runtime, meta và model', () => {
  const keys = LOCAL_TTS_FILES.map((f) => f.key);
  assert.ok(keys.includes('tts_meta.json'));
  assert.ok(keys.includes('khmer_tts_v3.onnx'));
  assert.ok(keys.includes('ort.wasm.min.mjs'));
  assert.ok(keys.includes('ort-wasm-simd-threaded.wasm'));
  assert.equal(LOCAL_TTS_FILES.reduce((n, f) => n + f.size, 0), LOCAL_TTS_BYTES);
  assert.ok(LOCAL_TTS_MB >= 120 && LOCAL_TTS_MB <= 130);
  assert.ok(LOCAL_TTS_FILES.every((f) => /^https:\/\//.test(f.url)));
});
