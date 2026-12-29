import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MODEL,
  AI_MODELS,
  AIError,
  mapHttpError,
  callGemini,
  parseJsonLoose,
  buildChatSystem,
  chatReply,
  buildSituationSystem,
  sanitizeSituation,
  generateSituation,
  buildExplainSystem,
  sanitizeExplain,
  explainCard,
  testKey,
} from '../js/ai.js';
import { SCENES, SITUATIONS } from '../js/content.js';

function jsonRes(status, data) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}
function okText(text) {
  return jsonRes(200, { candidates: [{ content: { parts: [{ text }] } }] });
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

test('mapHttpError ánh xạ mã lỗi HTTP sang thông điệp tiếng Việt', () => {
  assert.deepEqual(mapHttpError(400, 'API key not valid'), {
    code: 'auth',
    message: 'Khoá API chưa đúng. Mở Cài đặt, dán lại khoá Gemini nhé.',
  });
  assert.equal(mapHttpError(400, 'API_KEY_INVALID').code, 'auth');
  assert.equal(mapHttpError(401).code, 'auth');
  assert.equal(mapHttpError(403, 'forbidden').code, 'auth');
  assert.equal(mapHttpError(404).code, 'model');
  assert.equal(mapHttpError(429).code, 'quota');
  assert.equal(mapHttpError(500).code, 'server');
  assert.equal(mapHttpError(503).code, 'server');
  assert.equal(mapHttpError(418, 'teapot').code, 'unknown');
  assert.ok(mapHttpError(404).message.includes('gemini-flash-latest'));
});

test('callGemini chưa có khoá thì báo nokey', async () => {
  const e = await expectCode(callGemini({ key: '   ' }), 'nokey');
  assert.equal(e.userMessage, 'Chưa có khoá AI. Thêm khoá Gemini miễn phí trong Cài đặt nhé.');
});

test('callGemini gọi đúng endpoint, body và trả text đã cắt khoảng trắng', async () => {
  const f = captureFetch(okText('  Xin chào  '));
  const out = await callGemini({
    key: ' k1 ',
    system: 'SYS',
    contents: [{ role: 'user', parts: [{ text: 'hi' }] }],
    temperature: 0.3,
    maxTokens: 99,
    fetchImpl: f,
  });
  assert.equal(out, 'Xin chào');
  assert.equal(f.calls.length, 1);
  assert.equal(
    f.calls[0].url,
    `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=k1`
  );
  assert.deepEqual(f.calls[0].body.contents, [{ role: 'user', parts: [{ text: 'hi' }] }]);
  assert.equal(f.calls[0].body.systemInstruction.parts[0].text, 'SYS');
  assert.equal(f.calls[0].body.generationConfig.temperature, 0.3);
  assert.equal(f.calls[0].body.generationConfig.maxOutputTokens, 99);
  assert.equal(f.calls[0].body.generationConfig.responseMimeType, undefined);
});

test('callGemini thêm responseMimeType khi json=true', async () => {
  const f = captureFetch(okText('{"ok":true}'));
  await callGemini({ key: 'k', json: true, contents: [{ role: 'user', parts: [{ text: 'hi' }] }], fetchImpl: f });
  assert.equal(f.calls[0].body.generationConfig.responseMimeType, 'application/json');
});

test('callGemini thử mô hình kế tiếp khi mô hình đầu quá tải hoặc hết lượt', async () => {
  const f = captureFetch((call, n) => (n === 1 ? jsonRes(503, {}) : okText('OK')));
  const out = await callGemini({ key: 'k', model: 'custom-model', contents: [{ role: 'user', parts: [{ text: 'x' }] }], fetchImpl: f });
  assert.equal(out, 'OK');
  assert.equal(f.calls.length, 2);
  assert.ok(f.calls[0].url.includes('/custom-model:generateContent'));
  assert.ok(f.calls[1].url.includes(`/${DEFAULT_MODEL}:generateContent`));
});

test('callGemini thử lần lượt toàn bộ mô hình dự phòng khi 429', async () => {
  const f = captureFetch(() => jsonRes(429, {}));
  const e = await expectCode(
    callGemini({ key: 'k', contents: [{ role: 'user', parts: [{ text: 'x' }] }], fetchImpl: f }),
    'quota'
  );
  assert.equal(f.calls.length, [...new Set([DEFAULT_MODEL, ...AI_MODELS])].length);
  assert.ok(e.message.includes('hết lượt miễn phí'));
});

test('callGemini không thử lại khi lỗi xác thực hoặc yêu cầu sai', async () => {
  const f = captureFetch(() => jsonRes(403, { error: { message: 'forbidden' } }));
  await expectCode(callGemini({ key: 'k', contents: [], fetchImpl: f }), 'auth');
  assert.equal(f.calls.length, 1);

  const f2 = captureFetch(() => jsonRes(400, { error: { message: 'API key not valid' } }));
  const e = await expectCode(callGemini({ key: 'k', contents: [], fetchImpl: f2 }), 'auth');
  assert.equal(e.message, 'Khoá API chưa đúng. Mở Cài đặt, dán lại khoá Gemini nhé.');
  assert.equal(f2.calls.length, 1);
});

test('callGemini phân biệt bị chặn an toàn và trả lời trống', async () => {
  const safety = captureFetch(jsonRes(200, { candidates: [{ finishReason: 'SAFETY' }] }));
  const e1 = await expectCode(callGemini({ key: 'k', contents: [], fetchImpl: safety }), 'safety');
  assert.ok(e1.message.includes('bộ lọc an toàn'));

  const blocked = captureFetch(jsonRes(200, { promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } }));
  await expectCode(callGemini({ key: 'k', contents: [], fetchImpl: blocked }), 'safety');

  const empty = captureFetch(jsonRes(200, { candidates: [] }));
  await expectCode(callGemini({ key: 'k', contents: [], fetchImpl: empty }), 'empty');
});

