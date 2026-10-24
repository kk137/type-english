import assert from 'node:assert/strict';

globalThis.window = { matchMedia: () => ({ matches: false }) };

const {
  REVIEW_INTERVALS,
  dueCount,
  dueItems,
  localDay,
  stableShuffle,
  toItem,
  exampleFor,
  targetTokens,
  updateLearning,
  tokenize,
  splitSegments,
  currentSegment,
} = await import('../src/learning.js');

const atNoon = day => new Date(`${day}T12:00:00`).getTime();
const learn = (learning, item, success, day) => updateLearning(learning, item, success, atNoon(day));
const life = toItem(['life', '生活', 'laɪf', 'laɪf'], 'sh2024', 0);
const duplicate = toItem(['life', '生命', 'laɪf', 'laɪf'], 'sh2024', 40);

assert.equal(life.learningKey, 'sh2024:0');
assert.equal(duplicate.learningKey, 'sh2024:40');

let learning = learn({}, life, true, '2026-10-01');
assert.deepEqual(
  { streak: learning[life.learningKey].streak, level: learning[life.learningKey].level, dueDay: learning[life.learningKey].dueDay },
  { streak: 1, level: 1, dueDay: '2026-10-02' },
);

learning = learn(learning, life, true, '2026-10-01');
assert.deepEqual(
  { streak: learning[life.learningKey].streak, level: learning[life.learningKey].level, attempts: learning[life.learningKey].attempts },
  { streak: 1, level: 1, attempts: 2 },
);

learning = learn(learning, life, true, '2026-10-02');
assert.deepEqual(
  { streak: learning[life.learningKey].streak, level: learning[life.learningKey].level, dueDay: learning[life.learningKey].dueDay },
  { streak: 2, level: 2, dueDay: '2026-10-04' },
);

learning = learn(learning, life, true, '2026-10-04');
assert.deepEqual(
  { streak: learning[life.learningKey].streak, level: learning[life.learningKey].level, mastered: learning[life.learningKey].mastered, dueDay: learning[life.learningKey].dueDay },
  { streak: 3, level: 3, mastered: true, dueDay: '2026-10-08' },
);

learning = learn(learning, life, false, '2026-10-05');
assert.deepEqual(
  { streak: learning[life.learningKey].streak, level: learning[life.learningKey].level, mastered: learning[life.learningKey].mastered, dueDay: learning[life.learningKey].dueDay },
  { streak: 0, level: 0, mastered: false, dueDay: '2026-10-06' },
);

learning = learn(learning, duplicate, true, '2026-10-05');
assert.equal(Object.keys(learning).length, 2);
assert.equal(learning[duplicate.learningKey].item[1], '生命');

assert.equal(dueCount(learning, atNoon('2026-10-05')), 0);
assert.deepEqual(dueItems(learning, atNoon('2026-10-06')).map(item => item.learningKey).sort(), ['sh2024:0', 'sh2024:40']);

const legacy = {
  old: { book: 'sh2024', sourceIndex: 8, item: ['old', '旧', '', ''], due: atNoon('2026-10-06') },
};
assert.equal(dueItems(legacy, atNoon('2026-10-06'))[0].learningKey, 'old');

const shuffledA = stableShuffle([life, duplicate], 'seed:1').map(item => item.learningKey);
const shuffledB = stableShuffle([life, duplicate], 'seed:1').map(item => item.learningKey);
assert.deepEqual(shuffledA, shuffledB);
assert.equal(localDay(atNoon('2026-10-06')), '2026-10-06');
assert.deepEqual(REVIEW_INTERVALS, [1, 2, 4, 7, 15]);

// 每日统计、连续打卡
const {
  addCounts, exportPayload, normalizeStore, parseBackup, recentDays, recordDaily, streakDays, topEntries, unmaster,
} = await import('../src/learning.js');
let daily = {};
daily = recordDaily(daily, { words: 30, correct: 90, wrong: 10, ms: 60000 }, atNoon('2026-10-04'));
daily = recordDaily(daily, { words: 25 }, atNoon('2026-10-05'));
daily = recordDaily(daily, { words: 30 }, atNoon('2026-10-05'));
assert.equal(daily['2026-10-05'].words, 55);
assert.equal(streakDays(daily, 50, atNoon('2026-10-05')), 1);
assert.equal(streakDays(daily, 20, atNoon('2026-10-05')), 2);
assert.equal(streakDays(daily, 20, atNoon('2026-10-06')), 2, '今天还没练不清零');
assert.equal(streakDays(daily, 20, atNoon('2026-10-07')), 0, '断一天清零');
const days = recentDays(daily, 3, atNoon('2026-10-05'));
assert.deepEqual(days.map(day => [day.day, day.words, day.accuracy]), [['2026-10-03', 0, null], ['2026-10-04', 30, 90], ['2026-10-05', 55, null]]);
assert.deepEqual(topEntries(addCounts({ ie: 2 }, { ie: 1, ei: 5 })), [['ei', 5], ['ie', 3]]);

