import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_AZURE_VOICE, DEFAULT_AZURE_REGION } from '../js/azure.js';
import {
  STORAGE_KEY,
  LEGACY_KEY,
  INTERVALS,
  todayStr,
  addDays,
  daysBetween,
  dateLabelVi,
  defaultState,
  newCardRecord,
  mergeState,
  migrateLegacy,
  applyLegacyMigration,
  loadState,
  saveState,
  exportBackup,
  importBackup,
  computeStreaks,
  markTodayDone,
  markDayDone,
  markPassageDone,
  passageDoneCount,
  setCurrentDay,
  suggestDay,
  addMinutes,
  knownCount,
  againCount,
  computeStats,
  computeTopicStats,
  getCardState,
  rateCard,
  setCardSaved,
  toggleCardSaved,
  dueCards,
  againCardList,
  unseenCards,
  dayStatus,
  findItem,
  addItem,
  removeItem,
  dueItems,
  reviewItem,
  addSituation,
  removeSituation,
  saveSituationToNotebook,
  pushChat,
  chatHistoryForAI,
} from '../js/store.js';

function memStorage(init = {}) {
  const map = new Map(Object.entries(init));
  return {
    map,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

const TODAY = '2026-12-29';

test('defaultState có cấu trúc mặc định đúng', () => {
  const s = defaultState();
  assert.equal(s.app, 'sala');
  assert.equal(s.version, 2);
  assert.equal(s.profile.level, 2);
  assert.equal(s.profile.goalMin, 10);
  assert.equal(s.profile.onboarded, false);
  assert.equal(s.progress.currentDay, 1);
  assert.deepEqual(s.progress.doneDates, []);
  assert.equal(s.settings.rate, 0.9);
  assert.equal(s.settings.ttsVoice, 'Sulafat');
  assert.equal(s.settings.ttsVoiceRev, 2);
  assert.equal(s.settings.passageOffline, true);
  assert.equal(s.settings.azureKey, '');
  assert.equal(s.settings.azureRegion, DEFAULT_AZURE_REGION);
  assert.equal(s.settings.azureVoice, DEFAULT_AZURE_VOICE);
  assert.equal(s.settings.azureFirst, true);
  assert.equal(s.session, null);
  assert.equal(s.legacyMigrated, false);
  assert.deepEqual(s.cards, {});
  assert.deepEqual(s.items, []);
  assert.deepEqual(s.situations, []);
  assert.deepEqual(s.chats, []);
  assert.equal(s.chatScene, 'free');
});

test('todayStr, addDays, daysBetween, dateLabelVi', () => {
  assert.match(todayStr(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(addDays('2026-12-29', 3), '2027-01-01');
  assert.equal(addDays('2026-12-29', -1), '2026-12-28');
  assert.equal(daysBetween('2026-12-29', '2027-01-01'), 3);
  assert.equal(dateLabelVi('2026-12-29'), 'Thứ Ba, 29/12');
  assert.equal(dateLabelVi('2026-12-27'), 'Chủ nhật, 27/12');
});

test('mergeState kẹp giá trị lạ và lọc dữ liệu hỏng', () => {
  const base = defaultState();
  const merged = mergeState(base, {
    profile: { name: '  Tony  ', level: 99, goalMin: 7, onboarded: true },
    settings: { rate: 5, aiModel: 'x' },
    progress: {
      doneDates: ['2026-12-29', 'bad', '2026-12-29', 5, '2026-12-28'],
      totalMinutes: -4,
      sessions: 'abc',
      currentDay: 400,
      dayDone: { 1: '2026-12-29' },
      passageDone: { 'cho-sang': '2026-12-29', 'khong-co': '2026-12-29', 'kham-benh': 'bad-date' },
    },
    cards: {
      0: { status: 'known', met: '-2', ok: 3, intervalIdx: 99, due: '2026-12-30', saved: 1 },
      1: { status: 'weird' },
      999: { status: 'known' },
      abc: { status: 'known' },
    },
    items: [{ vi: 'Xin chào', p: 'Sua', k: 'សួស្តី' }, { vi: '' }, 'bad'],
    situations: [{ title: 'A', lines: [{ k: 'ក' }] }, { title: 'B', lines: [] }],
    chats: [{ role: 'user', text: 'hi' }, null],
    legacyMigrated: 1,
  });
  assert.equal(merged.profile.name, 'Tony');
  assert.equal(merged.profile.level, 4);
  assert.equal(merged.profile.goalMin, 10);
  assert.equal(merged.settings.rate, 1.2);
  assert.equal(merged.settings.aiModel, 'x');
  assert.equal(merged.settings.passageOffline, true);
  assert.equal(mergeState(base, { settings: { passageOffline: false } }).settings.passageOffline, false);
  assert.deepEqual(merged.progress.doneDates, ['2026-12-28', '2026-12-29']);
  assert.equal(merged.progress.totalMinutes, 0);
  assert.equal(merged.progress.sessions, 0);
  assert.equal(merged.progress.currentDay, 65);
  assert.deepEqual(merged.progress.dayDone, { 1: '2026-12-29' });
  assert.deepEqual(merged.progress.passageDone, { 'cho-sang': '2026-12-29' });
  assert.equal(merged.cards[0].met, 0);
  assert.equal(merged.cards[0].intervalIdx, INTERVALS.length - 1);
  assert.equal(merged.cards[0].saved, true);
  assert.equal(merged.cards[1].status, 'new');
  assert.equal(merged.cards[999], undefined);
  assert.equal(merged.cards.abc, undefined);
  assert.equal(merged.items.length, 1);
  assert.equal(merged.items[0].source, 'ai');
  assert.equal(merged.items[0].saved, true);
  assert.equal(merged.situations.length, 1);
  assert.equal(merged.chats.length, 1);
  assert.equal(merged.legacyMigrated, true);
  assert.equal(base.profile.name, '');
});

test('mergeState với saved rỗng hoặc không phải object trả base', () => {
  const base = defaultState();
  assert.deepEqual(mergeState(base, null), base);
  assert.deepEqual(mergeState(base, 'x'), base);
});

test('migrateLegacy chuyển results cũ sang thẻ SRS', () => {
  const legacy = {
    results: { 0: true, 1: false, 2: true, 3: true, 4: true, 5: true, 6: 'x', 999: true },
    currentDay: 3,
  };
  const m = migrateLegacy(legacy, TODAY);
  assert.ok(m);
  assert.equal(m.count, 6);
  assert.equal(m.cards[0].status, 'known');
  assert.equal(m.cards[0].intervalIdx, 1);
  assert.equal(m.cards[0].due, addDays(TODAY, INTERVALS[1]));
  assert.equal(m.cards[0].lastSeen, TODAY);
  assert.equal(m.cards[1].status, 'again');
  assert.equal(m.cards[1].intervalIdx, 0);
  assert.equal(m.cards[1].due, TODAY);
  assert.equal(m.cards[999], undefined);
  assert.equal(m.cards[6], undefined);
  assert.equal(m.currentDay, 3);
  assert.deepEqual(m.dayDone, { 1: TODAY });
});

test('migrateLegacy trả null khi không có dữ liệu hợp lệ', () => {
  assert.equal(migrateLegacy(null), null);
  assert.equal(migrateLegacy({}), null);
  assert.equal(migrateLegacy({ results: {} }), null);
  assert.equal(migrateLegacy({ results: { 0: 'yes' } }), null);
});

test('applyLegacyMigration chỉ điền thẻ còn trống và không đè tiến độ mới', () => {
  const state = defaultState();
  rateCard(state, 0, true, TODAY);
  state.progress.currentDay = 5;
  state.progress.dayDone[5] = TODAY;
  const ok = applyLegacyMigration(state, { results: { 0: false, 1: true }, currentDay: 2 }, TODAY);
  assert.equal(ok, true);
  assert.equal(state.cards[0].status, 'known');
  assert.equal(state.cards[1].status, 'known');
  assert.equal(state.progress.currentDay, 5);
  assert.equal(state.progress.dayDone[5], TODAY);
  assert.equal(applyLegacyMigration(state, null, TODAY), false);
});

test('loadState: kho trống → mặc định, đánh dấu đã xét legacy', () => {
  const st = memStorage();
  const s = loadState(st, TODAY);
  assert.equal(s.legacyMigrated, true);
  assert.deepEqual(s.cards, {});
  assert.ok(st.getItem(STORAGE_KEY));
});

test('loadState tự chuyển tiến độ từ khmer_state và giữ nguyên khóa cũ', () => {
  const legacyRaw = JSON.stringify({ results: { 0: true, 1: false }, currentDay: 2 });
  const st = memStorage({ [LEGACY_KEY]: legacyRaw });
  const s = loadState(st, TODAY);
  assert.equal(s.cards[0].status, 'known');
  assert.equal(s.cards[1].status, 'again');
  assert.equal(s.progress.currentDay, 2);
  assert.equal(s.legacyMigrated, true);
  assert.equal(st.getItem(LEGACY_KEY), legacyRaw);
  assert.ok(JSON.parse(st.getItem(STORAGE_KEY)).cards[0]);
});

test('loadState không chuyển lại legacy lần hai sau khi người dùng đã xoá thẻ', () => {
  const legacyRaw = JSON.stringify({ results: { 0: true, 1: true } });
  const st = memStorage({ [LEGACY_KEY]: legacyRaw });
  const first = loadState(st, TODAY);
  delete first.cards[0];
  delete first.cards[1];
  saveState(first, st);
  const second = loadState(st, TODAY);
  assert.equal(second.cards[0], undefined);
  assert.equal(second.cards[1], undefined);
});

test('loadState chịu được JSON hỏng và legacy hỏng', () => {
  const st = memStorage({ [STORAGE_KEY]: '{hỏng', [LEGACY_KEY]: '{hỏng' });
  const s = loadState(st, TODAY);
  assert.equal(s.profile.level, 2);
  assert.equal(s.legacyMigrated, true);
  assert.deepEqual(s.cards, {});
});

test('saveState ghi updatedAt và chịu được lỗi hết dung lượng', () => {
  const st = memStorage();
  const s = defaultState();
  saveState(s, st);
  assert.ok(s.updatedAt.includes('T'));
  const full = {
    getItem: () => null,
    setItem() {
      throw new Error('quota');
    },
  };
  assert.doesNotThrow(() => saveState(s, full));
});

test('loadState không có storage trả về state tươi', () => {
  const s = loadState(null);
  assert.equal(s.legacyMigrated, true);
  assert.equal(s.profile.onboarded, false);
});

test('exportBackup bỏ khoá AI và phiên học; importBackup kiểm tra định dạng', () => {
  const s = defaultState();
  s.settings.aiKey = 'SECRET';
  s.settings.azureKey = 'AZSECRET';
  s.profile.name = 'Tony';
  s.session = { kind: 'day' };
  const json = exportBackup(s);
  const parsed = JSON.parse(json);
  assert.equal(parsed.settings.aiKey, '');
  assert.equal(parsed.settings.azureKey, '');
  assert.equal('session' in parsed, false);
  assert.equal(parsed.profile.name, 'Tony');

  assert.throws(() => importBackup('{hỏng'), /không đọc được/);
  assert.throws(() => importBackup('{}'), /không phải bản sao lưu của Sala/);
  assert.throws(() => importBackup('{"profile":{},"cards":[]}'), /không phải bản sao lưu/);

  const restored = importBackup(json);
  assert.equal(restored.profile.name, 'Tony');
  assert.equal(restored.session, null);
  assert.equal(restored.legacyMigrated, true);
  assert.equal(restored.settings.aiKey, '');
  assert.equal(restored.settings.azureKey, '');
  assert.equal(restored.settings.azureVoice, DEFAULT_AZURE_VOICE);
});

test('mergeState chuẩn hoá giọng và vùng Azure, giữ nguyên mặc định', () => {
  const base = defaultState();
  const merged = mergeState(base, {
    settings: { azureKey: '  AZKEY  ', azureVoice: 'vi-VN-HoaiMyNeural', azureRegion: 'WestUS', azureFirst: false },
  });
  assert.equal(merged.settings.azureKey, '  AZKEY  ');
  assert.equal(merged.settings.azureVoice, DEFAULT_AZURE_VOICE);
  assert.equal(merged.settings.azureRegion, 'westus');
  assert.equal(merged.settings.azureFirst, false);
  assert.deepEqual(mergeState(defaultState(), { settings: { azureVoice: '', azureRegion: '' } }).settings.azureVoice, DEFAULT_AZURE_VOICE);
});

test('computeStreaks tính chuỗi hiện tại và kỷ lục', () => {
  const dates = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29'];
  assert.deepEqual(computeStreaks(dates, '2026-12-29'), { current: 5, best: 5 });
  assert.deepEqual(computeStreaks(['2026-12-27', '2026-12-28'], '2026-12-29'), { current: 2, best: 2 });
  assert.deepEqual(computeStreaks(['2026-12-28', '2026-12-27'], '2026-12-29'), { current: 2, best: 2 });
  assert.deepEqual(computeStreaks(['2026-12-20', '2026-12-21', '2026-12-22'], '2026-12-29'), { current: 0, best: 3 });
  assert.deepEqual(computeStreaks([], '2026-12-29'), { current: 0, best: 0 });
  assert.deepEqual(computeStreaks(['2026-12-25', '2026-12-27', '2026-12-28'], '2026-12-29'), { current: 2, best: 2 });
});

test('markTodayDone, markDayDone, setCurrentDay, suggestDay, addMinutes', () => {
  const s = defaultState();
  assert.equal(markTodayDone(s, TODAY), true);
  assert.equal(markTodayDone(s, TODAY), false);
  assert.deepEqual(s.progress.doneDates, [TODAY]);
  assert.equal(markDayDone(s, 3, TODAY), 3);
  assert.equal(s.progress.dayDone[3], TODAY);
  assert.equal(markDayDone(s, 999, TODAY), 65);
  assert.equal(setCurrentDay(s, 0), 1);
  assert.equal(setCurrentDay(s, 12), 12);
  s.progress.dayDone = { 4: TODAY };
  s.progress.currentDay = 4;
  assert.equal(suggestDay(s), 1);
  s.progress.dayDone = { 1: TODAY };
  s.progress.currentDay = 1;
  assert.equal(suggestDay(s), 2);
  s.progress.dayDone = {};
  assert.equal(suggestDay(s), 1);
  s.progress.currentDay = 4;
  assert.equal(suggestDay(s), 4);
  assert.equal(addMinutes(s, 12.6), 13);
  assert.equal(s.progress.totalMinutes, 13);
  assert.equal(s.progress.sessions, 1);
});

test('rateCard đi theo chu kỳ SRS, trả lời sai đưa về ôn ngày mai', () => {
  const s = defaultState();
  const r1 = rateCard(s, 0, true, TODAY);
  assert.equal(r1.status, 'known');
  assert.equal(r1.met, 1);
  assert.equal(r1.ok, 1);
  assert.equal(r1.intervalIdx, 1);
  assert.equal(r1.due, addDays(TODAY, INTERVALS[1]));
  const r2 = rateCard(s, 0, true, TODAY);
  assert.equal(r2.intervalIdx, 2);
  assert.equal(r2.due, addDays(TODAY, INTERVALS[2]));
  for (let i = 0; i < 10; i++) rateCard(s, 0, true, TODAY);
  assert.equal(s.cards[0].intervalIdx, INTERVALS.length - 1);
  const r3 = rateCard(s, 0, false, TODAY);
  assert.equal(r3.status, 'again');
  assert.equal(r3.intervalIdx, 0);
  assert.equal(r3.due, addDays(TODAY, 1));
  assert.equal(r3.met, 13);
  assert.equal(r3.ok, 12);
  assert.equal(getCardState(s, 0).status, 'again');
  assert.equal(knownCount(s), 0);
  assert.equal(againCount(s), 1);
  assert.deepEqual(getCardState(s, 50), newCardRecord());
});

test('setCardSaved, toggleCardSaved, dueCards, againCardList, unseenCards, dayStatus', () => {
  const s = defaultState();
  setCardSaved(s, 0, true);
  assert.equal(s.cards[0].saved, true);
  assert.equal(s.cards[0].status, 'new');
  toggleCardSaved(s, 0);
  assert.equal(s.cards[0].saved, false);
  toggleCardSaved(s, 0);
  assert.equal(s.cards[0].saved, true);

  rateCard(s, 1, false, TODAY);
  rateCard(s, 2, true, TODAY);
  assert.deepEqual(dueCards(s, TODAY), []);
  const due = dueCards(s, addDays(TODAY, 1));
  assert.deepEqual(due.map((d) => d.card.idx), [1]);
  assert.equal(dueCards(s, addDays(TODAY, 3)).length, 2);
  assert.equal(dueCards(s, addDays(TODAY, 3), 0).length, 0);
  assert.deepEqual(againCardList(s).map((d) => d.card.idx), [1]);

  const unseen = unseenCards(s);
  assert.ok(!unseen.some((c) => c.idx === 1 || c.idx === 2));
  assert.deepEqual(unseen.map((c) => c.idx), [0, 3, 4, 5]);

  markDayDone(s, 1, TODAY);
  assert.deepEqual(dayStatus(s, 1), { day: 1, total: 6, known: 1, again: 1, new: 4, done: true, allKnown: false });
  rateCard(s, 0, true, TODAY);
  rateCard(s, 3, true, TODAY);
  rateCard(s, 4, true, TODAY);
  rateCard(s, 5, true, TODAY);
  assert.equal(dayStatus(s, 1).allKnown, false);
  rateCard(s, 1, true, TODAY);
  assert.equal(dayStatus(s, 1).allKnown, true);
});

test('computeStats tổng hợp đúng và computeTopicStats theo chủ đề', () => {
  const s = defaultState();
  rateCard(s, 0, true, TODAY);
  rateCard(s, 1, false, TODAY);
  markDayDone(s, 1, TODAY);
  addMinutes(s, 8);
  setCardSaved(s, 0, true);
  addItem(s, { k: 'ក', p: 'ko', vi: 'Thử' }, TODAY);
  const st = computeStats(s, TODAY);
  assert.equal(st.streak, 1);
  assert.equal(st.best, 1);
  assert.equal(st.days, 1);
  assert.equal(st.minutes, 8);
  assert.equal(st.known, 1);
  assert.equal(st.again, 1);
  assert.equal(st.total, 390);
  assert.equal(st.totalDays, 65);
  assert.equal(st.dayDoneCount, 1);
  assert.equal(st.dueCount, 0);
  assert.equal(computeStats(s, addDays(TODAY, 1)).dueCount, 2);
  assert.equal(st.doneToday, true);
  assert.equal(st.todayDay, 2);

  const topics = computeTopicStats(s);
  assert.ok(topics.some((t) => t.known === 1));
  assert.equal(topics.reduce((n, t) => n + t.seen, 0), 2);
  assert.equal(topics.reduce((n, t) => n + t.count, 0), 390);
  for (const t of topics) {
    assert.ok(t.pct >= 0 && t.pct <= 100);
    assert.ok(Number.isInteger(t.days));
  }
});

test('addItem chống trùng, cập nhật ghi chú, removeItem, dueItems, reviewItem', () => {
  const s = defaultState();
  const a = addItem(s, { k: 'សួស្តី', p: 'Sua sdei', vi: 'Xin chào', source: 'ai' }, TODAY);
  assert.equal(a.isNew, true);
  assert.equal(a.item.due, addDays(TODAY, 1));
  assert.equal(a.item.saved, true);
  assert.equal(a.item.addedAt, TODAY);
  assert.equal(s.items.length, 1);

  const dup = addItem(s, { k: '', p: 'Sua sdei', vi: '  xin CHÀO ', note: 'Dùng khi gặp người mới' }, TODAY);
  assert.equal(dup.isNew, false);
  assert.equal(dup.item.id, a.item.id);
  assert.equal(dup.item.note, 'Dùng khi gặp người mới');
  assert.equal(s.items.length, 1);

  const bad = addItem(s, { vi: 'Không có gì' }, TODAY);
  assert.equal(bad.isNew, false);
  assert.equal(bad.item, null);

  assert.equal(findItem(s, { vi: 'xin chào' }).id, a.item.id);
  assert.equal(findItem(s, { k: 'សួស្តី' }).id, a.item.id);
  assert.equal(findItem(s, { vi: 'khác' }), null);

  assert.equal(dueItems(s, TODAY).length, 0);
  assert.equal(dueItems(s, addDays(TODAY, 1)).length, 1);

  const r1 = reviewItem(s, a.item.id, true, TODAY);
  assert.equal(r1.met, 1);
  assert.equal(r1.intervalIdx, 1);
  assert.equal(r1.due, addDays(TODAY, INTERVALS[1]));
  const r2 = reviewItem(s, a.item.id, false, TODAY);
  assert.equal(r2.intervalIdx, 0);
  assert.equal(r2.due, addDays(TODAY, 1));
  assert.equal(reviewItem(s, 'khong-co', true, TODAY), null);

  removeItem(s, a.item.id);
  assert.equal(s.items.length, 0);
});

test('addSituation, removeSituation, saveSituationToNotebook', () => {
  const s = defaultState();
  const sit = addSituation(s, {
    title: 'Xin nghỉ ốm',
    titleVi: 'Báo ốm với đội trưởng',
    scene: 'nghi-om',
    lines: [
      { speaker: 'Mình', k: 'ក', p: 'ko', vi: 'Tôi ốm' },
      { speaker: 'Họ', k: 'ខ', p: 'kho', vi: 'Nghỉ đi' },
      { speaker: 'Mình', k: 'គ', p: 'kho', vi: 'Cảm ơn' },
    ],
    phrases: [{ k: 'ឃ', p: 'kho', vi: 'Mai tôi lại', note: 'Hẹn quay lại' }],
  }, TODAY);
  assert.ok(sit.id.startsWith('sit_'));
  assert.equal(s.situations.length, 1);
  assert.equal(addSituation(s, null), null);
  assert.equal(addSituation(s, { title: 'Rỗng', lines: [] }), null);

  const added = saveSituationToNotebook(s, s.situations[0], TODAY);
  assert.equal(added, 4);
  assert.equal(s.items.length, 4);
  assert.equal(s.items[0].source, 'situation');
  assert.ok(s.items[0].note.startsWith('Hẹn'));
  assert.equal(s.items.filter((it) => it.note.startsWith('Tình huống:')).length, 3);
  assert.equal(saveSituationToNotebook(s, s.situations[0], TODAY), 0);
  assert.equal(s.items.length, 4);

  removeSituation(s, sit.id);
  assert.equal(s.situations.length, 0);
});

test('addSituation giới hạn 20 tình huống và thay thế trùng id', () => {
  const s = defaultState();
  for (let i = 0; i < 25; i++) {
    addSituation(s, { id: 'sit_' + i, title: 'T' + i, lines: [{ k: 'ក', p: 'ko', vi: 'v' }] }, TODAY);
  }
  assert.equal(s.situations.length, 20);
  assert.equal(s.situations[0].id, 'sit_24');
  addSituation(s, { id: 'sit_24', title: 'Mới', lines: [{ k: 'ក', p: 'ko', vi: 'v' }] }, TODAY);
  assert.equal(s.situations.filter((x) => x.id === 'sit_24').length, 1);
  assert.equal(s.situations[0].title, 'Mới');
});

test('pushChat giới hạn 80 tin và chatHistoryForAI lọc tin hợp lệ', () => {
  const s = defaultState();
  for (let i = 0; i < 85; i++) pushChat(s, { role: 'user', text: 'm' + i });
  assert.equal(s.chats.length, 80);
  assert.equal(s.chats[0].text, 'm5');
  assert.ok(s.chats[0].at.includes('T'));

  const hist = chatHistoryForAI(
    [
      { role: 'user', text: 'Xin chào' },
      { role: 'ai', text: 'ខ្មែរ: ...' },
      { role: 'ai', text: '', },
      { role: 'user', text: '  ' },
      { role: 'system', text: 'bỏ qua' },
      { role: 'ai', text: 'lỗi mạng', kind: 'error' },
      { role: 'user', text: 'Hỏi lương' },
    ],
    12
  );
  assert.deepEqual(hist, [
    { role: 'user', text: 'Xin chào' },
    { role: 'model', text: 'ខ្មែរ: ...' },
    { role: 'user', text: 'Hỏi lương' },
  ]);
  assert.equal(chatHistoryForAI(s.chats, 5).length, 5);
});

test('markPassageDone, passageDoneCount và dòng đọc nhại lưu vào Sổ tay', () => {
  const s = defaultState();
  assert.deepEqual(s.progress.passageDone, {});
  assert.equal(passageDoneCount(s), 0);
  assert.equal(markPassageDone(s, 'cho-sang', TODAY), true);
  assert.equal(s.progress.passageDone['cho-sang'], TODAY);
  assert.equal(markPassageDone(s, 'cho-sang', '2026-12-30'), true);
  assert.equal(s.progress.passageDone['cho-sang'], TODAY);
  assert.equal(markPassageDone(s, 'khong-co', TODAY), false);
  assert.equal(passageDoneCount(s), 1);

  const added = addItem(s, { k: 'សួស្តី', p: 'Sua', vi: 'Xin chào', note: 'Đoạn: Đi chợ sáng', source: 'passage', scene: 'Kinh doanh', title: 'Đi chợ sáng' }, TODAY);
  assert.equal(added.isNew, true);
  assert.equal(added.item.source, 'passage');
  assert.equal(added.item.title, 'Đi chợ sáng');

  const merged = mergeState(defaultState(), { items: [{ k: 'ក', p: 'ko', vi: 'Thử', source: 'passage' }] });
  assert.equal(merged.items[0].source, 'passage');
});
