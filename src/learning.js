export const CHAPTER_SIZE = 20;
// 首页「学习进度」可选的普通词库：导入的词库，id 只含小写字母和数字（今日复习、错题本是动态列表，没有章节进度）
const DYNAMIC_BOOKS = ['review', 'wrong'];
export const isCourseBook = id => typeof id === 'string' && /^[a-z0-9]+$/.test(id) && !DYNAMIC_BOOKS.includes(id);
export const STORE_KEY = 'type-english-react-v1';
export const REVIEW_INTERVALS = [1, 2, 4, 7, 15];

export const GOALS = [20, 50, 100, 200];

// 按「听音 → 分音 → 写字母」递进。每题明确写入音素，避免从通用词库的音标猜测规则。
const phonics = (word, zh, phonemes, choices, answer, hint = '') => ({ word, zh, phonemes, choices, answer, hint });
export const PHONICS_LESSONS = [
  { id: 'repeat', title: '0. 跟读发音', subtitle: '听标准音，录下自己读的声音，再回放对照', intro: '录音只保存在这次练习里，不会上传，也不会保存到浏览器。', questions: [
    phonics('sun', '太阳', ['/s/'], [], '', '舌头靠近上齿龈，轻轻送气，不带“呃”。'),
    phonics('map', '地图', ['/m/'], [], '', '双唇闭合，鼻腔发声。'),
    phonics('top', '顶部', ['/t/'], [], '', '舌尖碰上齿龈，短促放开，不带“呃”。'),
    phonics('pen', '钢笔', ['/p/'], [], '', '双唇闭合后送气，手放嘴前能感觉到气流。'),
    phonics('fan', '风扇', ['/f/'], [], '', '上齿轻碰下唇，持续吹气，不发声。'),
    phonics('van', '面包车', ['/v/'], [], '', '口型和 /f/ 一样，但声带要振动。'),
    phonics('ship', '船', ['/ʃ/'], [], '', '嘴唇微微噘起，持续送气。'),
    phonics('chat', '聊天', ['/tʃ/'], [], '', '先挡住气流，再短促放开。'),
  ] },
  { id: 'sounds', title: '1. 听音拆分', subtitle: '先听清一个词里有几个声音', intro: '一个格子代表一个声音，不代表一个字母。', questions: [
    phonics('map', '地图', ['/m/', '/æ/', '/p/'], ['2 个', '3 个', '4 个'], '3 个'),
    phonics('sun', '太阳', ['/s/', '/ʌ/', '/n/'], ['2 个', '3 个', '4 个'], '3 个'),
    phonics('fish', '鱼', ['/f/', '/ɪ/', '/ʃ/'], ['2 个', '3 个', '4 个'], '3 个', 'sh 是一个声音 /ʃ/。'),
    phonics('ship', '船', ['/ʃ/', '/ɪ/', '/p/'], ['3 个', '4 个', '5 个'], '3 个', 'sh 是一个声音 /ʃ/。'),
    phonics('chat', '聊天', ['/tʃ/', '/æ/', '/t/'], ['2 个', '3 个', '4 个'], '3 个', 'ch 是一个声音 /tʃ/。'),
    phonics('ring', '戒指；响铃', ['/r/', '/ɪ/', '/ŋ/'], ['3 个', '4 个', '5 个'], '3 个', 'ng 是一个声音 /ŋ/。'),
  ] },
  { id: 'letters', title: '2. 单字母发音', subtitle: '听一个声音，选对应字母', intro: '先练最常见的一音一字母对应。', questions: [
    phonics('map', '地图', ['/m/'], ['m', 'n', 'w'], 'm'), phonics('sun', '太阳', ['/s/'], ['s', 'c', 'z'], 's'),
    phonics('top', '顶部', ['/t/'], ['t', 'd', 'p'], 't'), phonics('pen', '钢笔', ['/p/'], ['p', 'b', 'd'], 'p'),
    phonics('van', '面包车', ['/v/'], ['v', 'f', 'w'], 'v'), phonics('zoo', '动物园', ['/z/'], ['z', 's', 'x'], 'z'),
    phonics('cat', '猫', ['/æ/'], ['a', 'e', 'i'], 'a'), phonics('bed', '床', ['/e/'], ['a', 'e', 'i'], 'e'),
    phonics('sit', '坐', ['/ɪ/'], ['e', 'i', 'o'], 'i'), phonics('hot', '热的', ['/ɑ/'], ['a', 'o', 'u'], 'o'),
    phonics('cup', '杯子', ['/ʌ/'], ['a', 'o', 'u'], 'u'),
  ] },
  { id: 'cvc', title: '3. 三音词拼写', subtitle: '听一个词，按声音顺序拼出来', intro: '把完整词拆成 3 个声音，再选择对应的字母。', questions: [
    phonics('map', '地图', ['/m/', '/æ/', '/p/'], ['m · a · p', 'm · e · p', 'n · a · p'], 'm · a · p'),
    phonics('bed', '床', ['/b/', '/e/', '/d/'], ['b · e · d', 'b · a · d', 'p · e · d'], 'b · e · d'),
    phonics('sit', '坐', ['/s/', '/ɪ/', '/t/'], ['s · i · t', 's · e · t', 'z · i · t'], 's · i · t'),
    phonics('hot', '热的', ['/h/', '/ɑ/', '/t/'], ['h · o · t', 'h · a · t', 'h · o · d'], 'h · o · t'),
    phonics('sun', '太阳', ['/s/', '/ʌ/', '/n/'], ['s · u · n', 's · o · n', 'z · u · n'], 's · u · n'),
    phonics('fish', '鱼', ['/f/', '/ɪ/', '/ʃ/'], ['f · i · sh', 'f · e · sh', 'f · i · ch'], 'f · i · sh'),
  ] },
  { id: 'digraphs', title: '4. 特殊字母组合', subtitle: '两个字母也可能只表示一个声音', intro: 'sh、ch、th、ng、ck 是一个声音的常见写法。', questions: [
    phonics('ship', '船', ['/ʃ/'], ['sh', 'ch', 'th'], 'sh'), phonics('chat', '聊天', ['/tʃ/'], ['ch', 'sh', 'ck'], 'ch'),
    phonics('thin', '薄的', ['/θ/'], ['th', 'sh', 'ch'], 'th'), phonics('this', '这个', ['/ð/'], ['th', 'dh', 'ph'], 'th'),
    phonics('ring', '戒指；响铃', ['/ŋ/'], ['ng', 'nk', 'gn'], 'ng'), phonics('back', '后面', ['/k/'], ['ck', 'ch', 'k'], 'ck'),
  ] },
  { id: 'silent-e', title: '5. 长元音与词尾 e', subtitle: '认识 a_e、i_e、o_e、u_e 的常见读音', intro: '词尾不发音的 e 常让前面的元音读字母名。', questions: [
    phonics('cake', '蛋糕', ['/eɪ/'], ['a_e', 'ai', 'ay'], 'a_e'), phonics('time', '时间', ['/aɪ/'], ['i_e', 'ie', 'y'], 'i_e'),
    phonics('home', '家', ['/oʊ/'], ['o_e', 'oa', 'ow'], 'o_e'), phonics('rule', '规则', ['/uː/'], ['u_e', 'oo', 'ew'], 'u_e'),
    phonics('these', '这些', ['/iː/'], ['e_e', 'ee', 'ea'], 'e_e'),
  ] },
  { id: 'alternatives', title: '6. 同音不同拼写', subtitle: '同一个音，要选对它的字母组合', intro: '这是进阶练习。拼写有“通常”的位置倾向，也有需要记住的词。', questions: [
    phonics('rain', '雨', ['/r/', '/eɪ/', '/n/'], ['ai', 'ay', 'a_e'], 'ai', 'ai 通常在词中。'), phonics('play', '玩', ['/p/', '/l/', '/eɪ/'], ['ai', 'ay', 'a_e'], 'ay', 'ay 通常在词尾。'),
    phonics('boat', '船', ['/b/', '/oʊ/', '/t/'], ['oa', 'ow', 'o_e'], 'oa'), phonics('snow', '雪', ['/s/', '/n/', '/oʊ/'], ['oa', 'ow', 'o_e'], 'ow'),
    phonics('coin', '硬币', ['/k/', '/ɔɪ/', '/n/'], ['oi', 'oy'], 'oi', 'oi 通常在词中。'), phonics('boy', '男孩', ['/b/', '/ɔɪ/'], ['oi', 'oy'], 'oy', 'oy 通常在词尾。'),
    phonics('moon', '月亮', ['/m/', '/uː/', '/n/'], ['oo', 'u_e', 'ew'], 'oo'), phonics('flew', '飞（过去式）', ['/f/', '/l/', '/uː/'], ['oo', 'u_e', 'ew'], 'ew'),
    phonics('cow', '奶牛', ['/k/', '/aʊ/'], ['ou', 'ow'], 'ow'), phonics('out', '外面', ['/aʊ/', '/t/'], ['ou', 'ow'], 'ou'),
  ] },
];

