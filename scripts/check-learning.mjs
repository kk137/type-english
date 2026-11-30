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
  PHONICS_LESSONS,
  phonicsQuestions,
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

// 键盘手误只降一级，提示或跳过（false）才清零；两者都在次日复习。
learning = learn(learning, life, 'mistake', '2026-10-05');
assert.deepEqual(
  { streak: learning[life.learningKey].streak, level: learning[life.learningKey].level, mastered: learning[life.learningKey].mastered, dueDay: learning[life.learningKey].dueDay },
  { streak: 2, level: 2, mastered: false, dueDay: '2026-10-06' },
);
learning = learn(learning, life, false, '2026-10-06');
assert.deepEqual(
  { streak: learning[life.learningKey].streak, level: learning[life.learningKey].level, mastered: learning[life.learningKey].mastered, dueDay: learning[life.learningKey].dueDay },
  { streak: 0, level: 0, mastered: false, dueDay: '2026-10-07' },
);

learning = learn(learning, duplicate, true, '2026-10-05');
assert.equal(Object.keys(learning).length, 2);
assert.equal(learning[duplicate.learningKey].item[1], '生命');

assert.equal(dueCount(learning, atNoon('2026-10-05')), 0);
assert.deepEqual(dueItems(learning, atNoon('2026-10-06')).map(item => item.learningKey).sort(), ['sh2024:40']);
assert.deepEqual(dueItems(learning, atNoon('2026-10-07')).map(item => item.learningKey).sort(), ['sh2024:0', 'sh2024:40']);

const legacy = {
  old: { book: 'sh2024', sourceIndex: 8, item: ['old', '旧', '', ''], due: atNoon('2026-10-06') },
};
assert.equal(dueItems(legacy, atNoon('2026-10-06'))[0].learningKey, 'old');

const shuffledA = stableShuffle([life, duplicate], 'seed:1').map(item => item.learningKey);
const shuffledB = stableShuffle([life, duplicate], 'seed:1').map(item => item.learningKey);
assert.deepEqual(shuffledA, shuffledB);
assert.equal(localDay(atNoon('2026-10-06')), '2026-10-06');
assert.deepEqual(REVIEW_INTERVALS, [1, 2, 4, 7, 15]);

// 音形拼写：每一层有固定、完整题目，进阶同音拼写不依赖教材词库偶然命中。
{
  assert.deepEqual(PHONICS_LESSONS.map(lesson => lesson.id), ['repeat', 'sounds', 'letters', 'cvc', 'digraphs', 'silent-e', 'alternatives']);
  assert.ok(PHONICS_LESSONS.every(lesson => lesson.questions.length >= 5));
  assert.equal(phonicsQuestions('sounds', 'test').length, 6);
  assert.equal(phonicsQuestions('missing').length, 0);
  // 选项必须含正确答案、不重复；多个种子下正确答案不能总在同一位置
  for (const lesson of PHONICS_LESSONS.filter(item => item.id !== 'repeat')) {
    const positions = new Set();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      for (const question of phonicsQuestions(lesson.id, seed, 99)) {
        assert.ok(question.choices.includes(question.answer), `${lesson.id}/${question.word} 选项缺少答案`);
        assert.equal(new Set(question.choices).size, question.choices.length, `${lesson.id}/${question.word} 选项重复`);
        positions.add(question.choices.indexOf(question.answer));
      }
    }
    assert.ok(positions.size > 1, `${lesson.id} 的正确答案位置固定`);
  }
  // 美式音标：不得出现英式 /ɒ/；单词在同一层内不重复
  assert.ok(PHONICS_LESSONS.every(lesson => lesson.questions.every(question => !question.phonemes.some(sound => sound.includes('ɒ')))));
  for (const lesson of PHONICS_LESSONS) {
    const words = lesson.questions.map(question => `${question.word}:${question.phonemes.join('')}`);
    assert.equal(new Set(words).size, words.length, `${lesson.id} 有重复题`);
  }
  const alternatives = phonicsQuestions('alternatives', 'test');
  assert.ok(alternatives.every(question => question.choices.includes(question.answer)));
  assert.ok(alternatives.some(question => question.answer === 'ai'));
  assert.ok(alternatives.some(question => question.answer === 'ow'));
}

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
  book: 'Bad Id!', accent: 'xx', volume: 999, repeat: 99, theme: 'neon', random: 'yes', segment: null,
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