test('callGemini ghép nhiều part text và chịu được body không phải JSON', async () => {
  const multi = captureFetch(
    jsonRes(200, { candidates: [{ content: { parts: [{ text: 'Xin ' }, { text: 'chào' }] } }] })
  );
  assert.equal(await callGemini({ key: 'k', contents: [], fetchImpl: multi }), 'Xin chào');

  const broken = captureFetch({ ok: false, status: 500, json: async () => { throw new Error('nojson'); } });
  await expectCode(callGemini({ key: 'k', contents: [], fetchImpl: broken, timeoutMs: 5000 }), 'server');
});

test('callGemini báo lỗi mạng khi không kết nối được', async () => {
  const f = captureFetch(() => {
    throw new TypeError('Failed to fetch');
  });
  const e = await expectCode(callGemini({ key: 'k', contents: [], fetchImpl: f }), 'network');
  assert.ok(e.message.includes('Chưa kết nối được tới Google'));
  assert.equal(f.calls.length, 1);
});

test('callGemini báo timeout khi quá hạn', async () => {
  const slow = (url, init) =>
    new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
  const e = await expectCode(
    callGemini({ key: 'k', contents: [], timeoutMs: 1200, fetchImpl: slow }),
    'timeout'
  );
  assert.equal(e.message, 'Gia sư trả lời hơi lâu. Thử lại nhé.');
});

test('callGemini dừng ngay khi người dùng huỷ (aborted)', async () => {
  const slow = (url, init) =>
    new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
  const ac = new AbortController();
  const p = callGemini({ key: 'k', contents: [], signal: ac.signal, fetchImpl: slow });
  ac.abort();
  const e = await expectCode(p, 'aborted');
  assert.equal(e.message, 'Đã dừng.');
});