export const VOLUME_MIN = 0;
export const VOLUME_MAX = 100;
export const VOLUME_DEFAULT = 80;

/** 把备份或控件里的音量收成 0–100 的整数；无效值回落到默认 80。 */
export function clampVolume(value, fallback = VOLUME_DEFAULT) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(VOLUME_MAX, Math.max(VOLUME_MIN, Math.round(number)));
}

const initialStore = {
  book: 'sh2024', positions: {}, wrong: {}, learning: {}, accent: 'us', volume: VOLUME_DEFAULT, repeat: 1, random: false, segment: true, hintMode: false, example: true, phrase: true, shuffleSeed: 0,
  theme: window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark',
  goal: 50, daily: {}, letterErrors: {}, pairErrors: {}, missCount: {},
};

const asObject = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const validRow = row => Array.isArray(row) && typeof row[0] === 'string' && row[0].trim() && typeof row[1] === 'string';
// 错题本：新格式 { item, book, sourceIndex } 以 learningKey 为 key；旧格式是以英文小写为 key 的行数组（迁移不了时原样保留）
const validWrong = value => validRow(value) || (value && typeof value === 'object' && validRow(value.item) && typeof value.book === 'string' && Number.isInteger(value.sourceIndex));
const wrongMap = value => Object.fromEntries(Object.entries(asObject(value)).filter(([, entry]) => validWrong(entry)));
const learningMap = value => Object.fromEntries(Object.entries(asObject(value))
  .filter(([, record]) => record && typeof record === 'object' && !Array.isArray(record) && validRow(record.item)));