// 错题 / 最常拼错词迁移到 learningKey
{
  const { migrateLegacyKeys, wrongItem, wrongKeyFor, wrongRecord, KEYS_VERSION } = await import('../src/learning.js');
  const books = {
    sh2024: [toItem(['tie', 'n. 纽带'], 'sh2024', 5), toItem(['tie', 'v. 打平'], 'sh2024', 9), toItem(['book', 'n. 书'], 'sh2024', 1)],
    ielts: [toItem(['book', 'v. 预订'], 'ielts', 7), toItem(['ailment', 'n. 疾病'], 'ielts', 3)],
  };
  const migrated = migrateLegacyKeys(normalizeStore({
    wrong: { book: ['book', 'v. 预订', '', ''], tie: ['tie', 'n. 联系'], gone: ['gone', '消失'] },
    missCount: { book: 2, tie: 1, ailment: 4, gone: 1, 'sh2024:1': 3 },
    learning: {},
  }), books);
  // 英文 + 释义唯一：迁到 learningKey，保存来源信息
  assert.deepEqual(migrated.wrong['ielts:7'], { item: ['book', 'v. 预订', '', '', null], book: 'ielts', sourceIndex: 7 });
  // 释义对不上（tie）或词库里没有（gone）：保留旧 key
  assert.deepEqual(Object.keys(migrated.wrong).sort(), ['gone', 'ielts:7', 'tie']);
  // missCount：跟随错题、词库唯一的迁移；已是新 key 的累加；歧义保留
  assert.deepEqual(migrated.missCount, { 'ielts:7': 2, tie: 1, 'ielts:3': 4, gone: 1, 'sh2024:1': 3 });
  assert.equal(migrated.keysVersion, KEYS_VERSION);
  assert.equal(normalizeStore(migrated).keysVersion, KEYS_VERSION);
  assert.equal(normalizeStore({}).keysVersion, 1);

  // 错题本里练：保留原 learningKey，计入原词的复习；旧格式（无来源）不计；同英文不同释义不再互相覆盖
  const entry = wrongItem('ielts:7', migrated.wrong['ielts:7'], 0);
  assert.equal(entry.learningKey, 'ielts:7');
  assert.equal(entry.sourceBook, 'ielts');
  assert.equal(updateLearning({}, entry, true)['ielts:7'].level, 1);
  assert.deepEqual(updateLearning({}, wrongItem('gone', migrated.wrong.gone, 2), true), {});
  assert.equal(wrongItem('tie', migrated.wrong.tie, 1).learningKey, 'tie');
  const both = { [books.sh2024[0].learningKey]: wrongRecord(books.sh2024[0]), [books.sh2024[1].learningKey]: wrongRecord(books.sh2024[1]) };
  assert.equal(normalizeStore({ wrong: both }).wrong['sh2024:9'].item[1], 'v. 打平');
  assert.equal(wrongKeyFor(both, books.sh2024[1]), 'sh2024:9');
  assert.equal(wrongKeyFor(both, books.sh2024[2]), null);
  // 旧 key 只在释义相同时才算同一条
  assert.equal(wrongKeyFor(migrated.wrong, toItem(['gone', '消失'], 'sh2024', 2)), 'gone');
  assert.equal(wrongKeyFor(migrated.wrong, toItem(['tie', 'v. 打平'], 'sh2024', 9)), null);
}