test('parseJsonLoose gỡ khối mã markdown và chữ thừa quanh JSON', () => {
  assert.deepEqual(parseJsonLoose('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonLoose('```\n{"a":2}\n```'), { a: 2 });
  assert.deepEqual(parseJsonLoose('Đây là kết quả: {"a":{"b":2}} — xong'), { a: { b: 2 } });
  assert.throws(() => parseJsonLoose('không có json'), AIError);
  try {
    parseJsonLoose('{"a":}');
  } catch (e) {
    assert.equal(e.code, 'format');
    assert.equal(e.message, 'Gia sư gửi về chưa đúng định dạng.');
  }
});

test('buildChatSystem mô tả vai Sokha, định dạng 3 dòng và cảnh đang chọn', () => {
  const sys = buildChatSystem({ level: 3, scene: SCENES.find((s) => s.id === 'work') });
  assert.ok(sys.includes('Sokha'));
  assert.ok(sys.includes('ខ្មែរ:'));
  assert.ok(sys.includes('Bồi:'));
  assert.ok(sys.includes('Nghĩa:'));
  assert.ok(sys.includes('rubber-plantation'));
  assert.ok(sys.includes('Scene:'));
  const plain = buildChatSystem({});
  assert.ok(plain.includes('Elementary'));
  assert.ok(!plain.includes('Scene:'));
  assert.ok(buildChatSystem({ level: 99 }).includes('Elementary'));
  assert.ok(buildChatSystem({ level: 1 }).includes('Complete beginner'));
  assert.ok(buildChatSystem({ level: 4 }).includes('Fairly comfortable'));
});

test('chatReply ghép lịch sử trò chuyện đúng vai và gửi kèm system', async () => {
  const f = captureFetch(okText('  Chào bạn!  '));
  const out = await chatReply({
    key: 'k',
    model: 'm',
    level: 2,
    scene: SCENES[0],
    history: [
      { role: 'user', text: 'Xin chào' },
      { role: 'ai', text: 'ខ្មែរ: ...' },
      { role: 'model', text: 'Bồi: ...' },
      { role: 'user', text: '' },
    ],
    message: 'Hỏi lương',
    fetchImpl: f,
  });
  assert.equal(out, 'Chào bạn!');
  const body = f.calls[0].body;
  assert.equal(body.systemInstruction.parts[0].text, buildChatSystem({ level: 2, scene: SCENES[0] }));
  assert.deepEqual(body.contents, [
    { role: 'user', parts: [{ text: 'Xin chào' }] },
    { role: 'model', parts: [{ text: 'ខ្មែរ: ...' }] },
    { role: 'model', parts: [{ text: 'Bồi: ...' }] },
    { role: 'user', parts: [{ text: 'Hỏi lương' }] },
  ]);
  assert.equal(body.generationConfig.temperature, 0.85);
  assert.equal(body.generationConfig.maxOutputTokens, 1100);
});

test('buildSituationSystem yêu cầu JSON tình huống và đúng cấp độ', () => {
  const sys = buildSituationSystem(3);
  assert.ok(sys.includes('Return ONLY valid JSON'));
  assert.ok(sys.includes('titleVi'));
  assert.ok(sys.includes('rubber-plantation'));
  assert.ok(buildSituationSystem(99).includes('Elementary'));
});

test('sanitizeSituation lọc dòng hợp lệ, đặt nhãn người nói và id', () => {
  const raw = {
    title: 'Đi chợ',
    titleVi: 'Mua rau ở chợ',
    lines: [
      { k: 'សួស្តី', p: 'Sua sdei', vi: 'Xin chào', speaker: 'Mình' },
      { k: 'sua sdei', p: 'Sua sdei', vi: 'Thiếu chữ Khmer' },
      { k: 'ខ្មែរ', p: 'Khmai', vi: '', speaker: 'Họ' },
      { k: 'ថ្លៃ', p: 'Thlai', vi: 'Đắt' },
      { k: 'ប៉ុន្មាន', p: 'Bon man', vi: 'Bao nhiêu' },
      { k: 'អរគុណ', p: 'Or kun', vi: 'Cảm ơn', speaker: 'Người bán' },
    ],
    phrases: [
      { k: 'ថ្លៃពេក', p: 'Thlai pek', vi: 'Đắt quá', note: 'Mặc cả nhẹ' },
      { k: 'អត់', p: 'Ot', vi: 'Không' },
      { k: 'no-khmer', p: 'x', vi: 'x' },
      { k: 'ក', p: 'k', vi: 'a', note: '1' },
      { k: 'ខ', p: 'k', vi: 'b', note: '2' },
      { k: 'គ', p: 'k', vi: 'c', note: '3' },
      { k: 'ឃ', p: 'k', vi: 'd', note: '4' },
    ],
  };
  const out = sanitizeSituation(raw);
  assert.ok(out.id.startsWith('sit_'));
  assert.equal(out.id, 'sit_' + sanitizeSituation(raw).id.slice(4));
  assert.equal(out.title, 'Đi chợ');
  assert.equal(out.titleVi, 'Mua rau ở chợ');
  assert.equal(out.source, 'ai');
  assert.equal(out.scene, '');
  assert.equal(out.lines.length, 4);
  assert.deepEqual(out.lines.map((l) => l.speaker), ['Mình', 'Họ', 'Mình', 'Người bán']);
  assert.equal(out.lines[1].vi, 'Đắt');
  assert.equal(out.lines[2].vi, 'Bao nhiêu');
  assert.equal(out.lines[3].k, 'អរគុណ');
  assert.equal(out.phrases.length, 4);
  assert.equal(out.phrases[1].note, '');
});

test('sanitizeSituation ném lỗi khi thiếu tiêu đề hoặc dưới 3 dòng hợp lệ', () => {
  assert.throws(() => sanitizeSituation(null), (e) => e.code === 'format' && e.message === 'Gia sư gửi về chưa đúng định dạng.');
  assert.throws(() => sanitizeSituation('x'), (e) => e.code === 'format');
  const okLine = { k: 'កខគ', p: 'k', vi: 'v' };
  assert.throws(
    () => sanitizeSituation({ title: '', lines: [okLine, okLine, okLine] }),
    (e) => e.code === 'format' && e.message === 'Tình huống AI viết chưa đủ rõ.'
  );
  assert.throws(
    () => sanitizeSituation({ title: 'Có tên', lines: [okLine, okLine, { k: 'abc', p: 'p', vi: 'v' }] }),
    (e) => e.code === 'format' && e.message === 'Tình huống AI viết chưa đủ rõ.'
  );
  assert.throws(() => sanitizeSituation({ title: 'Có tên' }), (e) => e.code === 'format');
});

test('generateSituation gửi yêu cầu JSON kèm tình huống và chuẩn hoá kết quả', async () => {
  const draft = {
    title: 'Hỏi lương',
    titleVi: 'Hỏi tháng lương',
    lines: [
      { speaker: 'Mình', k: 'ប៉ុន្មាន', p: 'Bon man', vi: 'Bao nhiêu' },
      { speaker: 'Họ', k: 'ខែនេះ', p: 'Khe nih', vi: 'Tháng này' },
      { speaker: 'Mình', k: 'អរគុណ', p: 'Or kun', vi: 'Cảm ơn' },
    ],
    phrases: [{ k: 'ខែនេះ', p: 'Khe nih', vi: 'Tháng này', note: 'Hỏi lương' }],
  };
  const f = captureFetch(okText('```json\n' + JSON.stringify(draft) + '\n```'));
  const sit = generateSituation({
    key: 'k',
    model: 'm',
    level: 3,
    scene: SITUATIONS.find((s) => s.id === 'luong'),
    avoidTitles: ['Đi chợ', 'Xin nghỉ'],
    fetchImpl: f,
  });
  const out = await sit;
  assert.equal(out.title, 'Hỏi lương');
  assert.equal(out.scene, 'luong');
  assert.equal(out.createdAt, '');
  assert.ok(out.id.startsWith('sit_'));
  const body = f.calls[0].body;
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(body.generationConfig.temperature, 0.9);
  assert.equal(body.generationConfig.maxOutputTokens, 2600);
  assert.ok(body.systemInstruction.parts[0].text.includes('JSON'));
  const prompt = body.contents[0].parts[0].text;
  assert.ok(prompt.includes('Hỏi lương & ngày công'));
  assert.ok(prompt.includes('Target level: 3'));
  assert.ok(prompt.includes('"Đi chợ"'));
  assert.ok(prompt.includes('"Xin nghỉ"'));
});

test('generateSituation báo lỗi khi AI trả về không phải JSON hợp lệ', async () => {
  const f = captureFetch(okText('xin lỗi tôi không viết được'));
  const e = await expectCode(generateSituation({ key: 'k', level: 2, fetchImpl: f }), 'format');
  assert.equal(e.message, 'Gia sư gửi về chưa đúng định dạng.');
});

test('sanitizeExplain lọc câu tương tự và kiểm tra nội dung tối thiểu', () => {
  assert.throws(() => sanitizeExplain(null), (e) => e.code === 'format');
  assert.throws(
    () => sanitizeExplain({ literal: '  ', note: '' }),
    (e) => e.code === 'format' && e.message === 'Không đọc được lời giải thích.'
  );
  const onlyNote = sanitizeExplain({ note: 'Dùng khi chào hỏi' });
  assert.deepEqual(onlyNote, { literal: '', note: 'Dùng khi chào hỏi', similar: [], tip: '' });

  const out = sanitizeExplain({
    literal: 'Xin + chào',
    note: 'Câu chào quen thuộc.',
    tip: '  Nhớ nhé  ',
    similar: [
      { k: 'សួស្តី', p: 'Sua sdei', vi: 'Xin chào' },
      { k: 'no-khmer', p: 'x', vi: 'x' },
      { k: 'ក', p: 'k', vi: '' },
      { k: 'ខ', p: 'k', vi: 'b' },
      { k: 'គ', p: 'k', vi: 'c' },
      { k: 'ឃ', p: 'k', vi: 'd' },
    ],
  });
  assert.equal(out.literal, 'Xin + chào');
  assert.equal(out.note, 'Câu chào quen thuộc.');
  assert.equal(out.tip, 'Nhớ nhé');
  assert.equal(out.similar.length, 3);
  assert.deepEqual(out.similar[0], { k: 'សួស្តី', p: 'Sua sdei', vi: 'Xin chào' });
});

test('explainCard gửi nội dung thẻ và trả lời giải thích đã chuẩn hoá', async () => {
  const f = captureFetch(
    okText('```json\n{"literal":"A","note":"B","similar":[],"tip":"C"}\n```')
  );
  const card = { vi: 'Xin chào', p: 'Sua sdei', k: 'សួស្តី', g: 'Chào hỏi', idx: 0 };
  const out = await explainCard({ key: 'k', model: 'm', card, fetchImpl: f });
  assert.deepEqual(out, { literal: 'A', note: 'B', similar: [], tip: 'C' });
  const body = f.calls[0].body;
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(body.generationConfig.temperature, 0.6);
  assert.equal(body.generationConfig.maxOutputTokens, 1400);
  assert.ok(body.systemInstruction.parts[0].text.includes('literal'));
  const prompt = body.contents[0].parts[0].text;
  assert.ok(prompt.includes('Xin chào'));
  assert.ok(prompt.includes('សួស្តី'));
  assert.ok(prompt.includes('Sua sdei'));
  assert.ok(prompt.includes('Chào hỏi'));
});

test('testKey gọi Gemini với prompt ngắn và trả về OK', async () => {
  const f = captureFetch(okText(' OK\n'));
  const out = await testKey({ key: 'k', model: 'm', fetchImpl: f });
  assert.equal(out, 'OK');
  const body = f.calls[0].body;
  assert.equal(body.contents[0].parts[0].text, 'Reply with the single word: OK');
  assert.equal(body.generationConfig.temperature, 0);
  assert.equal(body.generationConfig.maxOutputTokens, 64);
});

test('buildExplainSystem nhắc JSON và giải thích bằng tiếng Việt', () => {
  const sys = buildExplainSystem();
  assert.ok(sys.includes('Return ONLY valid JSON'));
  assert.ok(sys.includes('Vietnamese'));
  assert.ok(sys.includes('similar'));
});