const countMap = value => Object.fromEntries(Object.entries(asObject(value))
  .filter(([, count]) => Number.isFinite(count) && count > 0));

/** 补齐字段并清理异常值；读取本地存储和导入备份共用。 */
export function normalizeStore(saved) {
  const value = asObject(saved);
  return {
    ...initialStore, ...value,
    book: DYNAMIC_BOOKS.includes(value.book) || isCourseBook(value.book) ? value.book : initialStore.book,
    // 首页展示进度的词库：上次练的普通词库；旧数据没有时取当前词库（是复习/错题本则回默认）
    lastBook: isCourseBook(value.lastBook) ? value.lastBook : isCourseBook(value.book) ? value.book : initialStore.book,
    // 练完一整章的日期：{ 'ielts:0': 'YYYY-MM-DD' }；章末自动记录，也可在首页手动标记
    chapterDone: Object.fromEntries(Object.entries(asObject(value.chapterDone))
      .filter(([key, day]) => /^[a-z0-9]+:\d+$/.test(key) && /^\d{4}-\d{2}-\d{2}$/.test(day))),
    positions: asObject(value.positions), wrong: wrongMap(value.wrong), learning: learningMap(value.learning),
    accent: ['us', 'uk'].includes(value.accent) ? value.accent : initialStore.accent,
    volume: clampVolume(value.volume, initialStore.volume),
    repeat: [1, 3, 5].includes(value.repeat) ? value.repeat : initialStore.repeat,
    random: typeof value.random === 'boolean' ? value.random : initialStore.random,
    segment: typeof value.segment === 'boolean' ? value.segment : initialStore.segment,
    hintMode: typeof value.hintMode === 'boolean' ? value.hintMode : initialStore.hintMode,
    example: typeof value.example === 'boolean' ? value.example : initialStore.example,
    phrase: typeof value.phrase === 'boolean' ? value.phrase : initialStore.phrase,
    shuffleSeed: Number.isSafeInteger(value.shuffleSeed) && value.shuffleSeed >= 0 ? value.shuffleSeed : initialStore.shuffleSeed,
    theme: ['light', 'dark'].includes(value.theme) ? value.theme : initialStore.theme,
    daily: asObject(value.daily), letterErrors: countMap(value.letterErrors), pairErrors: countMap(value.pairErrors),
    missCount: countMap(value.missCount),
    goal: GOALS.includes(value.goal) ? value.goal : initialStore.goal,
    keysVersion: value.keysVersion === KEYS_VERSION ? KEYS_VERSION : 1,
    lastExport: Number.isFinite(value.lastExport) && value.lastExport > 0 ? value.lastExport : 0,
    backupSnoozeDay: typeof value.backupSnoozeDay === 'string' ? value.backupSnoozeDay : '',
  };
}