// 词库解析：两种 JSON，以及格式错误时的中文提示
{
  const { parseBook } = await import('../src/learning.js');
  // 导入词库：JSON 带 id 和例句/短语；CSV 有表头、引号、章节列；同名文件得到同一个 id
  const { parseImport } = await import('../src/learning.js');
  const json = parseImport(JSON.stringify({ id: 'ielts', name: '雅思', chapters: [{ name: 'U1', rows: [['cancel', 'v. 取消']] }], examples: { cancel: ['Cancel it.', '取消。'] }, phrases: { bad: 'x' } }), 'a.json');
  assert.deepEqual([json.id, json.name, json.chapters[0].rows.length, Object.keys(json.examples), Object.keys(json.phrases)], ['ielts', '雅思', 1, ['cancel'], []]);
  assert.equal(parseImport(JSON.stringify(Array.from({ length: 25 }, (_, i) => [`w${i}`, 'x'])), '我的词.json').chapters.length, 2);
  assert.throws(() => parseImport('{"chapters":[{"rows":[["only"]]}]}'), /第 1 章格式不对/);
  const csv = parseImport('\uFEFF英文,中文,美音标,英音标,章节\r\napple,苹果,,,Unit 1\n"look up","查找, 查阅",,,\nbook,书,bʊk,bʊk,Unit 2\n', '六下.csv');
  assert.deepEqual(csv.chapters.map(chapter => [chapter.name, chapter.rows.map(row => row[0])]), [['Unit 1', ['apple', 'look up']], ['Unit 2', ['book']]]);
  assert.equal(csv.chapters[0].rows[1][1], '查找, 查阅');
  assert.equal(csv.name, '六下');
  assert.equal(csv.id, parseImport('pen\t钢笔', '六下.tsv').id);
  assert.match(csv.id, /^u[a-z0-9]+$/);
  assert.equal(parseImport('pen\t钢笔\ncup\t杯子', 'x.tsv').chapters[0].rows[1][1], '杯子');
  assert.throws(() => parseImport('apple\n', 'x.csv'), /缺少英文或中文/);
  assert.throws(() => parseImport('{bad', 'x.json'), /JSON/);
  const flat = parseBook(Array.from({ length: 25 }, (_, i) => [`w${i}`, 'x']), 'ielts');
  assert.deepEqual(flat.chapters.map(c => c.count), [20, 5]);
  assert.equal(flat.items[24].learningKey, 'ielts:24');
  const nested = parseBook({ chapters: [{ name: 'U1', rows: [['a', 'x']] }, { name: 'U2', rows: [['b', 'y'], ['c', 'z']] }] }, 'sh2024');
  assert.deepEqual(nested.items.map(i => i.learningKey), ['sh2024:0', 'sh2024:1', 'sh2024:2']);
  assert.throws(() => parseBook({ foo: 1 }, 'x'), /格式不对/);
}

// 备份提醒：有记录、超过 7 天或从没导出；当天点「今天不再提醒」后不提醒
{
  const { backupDue } = await import('../src/learning.js');
  const day = atNoon('2026-10-20');
  const rec = { 'sh2024:0': { item: ['life', '生活'] } };
  assert.equal(backupDue(normalizeStore({}), day), false);
  assert.equal(backupDue(normalizeStore({ learning: rec }), day), true);
  assert.equal(backupDue(normalizeStore({ learning: rec, lastExport: day - 6 * 86400000 }), day), false);
  assert.equal(backupDue(normalizeStore({ learning: rec, lastExport: day - 8 * 86400000 }), day), true);
  assert.equal(backupDue(normalizeStore({ learning: rec, backupSnoozeDay: '2026-10-20' }), day), false);
  assert.equal(normalizeStore({ lastExport: 'x' }).lastExport, 0);
}