// 取消掌握
const masteredLearning = { k: { mastered: true, streak: 3, level: 3, dueDay: '2026-11-01', item: ['a', 'b', '', ''] } };
const reset = unmaster(masteredLearning, 'k', atNoon('2026-10-05')).k;
assert.deepEqual([reset.mastered, reset.streak, reset.level, reset.dueDay], [false, 0, 0, '2026-10-05']);

// 导出 / 导入与损坏数据清理
const store = normalizeStore({ learning: masteredLearning, goal: 999, daily: null });
assert.equal(store.goal, 50);
assert.deepEqual(store.daily, {});
assert.deepEqual(parseBackup(JSON.stringify(exportPayload(store))).learning, masteredLearning);
assert.throws(() => parseBackup('{"foo":1}'), /不是敲英语/);
assert.throws(() => parseBackup('not json'), /JSON/);
assert.throws(() => parseBackup(JSON.stringify({ app: 'type-english', version: 2, data: { learning: {} } })), /不是敲英语/);
const cleaned = normalizeStore({
  book: 'missing', accent: 'xx', volume: 999, repeat: 99, theme: 'neon', random: 'yes', segment: null,
  learning: { good: masteredLearning.k, null: null, bad: { item: {} } },
  wrong: { good: ['word', '词'], bad: {} }, letterErrors: { a: 2, b: -1, c: '3' },
});
assert.deepEqual(Object.keys(cleaned.learning), ['good']);
assert.deepEqual(Object.keys(cleaned.wrong), ['good']);
assert.deepEqual(cleaned.letterErrors, { a: 2 });
assert.deepEqual([cleaned.book, cleaned.accent, cleaned.volume, cleaned.repeat, cleaned.theme, cleaned.random, cleaned.segment], ['sh2024', 'us', 100, 1, 'dark', false, true]);
assert.equal(normalizeStore({}).volume, 80);
assert.equal(normalizeStore({ volume: 'quiet' }).volume, 80);
assert.equal(dueCount({ bad: { item: {}, dueDay: '2000-01-01' } }, atNoon('2026-10-05')), 0);

// 今日复习保留词组逐词中文
const phrase = toItem(['make plans', '制订计划', '', '', ['制订', '计划']], 'sh2024p', 3);
const phraseLearning = learn({}, phrase, true, '2026-10-01');
assert.deepEqual(dueItems(phraseLearning, atNoon('2026-10-02'))[0].gloss, ['制订', '计划']);

// 长句分段
const longText = 'Do not pet an animal when it is sleeping, eating or caring for its young.';
const longTokens = tokenize(longText);
const segs = splitSegments(longTokens);
assert.deepEqual(segs.map(s => longTokens.slice(s.from, s.to).map(t => t.text).join(' ')),
  ['Do not pet an animal when it is sleeping,', 'eating or caring for its young.']);
assert.equal(currentSegment(segs, longTokens, 0), 0);
assert.equal(currentSegment(segs, longTokens, longText.indexOf('eating')), 1);
assert.equal(currentSegment(segs, longTokens, longText.length), 1);
assert.deepEqual(splitSegments(tokenize('We walk to school every day.')), [{ from: 0, to: 6 }]);
assert.ok(splitSegments(tokenize('a b c d e f g h i j')).every(s => s.to - s.from >= 3));
assert.deepEqual(toItem(['make plans', '制订计划', '', '', ['制订', '计划']]).gloss, ['制订', '计划']);


// 例句：按来源词库查，句子不配例句，目标词含变形
const examples = { sh2024: { break: ['There is a break.', '有休息。', '课本'] }, ielts: { cancel: ['Our flight was cancelled.', '航班取消了。', '新东方原书'] } };
assert.equal(exampleFor(examples, toItem(['break', 'n.'], 'sh2024', 0)).en, 'There is a break.');
assert.equal(exampleFor(examples, toItem(['cancel', 'v.'], 'wrong', 0)).zh, '航班取消了。');
assert.equal(exampleFor(examples, toItem(['Our flight was cancelled.', 'x'], 'ieltss', 0)), null);
assert.equal(exampleFor(examples, toItem(['missing', 'x'], 'ielts', 0)), null);
assert.deepEqual([...targetTokens(tokenize('Our flight was cancelled.'), 'cancel')], [3]);
assert.deepEqual([...targetTokens(tokenize('We need to take care of our bodies.'), 'take care of')], [3, 4, 5]);
assert.deepEqual([...targetTokens(tokenize('I did my duties without complaining.'), 'duty')], [3]);

console.log('learning checks passed (17 scenarios)');