export const BACKUP_REMIND_DAYS = 7;
/** 有学习记录且超过 7 天没导出（或从没导出过）时提醒备份；当天点过「稍后」就不再提醒。 */
export function backupDue(store, now = Date.now()) {
  if (!Object.keys(store.learning || {}).length || store.backupSnoozeDay === localDay(now)) return false;
  return !store.lastExport || now - store.lastExport > BACKUP_REMIND_DAYS * 86400000;
}

export function readStore() {
  try {
    return normalizeStore(JSON.parse(localStorage.getItem(STORE_KEY) || '{}'));
  } catch {
    return normalizeStore({});
  }
}

export function exportPayload(store, now = Date.now()) {
  return { app: 'type-english', version: 1, exportedAt: new Date(now).toISOString(), data: store };
}

/** 解析备份文件；不是本应用的备份时抛出中文错误。 */
export function parseBackup(text) {
  let json;
  try { json = JSON.parse(text); } catch { throw new Error('文件不是有效的 JSON'); }
  const data = json?.app === 'type-english' && json.version === 1 ? json.data : null;
  if (!data || typeof data !== 'object' || Array.isArray(data)
    || !data.learning || typeof data.learning !== 'object' || Array.isArray(data.learning)) {
    throw new Error('这不是敲英语导出的备份文件');
  }
  return normalizeStore(data);
}

/** 词库 JSON（数组或 { chapters }）→ { items, chapters }；learningKey 按词库内序号生成。 */
export function parseBook(json, bookId) {
  if (Array.isArray(json)) {
    const items = json.map((row, itemIndex) => toItem(row, bookId, itemIndex));
    return { items, chapters: Array.from({ length: Math.ceil(items.length / CHAPTER_SIZE) }, (_, chapterIndex) => ({ name: `第 ${chapterIndex + 1} 章`, count: Math.min(CHAPTER_SIZE, items.length - chapterIndex * CHAPTER_SIZE) })) };
  }
  if (!Array.isArray(json?.chapters)) throw new Error('词库文件格式不对');
  let itemIndex = 0;
  const items = json.chapters.flatMap(section => section.rows.map(row => toItem(row, bookId, itemIndex++)));
  return { items, chapters: json.chapters.map(section => ({ name: section.name, count: section.rows.length })) };
}

const chunkChapters = rows => Array.from({ length: Math.ceil(rows.length / CHAPTER_SIZE) }, (_, index) => ({ name: `第 ${index + 1} 章`, rows: rows.slice(index * CHAPTER_SIZE, (index + 1) * CHAPTER_SIZE) }));
const wordMap = value => Object.fromEntries(Object.entries(asObject(value)).filter(([, row]) => Array.isArray(row) && typeof row[0] === 'string' && row[0].trim()));
// 没写 id 的词库按名字生成 id：同名文件再导入就是替换，学习记录照常对应
const bookIdFor = name => `u${hash(name).toString(36)}`;

/** CSV / TSV 文本 → 行数组；支持双引号包裹（内含逗号、换行，"" 表示一个引号）。 */
function parseCsv(text) {
  const sep = text.split('\n', 1)[0].includes('\t') ? '\t' : ',';
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map(cells => cells.map(value => value.trim()));
}

/**
 * 导入的词库文件 → { id, name, chapters, examples, phrases }，出错抛中文错误。
 * JSON：词库格式（数组或 { chapters }），可带 id、name，以及 examples / phrases（{ 小写单词: 行 }，单词拼完后接着拼）；
 * CSV / TSV：每行「英文,中文,美音标,英音标,章节」，后三列可空，首行可以是表头；有章节列按章节分组，否则每 CHAPTER_SIZE 个一章。
 */