// 首页章节进度：练过/掌握/到期按学习记录推算，建议章节是第一个没练完的章
{
  const { chapterProgress, nextChapter } = await import('../src/learning.js');
  const items = Array.from({ length: 6 }, (_, i) => toItem([`w${i}`, 'x'], 'sh2024', i));
  const chapters = [{ name: 'U1', count: 2 }, { name: 'U2', count: 2 }, { name: 'U3', count: 2 }];
  let rec = learn({}, items[0], true, '2026-10-01');
  rec = learn(rec, items[1], false, '2026-10-01');
  rec = learn(rec, items[2], true, '2026-10-01');
  const progress = chapterProgress(items, chapters, rec, atNoon('2026-10-02'));
  assert.deepEqual(progress.map(p => [p.status, p.learned, p.due]), [['done', 2, 2], ['active', 1, 1], ['new', 0, 0]]);
  assert.equal(nextChapter(progress), 1);
  rec = { ...rec, 'sh2024:0': { ...rec['sh2024:0'], mastered: true }, 'sh2024:1': { ...rec['sh2024:1'], mastered: true } };
  assert.equal(chapterProgress(items, chapters, rec)[0].status, 'mastered');
  assert.equal(nextChapter(chapterProgress(items, chapters, {})), 0);
  assert.equal(normalizeStore({ book: 'review' }).lastBook, 'sh2024');
  assert.equal(normalizeStore({ book: 'ielts' }).lastBook, 'ielts');
  // 手动/章末标记「已学完」：练过一部分也显示已学习
  const marked = chapterProgress(items, chapters, rec, atNoon('2026-10-02'), { 'sh2024:1': '2026-10-02' }, 'sh2024');
  assert.deepEqual([marked[1].status, marked[1].doneDay], ['done', '2026-10-02']);
  assert.equal(nextChapter(marked), 2);
  assert.equal(chapterProgress(items, chapters, rec, atNoon('2026-10-02'), { 'ielts:1': '2026-10-02' }, 'sh2024')[1].status, 'active', '其他词库的标记不算');
  assert.deepEqual(normalizeStore({ chapterDone: { 'ielts:0': '2026-10-25', bad: 'x', 'ielts:1': 5 } }).chapterDone, { 'ielts:0': '2026-10-25' });
}

// 今日复习按词库分开：雅思和上海六上不混
{
  const sh = toItem(['life', '生活'], 'sh2024', 0);
  const ie = toItem(['cancel', '取消'], 'ielts', 0);
  let rec = learn({}, sh, true, '2026-10-01');
  rec = learn(rec, ie, true, '2026-10-01');
  const day = atNoon('2026-10-02');
  assert.deepEqual(dueItems(rec, day, 'ielts').map(item => item.learningKey), ['ielts:0']);
  assert.deepEqual(dueItems(rec, day, 'sh2024').map(item => item.learningKey), ['sh2024:0']);
  assert.equal(dueCount(rec, day, 'ielts'), 1);
  assert.equal(dueCount(rec, day), 2);
}

// 短语：按来源词库查，找不到再找其他词库；词组/句子本身不配短语；短语开关默认开
{
  const { phraseFor } = await import('../src/learning.js');
  const phrases = { sh2024: { break: ['take a break', '休息一下', ''] }, ielts: { impact: ['impact on', '影响', '剑桥雅思20'] } };
  assert.deepEqual(phraseFor(phrases, toItem(['break', 'n.'], 'sh2024', 0)), { kind: 'phrase', en: 'take a break', zh: '休息一下', source: '', gloss: null, sense: null });
  assert.equal(phraseFor(phrases, toItem(['impact', 'n.'], 'wrong', 0)).source, '剑桥雅思20');
  assert.equal(phraseFor(phrases, toItem(['make plans', '制订计划'], 'sh2024p', 0)), null);
  assert.equal(phraseFor(phrases, toItem(['missing', 'x'], 'ielts', 0)), null);
  assert.equal(phraseFor(null, toItem(['break', 'n.'], 'sh2024', 0)), null);
  assert.equal(normalizeStore({}).phrase, true);
  assert.equal(normalizeStore({ phrase: false }).phrase, false);
  assert.equal(normalizeStore({ phrase: 'x' }).phrase, true);
}

console.log('learning checks passed (23 scenarios)');
