import test from 'node:test';
import assert from 'node:assert/strict';
import { RAW_SENTENCES } from '../js/sentences.data.js';
import {
  DAY_SIZE,
  SENTENCE_COUNT,
  TOTAL_DAYS,
  SENTENCES,
  hasKhmer,
  speakTextFor,
  getCard,
  getDayCards,
  dayRange,
  dayGroups,
  dayTopic,
  GROUPS,
  groupLabel,
  daysInGroup,
  LEVELS,
  levelInfo,
  TIPS,
  QUOTES,
  SCENES,
  SITUATIONS,
  sceneById,
  situationById,
  PASSAGES,
  PASSAGE_COUNT,
  PASSAGE_TOPICS,
  getPassage,
  KHMER_SOURCES,
} from '../js/content.js';

test('bộ dữ liệu gồm 390 câu (210 câu gốc + 180 câu mở rộng) và chia 65 ngày × 6 câu', () => {
  assert.equal(RAW_SENTENCES.length, 390);
  assert.equal(SENTENCE_COUNT, 390);
  assert.equal(DAY_SIZE, 6);
  assert.equal(TOTAL_DAYS, 65);
  assert.equal(SENTENCES.length, 390);
  assert.equal(SENTENCES[209].day, 35);
  assert.equal(SENTENCES[210].day, 36);
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const cards = getDayCards(d);
    assert.equal(cards.length, 6);
    for (const c of cards) assert.equal(c.day, d);
  }
});

test('mỗi câu có đủ vi, p, k, g, idx, day và idx liên tục', () => {
  SENTENCES.forEach((c, i) => {
    assert.equal(c.idx, i);
    for (const key of ['vi', 'p', 'k', 'g']) {
      assert.equal(typeof c[key], 'string', `câu ${i} thiếu ${key}`);
      assert.ok(c[key].trim().length > 0, `câu ${i} ${key} rỗng`);
    }
  });
});

test('390 câu có chữ Khmer tất cả trừ câu số 24 đặc biệt', () => {
  const without = SENTENCES.filter((c) => !hasKhmer(c.k));
  assert.equal(without.length, 1);
  assert.equal(without[0].idx, 24);
  assert.equal(without[0].k, '(0)');
  assert.equal(speakTextFor(without[0]), without[0].p);
  assert.equal(speakTextFor(SENTENCES[0]), SENTENCES[0].k);
});

test('getCard, getDayCards, dayRange, dayGroups, dayTopic', () => {
  assert.equal(getCard(0), SENTENCES[0]);
  assert.equal(getCard(-1), null);
  assert.equal(getCard(389), SENTENCES[389]);
  assert.equal(getCard(390), null);
  assert.equal(getDayCards(1)[0].idx, 0);
  assert.equal(getDayCards(35)[5].idx, 209);
  assert.equal(getDayCards(65)[0].idx, 384);
  assert.equal(getDayCards(65)[5].idx, 389);
  assert.equal(getDayCards(0)[0].idx, 0);
  assert.equal(getDayCards(999).length, 6);
  assert.deepEqual(dayRange(1), { start: 0, end: 5 });
  assert.deepEqual(dayRange(35), { start: 204, end: 209 });
  assert.deepEqual(dayRange(65), { start: 384, end: 389 });
  const groups = dayGroups(1);
  assert.ok(groups.length >= 1);
  assert.equal(dayTopic(1), groups.join(' · '));
});

test('GROUPS phủ toàn bộ 390 câu và daysInGroup trả các ngày hợp lệ', () => {
  const total = GROUPS.reduce((n, g) => n + g.count, 0);
  assert.equal(total, 390);
  assert.equal(GROUPS.length, 40);
  for (const g of GROUPS) {
    assert.equal(groupLabel(g.id), g.id);
    assert.ok(Number.isInteger(g.firstIdx) && g.firstIdx >= 0 && g.firstIdx < 390);
    const days = daysInGroup(g.id);
    assert.ok(days.length >= 1);
    for (const d of days) assert.ok(d >= 1 && d <= TOTAL_DAYS);
  }
});

test('LEVELS, TIPS, QUOTES, SCENES, SITUATIONS đủ hình dạng', () => {
  assert.equal(LEVELS.length, 4);
  assert.deepEqual(LEVELS.map((l) => l.id), [1, 2, 3, 4]);
  for (const l of LEVELS) {
    assert.ok(l.tag && l.label && l.desc);
  }
  assert.equal(levelInfo(3), LEVELS[2]);
  assert.equal(levelInfo(99), LEVELS[1]);
  assert.ok(TIPS.length >= 8);
  assert.ok(QUOTES.length >= 3);
  assert.ok(SCENES.length >= 4);
  assert.equal(sceneById('work').id, 'work');
  assert.equal(sceneById('khong-co'), SCENES[0]);
  assert.ok(!SCENES.some((s) => s.id === 'khong-co'));
  assert.equal(SITUATIONS.length, 6);
  for (const s of SITUATIONS) assert.ok(s.id && s.label && s.hint && s.prompt);
  assert.equal(situationById('luong').id, 'luong');
  assert.equal(situationById('khong-co'), SITUATIONS[0]);
});

test('12 đoạn đọc nhại có id riêng, đủ chủ đề và mọi dòng đều hợp lệ', () => {
  assert.equal(PASSAGE_COUNT, 12);
  assert.equal(PASSAGES.length, 12);
  assert.deepEqual(PASSAGE_TOPICS, ['Kinh doanh', 'Cuộc sống']);
  const ids = new Set();
  for (const p of PASSAGES) {
    assert.ok(p.id && !ids.has(p.id), `id trùng hoặc rỗng: ${p.id}`);
    ids.add(p.id);
    assert.ok(p.title && p.titleKh && p.intro, `đoạn ${p.id} thiếu thông tin`);
    assert.ok(hasKhmer(p.titleKh), `đoạn ${p.id} titleKh không có chữ Khmer`);
    assert.ok(PASSAGE_TOPICS.includes(p.topic));
    assert.ok(p.level >= 1 && p.level <= 3);
    assert.equal(p.cast.length, 2);
    assert.ok(p.lines.length >= 8, `đoạn ${p.id} quá ngắn`);
    for (const l of p.lines) {
      assert.ok(l.who === 0 || l.who === 1);
      assert.ok(l.vi.trim() && l.p.trim() && l.k.trim(), `đoạn ${p.id} có dòng rỗng`);
      assert.ok(hasKhmer(l.k), `đoạn ${p.id} dòng thiếu chữ Khmer: ${l.vi}`);
      if (l.idx != null) {
        const card = getCard(l.idx);
        assert.ok(card, `đoạn ${p.id} trỏ tới idx không tồn tại: ${l.idx}`);
        assert.equal(l.vi, card.vi);
        assert.equal(l.p, card.p);
        assert.equal(l.k, card.k);
      }
    }
  }
  assert.equal(getPassage('cho-sang').topic, 'Kinh doanh');
  assert.equal(getPassage('kham-benh').topic, 'Cuộc sống');
  assert.equal(getPassage('khong-co'), null);
  assert.ok(KHMER_SOURCES.length >= 4);
  for (const s of KHMER_SOURCES) {
    assert.ok(s.name && s.by);
    assert.match(s.url, /^https:\/\//);
  }
});