export function parseImport(text, fileName = '') {
  const source = text.replace(/^\uFEFF/, '');
  const baseName = fileName.replace(/\.[^.]+$/, '').trim() || '导入的词库';
  if (/^\s*[[{]/.test(source)) {
    let json;
    try { json = JSON.parse(source); } catch { throw new Error('文件不是有效的 JSON'); }
    const chapters = Array.isArray(json) ? chunkChapters(json) : json?.chapters;
    if (!Array.isArray(chapters) || !chapters.length) throw new Error('词库文件格式不对');
    chapters.forEach((chapter, index) => {
      if (!Array.isArray(chapter?.rows) || !chapter.rows.length || !chapter.rows.every(validRow)) throw new Error(`第 ${index + 1} 章格式不对：每行要有英文和中文`);
    });
    const name = typeof json.name === 'string' && json.name.trim() ? json.name.trim() : baseName;
    return {
      id: isCourseBook(json.id) ? json.id : bookIdFor(name), name,
      chapters: chapters.map((chapter, index) => ({ name: typeof chapter.name === 'string' && chapter.name.trim() ? chapter.name.trim() : `第 ${index + 1} 章`, rows: chapter.rows })),
      examples: wordMap(json.examples), phrases: wordMap(json.phrases),
    };
  }
  const rows = parseCsv(source).filter(cells => cells.some(Boolean));
  if (rows.length && /^(英文|英语|单词|word|english)$/i.test(rows[0][0])) rows.shift();
  if (!rows.length) throw new Error('文件里没有词');
  const bad = rows.find(cells => !cells[0] || !cells[1]);
  if (bad) throw new Error(`「${bad.filter(Boolean).join(' ')}」缺少英文或中文`);
  const items = rows.map(([en, zh, us = '', uk = '']) => [en, zh, us, uk]);
  let chapters = chunkChapters(items);
  if (rows.some(cells => cells[4])) {
    chapters = [];
    rows.forEach((cells, index) => {
      const last = chapters[chapters.length - 1];
      const name = cells[4] || last?.name || '第 1 章';
      if (last?.name === name) last.rows.push(items[index]); else chapters.push({ name, rows: [items[index]] });
    });
  }
  return { id: bookIdFor(baseName), name: baseName, chapters, examples: {}, phrases: {} };
}

export const KEYS_VERSION = 2;
export const isItemKey = key => /^[a-z0-9]+:\d+$/.test(key);
export const wrongRecord = item => ({ item: [item.en, item.zh, item.us, item.uk, item.gloss], book: item.sourceBook, sourceIndex: item.sourceIndex });

/** 错题本里的一条 → 练习条目；新格式保留原始 learningKey 和来源词库，练习结果计入该词的复习记录。 */
export function wrongItem(key, entry, index) {
  if (Array.isArray(entry)) return { ...toItem(entry, 'wrong', index, key), via: 'wrong' };
  return { ...toItem(entry.item, entry.book, entry.sourceIndex, key), via: 'wrong' };
}

/** 当前条目对应的错题 key：新 key，或尚未迁移的旧英文小写 key。 */
export function wrongKeyFor(wrong, item) {
  if (!item) return null;
  if (wrong?.[item.learningKey]) return item.learningKey;
  const legacy = item.en.toLowerCase();
  return Array.isArray(wrong?.[legacy]) && wrong[legacy][1] === item.zh ? legacy : null;
}

/**
 * 旧数据迁移：错题本、最常拼错词原来以英文小写为 key。
 * 错题按「英文 + 中文释义」在各词库里恰好找到一条才换成 learningKey；
 * missCount 只有英文：先跟随错题迁移结果，再看学习记录里是否唯一，最后看词库里是否唯一。其余保留旧 key。
 */
export function migrateLegacyKeys(store, itemsByBook) {
  const byEn = new Map();
  Object.values(itemsByBook).flat().forEach(item => {
    const key = item.en.toLowerCase();
    byEn.set(key, [...(byEn.get(key) || []), item]);
  });
  const learnedByEn = new Map();
  Object.entries(store.learning || {}).forEach(([key, record]) => {
    const en = record.item[0].trim().toLowerCase();
    learnedByEn.set(en, [...(learnedByEn.get(en) || []), key]);
  });
  const wrong = {};
  const mapped = {};
  Object.entries(store.wrong || {}).forEach(([key, entry]) => {
    if (!Array.isArray(entry)) { wrong[key] = entry; return; }
    const hits = (byEn.get(entry[0].trim().toLowerCase()) || []).filter(item => item.zh === entry[1]);
    if (hits.length === 1) {
      wrong[hits[0].learningKey] = wrongRecord(hits[0]);
      mapped[key] = hits[0].learningKey;
    } else wrong[key] = entry;
  });
  const missCount = {};
  Object.entries(store.missCount || {}).forEach(([key, count]) => {
    let target = key;
    if (!isItemKey(key)) {
      const learned = learnedByEn.get(key) || [];
      const inBooks = byEn.get(key) || [];
      target = mapped[key] || (learned.length === 1 ? learned[0] : inBooks.length === 1 ? inBooks[0].learningKey : key);
    }
    missCount[target] = (missCount[target] || 0) + count;
  });
  return { ...store, wrong, missCount, keysVersion: KEYS_VERSION };
}

export function toItem(row, book = '', sourceIndex = 0, learningKey = '') {
  return {
    en: row[0].trim(), zh: row[1], us: row[2] || '', uk: row[3] || '',
    gloss: Array.isArray(row[4]) ? row[4] : null,   // 逐词中文，与 en.split(' ') 一一对应
    sourceBook: book, sourceIndex, learningKey: learningKey || `${book}:${sourceIndex}`,
  };
}

export function localDay(value = Date.now()) {
  const date = value instanceof Date ? value : new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addLocalDays(now, days) {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return localDay(date);
}

function recordDueDay(record) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(record?.dueDay)) return record.dueDay;
  if (Number.isFinite(record?.due)) return localDay(record.due);
  return '9999-12-31';
}

// book：只取这个词库的记录（今日复习按词库分开，不把雅思和上海六上混在一起）；不传则全部
const inBook = (record, book) => !book || record?.book === book;

export function dueItems(learning, now = Date.now(), book = '') {
  const today = localDay(now);
  return Object.entries(learning || {})
    .filter(([, record]) => record?.item && inBook(record, book) && recordDueDay(record) <= today)
    .sort((a, b) => recordDueDay(a[1]).localeCompare(recordDueDay(b[1])))
    .map(([key, record]) => toItem(record.item, record.book, record.sourceIndex, key));
}

export function dueCount(learning, now = Date.now(), book = '') {
  const today = localDay(now);
  return Object.values(learning || {}).reduce((count, record) => count + (validRow(record?.item) && inBook(record, book) && recordDueDay(record) <= today ? 1 : 0), 0);
}

// result：true = 无错完成；'mistake' = 键盘手误，降一级；false = 提示或跳过，清零。
export function updateLearning(learning, item, result, now = Date.now()) {
  // 错题本里的新格式条目带原始 learningKey，照常计入；只有旧格式（没有来源词库）的不计
  if (!item?.learningKey || !item.sourceBook || item.sourceBook === 'wrong') return learning;
  const previous = learning[item.learningKey] || {};
  const today = localDay(now);
  const success = result === true;
  const mistake = result === 'mistake';
  const alreadySucceededToday = previous.lastSuccessDay === today;
  const streak = success && !alreadySucceededToday ? (previous.streak || 0) + 1 : success ? (previous.streak || 0) : mistake ? Math.max(0, (previous.streak || 0) - 1) : 0;
  const level = success && !alreadySucceededToday
    ? Math.min((previous.level || 0) + 1, REVIEW_INTERVALS.length)
    : success ? (previous.level || 0) : mistake ? Math.max(0, (previous.level || 0) - 1) : 0;
  const interval = REVIEW_INTERVALS[Math.max(0, level - 1)] || REVIEW_INTERVALS[0];
  return {
    ...learning,
    [item.learningKey]: {
      book: item.sourceBook,
      sourceIndex: item.sourceIndex,
      item: [item.en, item.zh, item.us, item.uk, item.gloss],
      streak,
      level,
      mastered: streak >= 3,
      dueDay: addLocalDays(now, success ? interval : 1),
      lastSeen: now,
      lastSuccessDay: success ? today : previous.lastSuccessDay,
      attempts: (previous.attempts || 0) + 1,
    },
  };
}

/**
 * 每章学习进度（按学习记录推算，不另存数据）：
 * learned 练过的词数（拼对或拼错都算练过），mastered 已掌握，due 今天到期，lastSeen 最近一次练习时间。
 * status：mastered 全部掌握 / done 全部练过或练完过一整章 / active 练过一部分 / new 未开始。
 * chapterDone：store.chapterDone（{ 'book:章序号': 完成日期 }），book 是词库 id。
 */
export function chapterProgress(items, chapters, learning, now = Date.now(), chapterDone = {}, book = '') {
  const today = localDay(now);
  let offset = 0;
  return chapters.map((chapter, index) => {
    const rows = items.slice(offset, offset + chapter.count);
    offset += chapter.count;
    let learned = 0; let mastered = 0; let due = 0; let lastSeen = 0;
    rows.forEach(item => {
      const record = learning?.[item.learningKey];
      if (!record || !validRow(record.item)) return;
      learned += 1;
      if (record.mastered) mastered += 1;
      if (recordDueDay(record) <= today) due += 1;
      if (Number.isFinite(record.lastSeen)) lastSeen = Math.max(lastSeen, record.lastSeen);
    });
    const count = rows.length;
    const doneDay = chapterDone?.[`${book}:${index}`] || '';
    const status = count && mastered === count ? 'mastered' : count && (learned === count || doneDay) ? 'done' : learned ? 'active' : 'new';
    return { index, name: chapter.name, count, learned, mastered, due, lastSeen, status, doneDay };
  });
}

/** 建议下一步学的章节：第一个还没全部练过的章节；都练过了就停在最后一章。 */
export function nextChapter(progress) {
  const index = progress.findIndex(item => item.status === 'active' || item.status === 'new');
  return index >= 0 ? index : Math.max(0, progress.length - 1);
}

/** 手动取消掌握：重新从 1 天间隔开始，今天即到期。 */
export function unmaster(learning, key, now = Date.now()) {
  const record = learning?.[key];
  if (!record) return learning;
  return { ...learning, [key]: { ...record, mastered: false, streak: 0, level: 0, dueDay: localDay(now) } };
}

const DAILY_KEEP = 400;

/** 累加当天的练习量：words 完成词数，correct/wrong 按键数，ms 有效练习时长。 */
export function recordDaily(daily, delta, now = Date.now()) {
  const day = localDay(now);
  const previous = daily?.[day] || {};
  const next = { ...daily, [day]: {
    words: (previous.words || 0) + (delta.words || 0),
    correct: (previous.correct || 0) + (delta.correct || 0),
    wrong: (previous.wrong || 0) + (delta.wrong || 0),
    ms: (previous.ms || 0) + (delta.ms || 0),
  } };
  const days = Object.keys(next).sort();
  days.slice(0, Math.max(0, days.length - DAILY_KEEP)).forEach(key => delete next[key]);
  return next;
}

function shiftDay(now, days) {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return localDay(date);
}

/** 连续达标天数；今天还没达标时从昨天往前数，不会因为早上还没练就清零。 */
export function streakDays(daily, goal, now = Date.now()) {
  const met = day => (daily?.[day]?.words || 0) >= goal;
  let offset = met(localDay(now)) ? 0 : -1;
  let count = 0;
  while (met(shiftDay(now, offset))) { count += 1; offset -= 1; }
  return count;
}

export function recentDays(daily, count = 14, now = Date.now()) {
  return Array.from({ length: count }, (_, index) => {
    const day = shiftDay(now, index - count + 1);
    const record = daily?.[day] || {};
    const keys = (record.correct || 0) + (record.wrong || 0);
    return { day, words: record.words || 0, ms: record.ms || 0, accuracy: keys ? Math.round(record.correct / keys * 100) : null };
  });
}

export function addCounts(target, counts) {
  const next = { ...target };
  Object.entries(counts).forEach(([key, value]) => { next[key] = (next[key] || 0) + value; });
  return next;
}

export function topEntries(map, count = 8) {
  return Object.entries(map || {}).sort((a, b) => b[1] - a[1]).slice(0, count);
}

function hash(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function stableShuffle(items, seed) {
  return [...items].sort((a, b) => hash(`${seed}:${a.learningKey}`) - hash(`${seed}:${b.learningKey}`));
}

/** 音形练习题：从 PHONICS_LESSONS 的固定题目中按 seed 稳定抽题。 */
export function phonicsQuestions(lessonId, seed = Date.now(), count = 12) {
  const lesson = PHONICS_LESSONS.find(item => item.id === lessonId);
  if (!lesson) return [];
  const mix = (list, salt) => [...list].sort((a, b) => hash(`${salt}:${a}`) - hash(`${salt}:${b}`));
  // 题目顺序和选项顺序都按 seed 稳定打乱，避免正确答案总排在固定位置
  return stableShuffle(lesson.questions.map((question, number) => ({ ...question, learningKey: `${lessonId}:${number}` })), `phonics:${lessonId}:${seed}`)
    .slice(0, count).map(({ learningKey, ...question }) => ({ ...question, choices: mix(question.choices, `${seed}:${lessonId}:${question.word}:${question.answer}`) }));
}

export const isSkip = ch => !/[a-z0-9]/i.test(ch);
export const isSentenceText = text => /[.?!,]/.test(text) || text.split(' ').length > 4;

/** 按空格切词，记下每个词在整句里的起止位置（end 不含）。 */
export function tokenize(text) {
  const tokens = [];
  let start = 0;
  text.split(' ').forEach(word => { tokens.push({ text: word, start, end: start + word.length }); start += word.length + 1; });
  return tokens;
}

export const SEGMENT_MIN_WORDS = 10;   // 10 个词及以上的句子才分段
const SEGMENT_SIZE = 8;
/** 长句分段：每段约 8 个词，优先在逗号等标点后断开，最后一段不少于 3 个词。返回 [{from, to}] 词下标区间。 */
export function splitSegments(tokens) {
  const n = tokens.length;
  if (n < SEGMENT_MIN_WORDS) return [{ from: 0, to: n }];
  const size = Math.ceil(n / Math.ceil(n / SEGMENT_SIZE));
  const segments = [];
  let from = 0;
  for (let i = 0; i < n; i += 1) {
    const count = i - from + 1;
    const left = n - i - 1;
    const punct = k => k < n && /[,;:.!?]["']?$/.test(tokens[k].text);
    // 到了目标长度时，如果后面 1～2 个词内有标点，就再等等，在标点处断开
    const soonPunct = (punct(i + 1) && left - 1 >= 3) || (punct(i + 2) && left - 2 >= 3);
    const cut = (punct(i) && count >= Math.max(3, size - 2)) || (count >= size && !soonPunct) || count >= size + 2;
    if (left >= 3 && cut) { segments.push({ from, to: i + 1 }); from = i + 1; }
  }
  if (from < n) segments.push({ from, to: n });
  return segments;
}

/** 当前正在敲的段：第一个还没敲完的段；全部敲完时停在最后一段。 */
export function currentSegment(segments, tokens, typedLength) {
  const index = segments.findIndex(segment => typedLength < tokens[segment.to - 1].end);
  return index < 0 ? segments.length - 1 : index;
}

/** 单词拼完后的短语：{ sh2024: { 词: [短语, 中文, 真题/课本来源] } }，查法同例句。 */
export function phraseFor(phrases, item) {
  if (!phrases || !item || isSentenceText(item.en) || item.en.includes(' ')) return null;
  const key = item.en.toLowerCase();
  const row = phrases[item.sourceBook]?.[key] || Object.values(phrases).map(map => map?.[key]).find(Boolean);
  return Array.isArray(row) && typeof row[0] === 'string' && row[0].trim()
    ? { kind: 'phrase', en: row[0].trim(), zh: row[1] || '', source: row[2] || '', gloss: null, sense: null } : null;
}

/** 单词拼完后的例句：按词库查，错题本/复习里的词按来源词库查，查不到再找其他词库。句子本身不配例句。 */
export function exampleFor(examples, item) {
  if (!examples || !item || isSentenceText(item.en)) return null;
  const key = item.en.toLowerCase();
  const row = examples[item.sourceBook]?.[key] || Object.values(examples).map(map => map?.[key]).find(Boolean);
  return Array.isArray(row) && typeof row[0] === 'string' && row[0].trim() ? { kind: 'example', en: row[0].trim(), zh: row[1] || '', source: row[2] || '', gloss: Array.isArray(row[3]) ? row[3] : null,
    // row[4] = [词性, 句中意思, 是否在词表释义里]（雅思真题句可能用词表外的意思，照实标出）
    sense: Array.isArray(row[4]) && row[4][1] ? { pos: row[4][0] || '', text: row[4][1], inList: row[4][2] !== false } : null } : null;
}

/** 例句里哪些词是目标词（含 cancelled、duties 这类变形），用来高亮。 */
export function targetTokens(tokens, word) {
  const parts = (word || '').toLowerCase().split(' ').filter(Boolean);
  const clean = text => text.toLowerCase().replace(/[^a-z0-9'-]/g, '');
  const stem = part => (/[ey]$/.test(part) ? part.slice(0, -1) : part);   // duty→duties、cancel→cancelled
  const hit = new Set();
  tokens.forEach((token, index) => {
    const text = clean(token.text);
    if (parts.length === 1) {
      const target = parts[0];
      if (text === target || (target.length > 3 && text.startsWith(stem(target)))) hit.add(index);
    } else if (parts.every((part, offset) => clean(tokens[index + offset]?.text || '') === part)) {
      parts.forEach((_, offset) => hit.add(index + offset));
    }
  });
  return hit;
}
