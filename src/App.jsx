import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTER_SIZE, PHONICS_LESSONS, phraseFor, STORE_KEY, addCounts, backupDue, chapterProgress, clampVolume, KEYS_VERSION, dueCount, dueItems, exampleFor, exportPayload, isCourseBook, isItemKey, isSentenceText, isSkip, localDay, migrateLegacyKeys, nextChapter, parseBackup, parseBook, parseImport, phonicsQuestions, readStore, recentDays, recordDaily, stableShuffle, streakDays, topEntries, unmaster, updateLearning, wrongItem, wrongKeyFor, wrongRecord } from './learning.js';
import { useSpeech } from './useSpeech.js';
import { deleteBook, loadLibrary, saveBook } from './library.js';
import { backupSupported, folderPermission, forgetFolder, loadFolder, pickFolder, readLatest, writeBackup } from './backup.js';
import { CompletionDialog, HomeView, PhonicsHome, PracticeArea, PracticeHeader, PracticeToolbar, RepeatPractice, SoundPractice, StatsDialog } from './components.jsx';

const freshStats = () => ({ started: 0, ended: 0, correct: 0, wrong: 0, chars: 0 });
const freshVisit = () => ({ correct: 0, wrong: 0, ms: 0, letters: {}, pairs: {} });
const ACTIVE_GAP = 5000;

export default function App() {
  const [store, setStore] = useState(() => {
    const value = readStore();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(value)); } catch { /* Migration can remain in memory. */ }
    return value;
  });
  const [data, setData] = useState({ items: [], chapters: [] });
  const [chapter, setChapter] = useState(0);
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(0);
  const [typed, setTyped] = useState('');
  const [sound, setSound] = useState(true);
  const [keySound, setKeySound] = useState(true);
  const [showGloss, setShowGloss] = useState(true);
  const [showPhonetic, setShowPhonetic] = useState(true);
  const [dictation, setDictation] = useState(false);
  const [listen, setListen] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [notice, setNotice] = useState('');
  const [locked, setLocked] = useState(false);
  const [stats, setStats] = useState(freshStats);
  const [done, setDone] = useState(false);
  // 章末弹窗叉掉后先藏起来，底部留一个「查看成绩」入口
  const [doneHidden, setDoneHidden] = useState(false);
  const [wrongThisChapter, setWrongThisChapter] = useState([]);
  const [review, setReview] = useState(null);
  const [reviewKind, setReviewKind] = useState(null);
  const [misses, setMisses] = useState(0);
  const [hint, setHint] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [reloadKey, setReloadKey] = useState(0);
  const [loadError, setLoadError] = useState('');
  // Service Worker 换成新版本后提示手动刷新（孩子可能正练到一半，不自动刷新）
  const [updateReady, setUpdateReady] = useState(false);
  // 写 localStorage 失败（空间满、隐私模式）时提示导出备份，否则学习记录会悄悄丢失
  const [storageFailed, setStorageFailed] = useState(false);
  const [speechFailed, setSpeechFailed] = useState(false);
  // 自动备份到本地文件夹：off 未设置 / ok 正常 / permission 需要重新授权 / shrunk 记录变少已暂停 / error 写入失败
  const [backup, setBackup] = useState({ state: backupSupported() ? 'loading' : 'unsupported', folder: null, at: 0, detail: '' });
  const backupAllowShrink = useRef(false);
  // 连续一遍拼对的词数；≥3 时拼完弹出「连对 N 个」小鼓励
  const [combo, setCombo] = useState(null);
  // 正在打字时淡化顶栏；停下 1.5 秒或移动鼠标后恢复
  const [typing, setTyping] = useState(false);
  // 例句：所有词库的例句表（一次加载），以及当前词拼完后正在拼的例句
  const [examples, setExamples] = useState(null);
  const [example, setExample] = useState(null);
  // 短语表（一次加载）；followUps：当前词拼完后还要拼的短语/例句队列
  const [phrases, setPhrases] = useState(null);
  const followUps = useRef([]);
  // 导入的词库（IndexedDB）；null = 还在读取
  const [library, setLibrary] = useState(null);
  // 按住 ↑ 时浅灰显示整句，松手隐藏
  const [peek, setPeek] = useState(false);
  // 打开先显示「学习进度」首页；点复习或某一章后进入练习页
  const [view, setView] = useState('home');
  const [soundItems, setSoundItems] = useState([]);
  const [soundLesson, setSoundLesson] = useState(null);
  const [soundIndex, setSoundIndex] = useState(0);
  const [soundFeedback, setSoundFeedback] = useState(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const [homeData, setHomeData] = useState(null);
  const typingTimer = useRef(null);
  const streakRef = useRef(0);
  const restoredPosition = useRef(null);
  const audioContext = useRef(null);
  const lastErrorSpeak = useRef(0);
  const visitHadIssue = useRef(false);
  const visitStats = useRef(freshVisit());
  const lastKeyAt = useRef(0);
  // 让切词、切章节或导入数据后，旧的异步完成流程立即失效，避免重复结算。
  const transitionId = useRef(0);
  const finishing = useRef(false);
  const speak = useSpeech(store.accent, sound, store.volume, ok => setSpeechFailed(!ok));

  const updateStore = useCallback(change => setStore(current => {
    const next = typeof change === 'function' ? change(current) : { ...current, ...change };
    try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); setStorageFailed(false); } catch { setStorageFailed(true); /* 内存里继续可用 */ }
    return next;
  }), []);

  const resetSession = useCallback(() => {
    transitionId.current += 1;
    finishing.current = false;
    lastKeyAt.current = 0;
    setRound(0); setTyped(''); setLocked(false); setDone(false); setReview(null); setReviewKind(null); setExample(null); followUps.current = [];
    setWrongThisChapter([]); setStats(freshStats()); setMisses(0); setHint(false); setDictation(false); setListen(false);
    streakRef.current = 0; setCombo(null);
    visitHadIssue.current = false; visitStats.current = freshVisit();
  }, []);

  useEffect(() => {
    let live = true;
    setData({ items: [], chapters: [] });
    setLoadError('');
    resetSession();
    const saved = store.positions?.[store.book];
    const rawSavedChapter = Number.isInteger(saved?.chapter) ? saved.chapter : 0;
    const rawSavedIndex = Number.isInteger(saved?.index) ? saved.index : 0;
    const savedChapter = Math.max(0, rawSavedChapter);
    const savedIndex = Math.max(0, rawSavedIndex);
    restoredPosition.current = saved ? { ...saved, chapter: savedChapter, index: savedIndex } : null;
    setChapter(savedChapter); setIndex(savedIndex);

    (async () => {
      if (store.book === 'review') {
        // 只复习当前词库（上次练的普通词库）的到期词，不把雅思和上海六上混在一起
        const items = dueItems(store.learning, Date.now(), store.lastBook);
        if (live) setData({ items, chapters: [{ name: '今日到期', count: items.length }] });
        return;
      }
      if (store.book === 'wrong') {
        const rows = Object.entries(store.wrong).map(([key, entry], itemIndex) => wrongItem(key, entry, itemIndex));
        if (live) setData({ items: rows, chapters: [{ name: '错题本', count: rows.length }] });
        return;
      }
      if (!library) return;
      const book = library.find(item => item.id === store.book);
      if (!book) throw new Error('这个词库还没导入，请回首页导入');
      const loaded = parseBook(book, book.id);
      const safeChapter = Math.min(savedChapter, Math.max(0, loaded.chapters.length - 1));
      if (safeChapter !== rawSavedChapter || savedIndex !== rawSavedIndex) {
        restoredPosition.current = { chapter: safeChapter, index: 0 };
        setChapter(safeChapter); setIndex(0);
        updateStore(value => ({ ...value, positions: { ...value.positions, [store.book]: { chapter: safeChapter, index: 0, itemId: loaded.items[loaded.chapters.slice(0, safeChapter).reduce((sum, item) => sum + item.count, 0)]?.learningKey } } }));
      }
      setData(loaded);
    })().catch(error => { if (live) setLoadError(error.message || '未知错误'); });
    return () => { live = false; };
  }, [store.book, store.book === 'wrong' ? store.wrong : null, reloadKey, resetSession, library]);

  // 旧数据迁移：错题本、最常拼错词改为按 learningKey 记录。需要全部词库才能对应，失败则下次启动再试。
  useEffect(() => {
    if (store.keysVersion === KEYS_VERSION) return undefined;
    const legacy = Object.values(store.wrong).some(entry => Array.isArray(entry)) || Object.keys(store.missCount).some(key => !isItemKey(key));
    if (!legacy) { updateStore(value => ({ ...value, keysVersion: KEYS_VERSION })); return undefined; }
    // 没导入词库时保留旧 key，导入后再迁移
    if (!library?.length) return undefined;
    const entries = library.map(book => [book.id, parseBook(book, book.id).items]);
    updateStore(value => (value.keysVersion === KEYS_VERSION ? value : migrateLegacyKeys(value, Object.fromEntries(entries))));
    return undefined;
  }, [store.keysVersion, updateStore, library]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    // 首次安装时也会触发 controllerchange；只有原来就有旧版本在控制页面时才算「新版本」
    const hadController = Boolean(navigator.serviceWorker.controller);
    const onChange = () => { if (hadController) setUpdateReady(true); };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onChange);
  }, []);

  // 启动时取回上次授权的文件夹；Chrome 重启后权限可能变回「需要询问」，要用户点一下恢复
  useEffect(() => {
    if (!backupSupported()) return;
    loadFolder().then(async folder => {
      if (!folder) { setBackup(value => ({ ...value, state: 'off' })); return; }
      const permission = await folderPermission(folder);
      setBackup(value => ({ ...value, folder, state: permission === 'granted' ? 'ok' : 'permission' }));
    });
  }, []);

  // 学习记录变化后 3 秒写一次备份（连续打字只写最后一次）
  useEffect(() => {
    if (backup.state !== 'ok' || !backup.folder) return undefined;
    const timer = setTimeout(async () => {
      try {
        const result = await writeBackup(backup.folder, exportPayload(store), { allowShrink: backupAllowShrink.current });
        backupAllowShrink.current = false;
        if (result.ok) setBackup(value => ({ ...value, at: Date.now(), detail: '' }));
        else setBackup(value => ({ ...value, state: 'shrunk', detail: `备份里有 ${result.had} 个词，现在只有 ${result.now} 个` }));
      } catch (error) {
        const permission = await folderPermission(backup.folder);
        setBackup(value => ({ ...value, state: permission === 'granted' ? 'error' : 'permission', detail: error?.message || '' }));
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, [store, backup.state, backup.folder]);

  const setupBackup = async () => {
    try {
      const folder = await pickFolder();
      if (!folder) return;
      backupAllowShrink.current = false;
      setBackup({ state: 'ok', folder, at: 0, detail: '' });
      setNotice(`已开启自动备份到「${folder.name}」文件夹`);
    } catch (error) { setNotice(`设置自动备份失败：${error.message}`); }
  };
  const resumeBackup = async () => {
    if (!backup.folder) return setupBackup();
    const permission = await folderPermission(backup.folder, true);
    if (permission === 'granted') setBackup(value => ({ ...value, state: 'ok', detail: '' }));
  };
  const stopBackup = async () => {
    await forgetFolder();
    setBackup({ state: 'off', folder: null, at: 0, detail: '' });
    setNotice('已停止自动备份（文件夹里的备份文件不会删除）');
  };
  // 记录变少时：以备份为准恢复，或以当前为准继续备份
  const restoreFromBackup = async () => {
    try {
      if (await folderPermission(backup.folder, true) !== 'granted') return;
      const restored = parseBackup(await readLatest(backup.folder));
      const words = Object.keys(restored.learning).length;
      if (!window.confirm(`用备份恢复 ${words} 个词的学习记录？当前浏览器里的进度会被替换。`)) return;
      resetSession(); updateStore(() => restored); setReloadKey(value => value + 1);
      setBackup(value => ({ ...value, state: 'ok', detail: '' }));
      setNotice(`已从备份恢复：${words} 个词的学习记录`);
    } catch (error) { setNotice(`恢复失败：${error.message}`); setShowStats(true); }
  };
  const keepCurrent = () => {
    if (!window.confirm('确定以现在的记录为准？备份文件会被现在较少的记录覆盖（今天之前的每日备份仍保留）。')) return;
    backupAllowShrink.current = true;
    setBackup(value => ({ ...value, state: 'ok', detail: '' }));
  };

  const rawChapterItems = useMemo(() => {
    const offset = data.chapters.slice(0, chapter).reduce((sum, item) => sum + item.count, 0);
    return data.items.slice(offset, offset + (data.chapters[chapter]?.count || 0));
  }, [data, chapter]);

  const chapterItems = useMemo(() => {
    if (review) return review;
    let items = rawChapterItems;
    if (!['review', 'wrong'].includes(store.book)) {
      items = items.filter(item => !store.learning?.[item.learningKey]?.mastered);
    }
    return store.random ? stableShuffle(items, `${store.book}:${chapter}:${store.shuffleSeed || 0}`) : items;
    // Learning changes during a chapter must not reorder or remove the word currently being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawChapterItems, review, store.book, store.random, store.shuffleSeed, chapter]);

  useEffect(() => {
    if (!chapterItems.length) return;
    const saved = restoredPosition.current;
    if (saved) {
      const restoredIndex = saved.itemId ? chapterItems.findIndex(item => item.learningKey === saved.itemId) : -1;
      const fallbackIndex = Math.min(Math.max(saved.index || 0, 0), chapterItems.length - 1);
      const safeIndex = restoredIndex >= 0 ? restoredIndex : fallbackIndex;
      const safeItemId = chapterItems[safeIndex]?.learningKey;
      setIndex(safeIndex);
      if (safeIndex !== saved.index || safeItemId !== saved.itemId) {
        updateStore(value => ({ ...value, positions: { ...value.positions, [store.book]: { chapter, index: safeIndex, itemId: safeItemId } } }));
      }
      restoredPosition.current = null;
    } else if (index >= chapterItems.length) {
      setIndex(0);
      updateStore(value => ({ ...value, positions: { ...value.positions, [store.book]: { chapter, index: 0, itemId: chapterItems[0]?.learningKey } } }));
    }
  }, [chapterItems, index, chapter, store.book, updateStore]);

  useEffect(() => {
    let live = true;
    loadLibrary().then(books => { if (live) setLibrary(books); }).catch(() => { if (live) setLibrary([]); });
    return () => { live = false; };
  }, []);
  // 例句、短语随词库一起导入：{ 词库 id: { 小写单词: 行 } }，没有就只练单词
  useEffect(() => {
    if (!library) return;
    setExamples(Object.fromEntries(library.map(book => [book.id, book.examples || {}])));
    setPhrases(Object.fromEntries(library.map(book => [book.id, book.phrases || {}])));
  }, [library]);

  const current = chapterItems[index];
  // 例句阶段：要敲的是例句，单词本身的学习记录在进入例句前已经结算
  const expected = example ? example.en : (current?.en || '');
  const sentenceLike = Boolean(example) || isSentenceText(expected);
  const mode = store.book === 'review' ? 'due' : (reviewKind || 'normal');

  useEffect(() => { if (current && viewRef.current === 'practice') speak(current.en); }, [data]);
  useEffect(() => { if (!stats.started || done) return undefined; const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, [stats.started, done]);
  useEffect(() => { setMisses(0); setHint(false); }, [index, round, chapter, store.book]);
  useEffect(() => { if (!done) setDoneHidden(false); }, [done]);
  // 普通模式练到章末：记下「这一章已学完」和日期（首页显示用）
  useEffect(() => {
    if (!done || review || !isCourseBook(store.book)) return;
    const key = `${store.book}:${chapter}`;
    updateStore(value => (value.chapterDone?.[key] ? value : { ...value, chapterDone: { ...value.chapterDone, [key]: localDay() } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const savePosition = useCallback((nextChapter, nextIndex, itemId) => {
    if (['review', 'wrong'].includes(store.book) || review) return;
    updateStore(value => ({ ...value, positions: { ...value.positions, [store.book]: { chapter: nextChapter, index: nextIndex, itemId } } }));
  }, [store.book, review, updateStore]);

  const resetRound = useCallback((nextIndex = index, nextRound = 0, announce = true) => {
    transitionId.current += 1;
    finishing.current = false;
    lastKeyAt.current = 0;
    setIndex(nextIndex); setRound(nextRound); setTyped(''); setLocked(false); setExample(null); followUps.current = [];
    if (nextRound === 0) {
      visitHadIssue.current = false; visitStats.current = freshVisit();
      savePosition(chapter, nextIndex, chapterItems[nextIndex]?.learningKey);
    }
    if (announce) {
      const item = chapterItems[nextIndex];
      if (item) speak(item.en);
    }
  }, [index, savePosition, chapter, chapterItems, speak]);

  const beep = useCallback(good => {
    if (!keySound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioContext.current ||= new AudioCtx();
      const oscillator = audioContext.current.createOscillator();
      const gain = audioContext.current.createGain();
      oscillator.type = good ? 'triangle' : 'sawtooth';
      oscillator.frequency.value = good ? 760 : 160;
      gain.gain.setValueAtTime(0.06, audioContext.current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioContext.current.currentTime + 0.08);
      oscillator.connect(gain).connect(audioContext.current.destination);
      oscillator.start(); oscillator.stop(audioContext.current.currentTime + 0.08);
    } catch { /* Audio feedback is optional. */ }
  }, [keySound]);

  const recordResult = useCallback((item, success) => {
    if (!item) return;
    updateStore(value => ({ ...value, learning: updateLearning(value.learning || {}, item, success) }));
  }, [updateStore]);

  const addWrong = useCallback(item => {
    if (!item) return;
    setWrongThisChapter(items => items.some(entry => entry.learningKey === item.learningKey) ? items : [...items, item]);
    updateStore(value => {
      // 已在错题本里（含尚未迁移的旧 key）就不重复写
      if (wrongKeyFor(value.wrong, item)) return value;
      // 旧版错题本条目没有来源信息，learningKey 是英文小写，不再另存一份
      if (!isItemKey(item.learningKey) || item.sourceBook === 'wrong') return value;
      return { ...value, wrong: { ...value.wrong, [item.learningKey]: wrongRecord(item) } };
    });
  }, [updateStore]);

  // 一次访问（×N 的所有轮次）结束时，把按键、时长、易错字母写进当天统计。
  const flushVisit = useCallback((item, words) => {
    const visit = visitStats.current;
    visitStats.current = freshVisit();
    updateStore(value => ({
      ...value,
      daily: recordDaily(value.daily, { words, correct: visit.correct, wrong: visit.wrong, ms: visit.ms }),
      letterErrors: addCounts(value.letterErrors, visit.letters),
      pairErrors: addCounts(value.pairErrors, visit.pairs),
      missCount: visit.wrong && item ? addCounts(value.missCount, { [item.learningKey]: 1 }) : value.missCount,
    }));
  }, [updateStore]);

  // 进入下一个跟练（短语或例句）；没有了返回 false
  const startFollowUp = useCallback(() => {
    const next = followUps.current.shift();
    if (!next) return false;
    transitionId.current += 1;
    finishing.current = false;
    lastKeyAt.current = 0;
    setExample(next); setTyped(''); setLocked(false); setMisses(0); setHint(false);
    speak(next.en);
    return true;
  }, [speak]);

  const finishWord = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    const id = ++transitionId.current;
    const completedItem = current;
    const visitResult = visitHadIssue.current === false ? true : visitHadIssue.current === 'mistake' ? 'mistake' : false;
    const successfulVisit = visitResult === true;
    lastKeyAt.current = 0;
    setLocked(true);
    await Promise.all([speak(expected), new Promise(resolve => setTimeout(resolve, 400))]);
    if (id !== transitionId.current) return;
    const goNext = () => {
      if (index + 1 < chapterItems.length) resetRound(index + 1, 0, true);
      else { finishing.current = false; setLocked(false); setExample(null); setStats(value => ({ ...value, ended: Date.now() })); setDone(true); }
    };
    if (example) {
      // 短语/例句拼完：只记当天按键统计，不影响单词掌握度；短语后面还有例句就接着拼
      await new Promise(resolve => setTimeout(resolve, 1000));
      if (id !== transitionId.current) return;
      flushVisit(completedItem, 0);
      if (!startFollowUp()) goNext();
      return;
    }
    const moreRounds = round + 1 < store.repeat;
    await new Promise(resolve => setTimeout(resolve, moreRounds ? 300 : 1000));
    if (id !== transitionId.current) return;
    if (moreRounds) {
      resetRound(index, round + 1, false);
    } else {
      recordResult(completedItem, visitResult);
      flushVisit(completedItem, 1);
      streakRef.current = successfulVisit ? streakRef.current + 1 : 0;
      setCombo(streakRef.current >= 3 ? { count: streakRef.current, id: Date.now() } : null);
      // 单词按设定遍数拼完，接着拼含这个词的短语、再拼例句（各有开关）
      followUps.current = [store.phrase && phraseFor(phrases, completedItem), store.example && exampleFor(examples, completedItem)].filter(Boolean);
      if (followUps.current.length) {
        await new Promise(resolve => setTimeout(resolve, 300));
        if (id !== transitionId.current) return;
        startFollowUp();
        return;
      }
      goNext();
    }
  }, [current, example, examples, phrases, store.example, store.phrase, recordResult, flushVisit, speak, expected, round, store.repeat, resetRound, index, chapterItems.length, startFollowUp]);

  const skipCurrent = useCallback(() => {
    if (!current || locked || finishing.current) return;
    transitionId.current += 1;
    lastKeyAt.current = 0;
    if (example) {
      // 跳过短语/例句：单词已经结算过；短语后面还有例句就跳到例句，否则下一个词
      flushVisit(current, 0);
      if (startFollowUp()) return;
      if (index + 1 < chapterItems.length) resetRound(index + 1);
      else { setExample(null); setStats(value => ({ ...value, ended: Date.now() })); setDone(true); }
      return;
    }
    visitHadIssue.current = true;
    streakRef.current = 0; setCombo(null);
    addWrong(current); recordResult(current, false); flushVisit(current, 0);
    if (index + 1 < chapterItems.length) resetRound(index + 1);
    else { setStats(value => ({ ...value, ended: Date.now() })); setDone(true); }
  }, [current, example, locked, addWrong, recordResult, flushVisit, index, chapterItems.length, resetRound, startFollowUp]);

  useEffect(() => {
    const onKey = event => {
      if (!current || done || showStats || view !== 'practice' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(event.target?.tagName) || event.target?.isContentEditable) return;
      // Tab 是重听键：必须阻止浏览器把焦点移到下拉框/按钮，否则之后敲字母会被忽略。
      // 焦点已在控件上时上一行已返回，键盘用户仍可用 Tab 在控件间切换。
      if (event.key === 'Tab') { event.preventDefault(); if (!locked && !finishing.current) speak(expected, true); return; }
      if (locked || finishing.current) return;
      if (event.key === 'ArrowUp') { event.preventDefault(); if (sentenceLike) setPeek(true); return; }
      if (event.key === 'Enter') { event.preventDefault(); visitHadIssue.current = true; setHint(true); return; }
      if (event.key === 'Escape') { event.preventDefault(); skipCurrent(); return; }
      // 退格：删掉最后一个敲的字母（连同它后面自动补上的空格/标点），敲错的字母可以删掉重敲
      if (event.key === 'Backspace') {
        event.preventDefault();
        let back = typed;
        while (back.length && isSkip(expected[back.length - 1])) back = back.slice(0, -1);
        setTyped(back.slice(0, -1));
        return;
      }
      if (event.key.length !== 1) return;
      event.preventDefault();
      if (isSkip(event.key)) return;   // 空格和标点自动跳过，敲了也不算
      setTyping(true); clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 1500);
      let prefix = typed;
      while (prefix.length < expected.length && isSkip(expected[prefix.length])) prefix += expected[prefix.length];
      const wanted = expected[prefix.length];
      // 已经敲满但有红字：要先退格改正，不再往后敲
      if (!wanted) { beep(false); return; }
      const keyAt = Date.now();
      if (lastKeyAt.current) visitStats.current.ms += Math.min(keyAt - lastKeyAt.current, ACTIVE_GAP);
      lastKeyAt.current = keyAt;
      const right = event.key.toLowerCase() === wanted.toLowerCase();
      // 敲错也照样往后走：这一格记下敲的字母，界面上标红，可退格改正
      let next = prefix + (right ? wanted : event.key);
      while (next.length < expected.length && isSkip(expected[next.length])) next += expected[next.length];
      setTyped(next);
      setNow(Date.now());
      const allRight = next.length === expected.length && [...next].every((ch, i) => ch.toLowerCase() === expected[i].toLowerCase());
      if (right) {
        beep(true); setMisses(0); visitStats.current.correct += 1;
        if (store.hintMode) visitHadIssue.current = true;
        // 句子里的整词提示要等这个词敲完才消失；单词的字母提示敲对一个就消失
        if (!sentenceLike || next.length >= expected.length || expected[next.length - 1] === ' ') setHint(false);
        setStats(value => ({ ...value, started: value.started || Date.now(), correct: value.correct + 1, chars: value.chars + 1 }));
        if (allRight) finishWord();
      } else {
        beep(false); if (!visitHadIssue.current) visitHadIssue.current = 'mistake';
        if (wanted) {
          const visit = visitStats.current;
          const letter = wanted.toLowerCase();
          const previous = prefix[prefix.length - 1];
          visit.wrong += 1;
          visit.letters[letter] = (visit.letters[letter] || 0) + 1;
          if (previous && /[a-z]/i.test(previous)) {
            const pair = (previous + wanted).toLowerCase();
            visit.pairs[pair] = (visit.pairs[pair] || 0) + 1;
          }
        }
        // 敲错照样往后走，不再「连错 3 次自动提示」（那是卡在同一个字母时用的）；需要提示按回车
        setMisses(value => value + 1);
        if (!isSentenceText(expected) && Date.now() - lastErrorSpeak.current > 1500) {
          lastErrorSpeak.current = Date.now(); speak(expected);
        }
        setStats(value => ({ ...value, started: value.started || Date.now(), wrong: value.wrong + 1 }));
        setNow(Date.now());
        if (!example) addWrong(current);
      }
    };
    const onKeyUp = event => { if (event.key === 'ArrowUp') setPeek(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    const onBlur = () => setPeek(false);
    window.addEventListener('blur', onBlur);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); };
  }, [sentenceLike, current, example, done, showStats, view, expected, typed, locked, speak, skipCurrent, beep, finishWord, addWrong, store.hintMode]);

  useEffect(() => {
    if (!typing) return undefined;
    const wake = () => { clearTimeout(typingTimer.current); setTyping(false); };
    window.addEventListener('mousemove', wake);
    return () => window.removeEventListener('mousemove', wake);
  }, [typing]);
  useEffect(() => () => clearTimeout(typingTimer.current), []);

  const elapsed = stats.started ? Math.floor(((stats.ended || now) - stats.started) / 1000) : 0;
  const accuracy = stats.correct + stats.wrong ? Math.round(stats.correct / (stats.correct + stats.wrong) * 100) : null;
  const wpm = elapsed > 3 ? Math.round(stats.chars / 5 / (elapsed / 60)) : 0;
  const todayDue = dueCount(store.learning, now, store.lastBook);
  // 普通词库 = 导入的词库；名字后括号里是条数（首页、下拉、统计都按这个格式取短名）
  const courseBooks = useMemo(() => (library || []).map(book => ({ id: book.id, name: `${book.name}（${book.chapters.reduce((sum, chapter) => sum + chapter.rows.length, 0)}）` })), [library]);
  const shortName = id => courseBooks.find(book => book.id === id)?.name.replace(/（.*）$/, '') || id;
  // 词库下拉里的「今日复习」写明是哪个词库的；当前词库已删除时也留在下拉里，避免选中项对不上
  const books = [{ id: 'review', name: `今日复习 · ${shortName(store.lastBook)}` }, ...courseBooks,
    ...(isCourseBook(store.book) && !courseBooks.some(book => book.id === store.book) ? [{ id: store.book, name: '（未导入的词库）' }] : []), { id: 'wrong', name: '错题本' }];

  const selectBook = id => {
    if (locked || finishing.current) return;
    transitionId.current += 1;
    updateStore(value => ({ ...value, book: id, lastBook: isCourseBook(id) ? id : value.lastBook }));
  };

  // 首页进度用的词库（上次练的普通词库）；在首页时加载，SW 有缓存
  const homeBook = courseBooks.find(book => book.id === store.lastBook) || courseBooks[0] || null;
  useEffect(() => {
    if (view !== 'home') return;
    const book = library?.find(item => item.id === homeBook?.id);
    setHomeData(book ? { book: book.id, ...parseBook(book, book.id) } : null);
  }, [view, homeBook?.id, library, reloadKey]);
  const homeProgress = useMemo(() => (homeData?.items ? chapterProgress(homeData.items, homeData.chapters, store.learning, now, store.chapterDone, homeData.book) : []),
    [homeData, store.learning, store.chapterDone, now]);
  // 章节「已学完」标记：练到章末自动记；首页也可以手动补登或取消
  const setChapterDone = (bookId, chapterIndex, on) => updateStore(value => {
    const chapterDone = { ...value.chapterDone };
    if (on) chapterDone[`${bookId}:${chapterIndex}`] = localDay();
    else delete chapterDone[`${bookId}:${chapterIndex}`];
    return { ...value, chapterDone };
  });
  const goHome = () => {
    resetSession();
    setShowStats(false);
    setNow(Date.now());
    setView('home');
  };
  const startSoundPractice = () => setView('phonics');
  const startPhonicsLesson = id => {
    const lesson = PHONICS_LESSONS.find(item => item.id === id);
    const questions = phonicsQuestions(id);
    if (!lesson || !questions.length) return;
    setSoundLesson(lesson); setSoundItems(questions); setSoundIndex(0); setSoundFeedback(null); setView('sound');
    speak(questions[0].word, true);
  };
  const answerSound = choice => setSoundFeedback({ choice, correct: choice === soundItems[soundIndex]?.answer });
  const nextSound = () => {
    if (soundIndex + 1 >= soundItems.length) { setView('phonics'); return; }
    const next = soundItems[soundIndex + 1];
    setSoundIndex(value => value + 1); setSoundFeedback(null); speak(next.word, true);
  };
  // 从首页进入练习：强制重载，保证今日复习列表和章节位置是最新的
  const startDueFromHome = () => {
    updateStore(value => ({ ...value, book: 'review', lastBook: homeBook?.id || value.lastBook }));
    setReloadKey(value => value + 1);
    setView('practice');
  };
  const openChapterFromHome = chapterIndex => {
    const offset = (homeData?.chapters || []).slice(0, chapterIndex).reduce((sum, item) => sum + item.count, 0);
    updateStore(value => {
      const saved = value.positions?.[homeBook.id];
      // 继续同一章时保留上次练到的词；换章从第一个词开始
      const position = saved?.chapter === chapterIndex ? saved : { chapter: chapterIndex, index: 0, itemId: homeData?.items?.[offset]?.learningKey };
      return { ...value, book: homeBook.id, lastBook: homeBook.id, positions: { ...value.positions, [homeBook.id]: position } };
    });
    setReloadKey(value => value + 1);
    setView('practice');
  };
  const selectChapter = value => {
    if (locked || finishing.current) return;
    const offset = data.chapters.slice(0, value).reduce((sum, item) => sum + item.count, 0);
    const item = data.items[offset];
    resetSession(); setChapter(value); setIndex(0);
    savePosition(value, 0, item?.learningKey);
    if (item) speak(item.en);
  };

  const toggleRandom = () => {
    restoredPosition.current = { index, itemId: current?.learningKey };
    updateStore(value => ({ ...value, random: !value.random, shuffleSeed: (Number(value.shuffleSeed) || 0) + 1 }));
  };

  // 「提示」按钮是开关：开着时每个字母都直接亮出来（适合刚开始学），再点一下关掉
  // 关着时，回车或连错 3 次仍会临时提示当前这一个字母
  const toggleHintMode = () => {
    if (store.hintMode) setHint(false);
    else if (current) visitHadIssue.current = true;
    updateStore(value => ({ ...value, hintMode: !value.hintMode }));
  };

  const beginPractice = (items, kind) => {
    if (!items.length || locked || finishing.current) return;
    transitionId.current += 1;
    finishing.current = false;
    lastKeyAt.current = 0;
    setReview(items); setReviewKind(kind); setIndex(0); setRound(0); setTyped(''); setLocked(false);
    setDone(false); setExample(null); setWrongThisChapter([]); setStats(freshStats()); setDictation(kind === 'dictation'); setListen(kind === 'listen');
    visitHadIssue.current = false; visitStats.current = freshVisit(); speak(items[0].en);
  };
  const startWrongReview = () => {
    const pool = reviewKind === 'wrong' ? review : chapterItems;
    const keys = new Set(wrongThisChapter.map(item => item.learningKey));
    beginPractice((pool || []).filter(item => keys.has(item.learningKey)), 'wrong');
  };
  const startDictation = () => beginPractice(rawChapterItems, 'dictation');
  const toggleDictation = () => {
    if (!current && rawChapterItems.length) startDictation();
    else setDictation(value => !value);
  };
  const startListen = () => beginPractice(rawChapterItems, 'listen');
  const toggleListen = () => {
    if (!current && rawChapterItems.length) { startListen(); return; }
    setListen(value => { if (!value && current) speak(expected, true); return !value; });
  };
  const exitReview = () => { resetSession(); setIndex(0); savePosition(chapter, 0, rawChapterItems[0]?.learningKey); };
  const restartChapter = () => { setDone(false); setStats(freshStats()); setWrongThisChapter([]); resetRound(0); };
  const toggleFavourite = () => current && updateStore(value => {
    const wrong = { ...value.wrong }; const key = wrongKeyFor(wrong, current);
    if (key) delete wrong[key];
    else if (isItemKey(current.learningKey) && current.sourceBook !== 'wrong') wrong[current.learningKey] = wrongRecord(current);
    else return value;
    return { ...value, wrong };
  });

  // 章节下拉：普通词库显示「未掌握 x / 共 y」，随掌握状态实时变化
  const chapterOptions = useMemo(() => {
    if (['review', 'wrong'].includes(store.book)) return data.chapters.map(item => ({ ...item, label: `${item.name}（${item.count}）` }));
    let offset = 0;
    return data.chapters.map(item => {
      const rows = data.items.slice(offset, offset + item.count);
      offset += item.count;
      const left = rows.filter(row => !store.learning?.[row.learningKey]?.mastered).length;
      return { ...item, label: `${item.name}（未掌握 ${left} / 共 ${item.count}）` };
    });
  }, [data, store.book, store.learning]);

  const today = store.daily?.[localDay(now)] || {};
  const streak = streakDays(store.daily, store.goal, now);
  const learningRecords = Object.entries(store.learning || {});
  // 易错组合练习从所有单词词库里挑词（打开统计时加载一次，SW 已缓存）
  const [allItems, setAllItems] = useState(null);
  useEffect(() => {
    if (!showStats || allItems) return;
    setAllItems((library || []).flatMap(book => parseBook(book, book.id).items));
  }, [showStats, allItems, library]);
  // 最常拼错词的 key 是 learningKey，显示时换回英文
  const missLabel = key => {
    if (!isItemKey(key)) return key;
    const row = store.learning?.[key]?.item || store.wrong?.[key]?.item || store.wrong?.[key];
    return Array.isArray(row) ? row[0] : (data.items.find(item => item.learningKey === key)?.en || key);
  };
  const statsView = useMemo(() => {
    if (!showStats) return null;
    const pairTop = topEntries(store.pairErrors, 8);
    const letterTop = topEntries(store.letterErrors, 8);
    const targets = (pairTop.length ? pairTop : letterTop).slice(0, 3).map(([key]) => key);
    const pool = allItems?.length ? allItems : data.items;
    const letterPool = targets.length ? pool.filter(item => !isSentenceText(item.en) && !store.learning?.[item.learningKey]?.mastered
      && targets.some(target => item.en.toLowerCase().includes(target))) : [];
    // 按词库分开：每条学习记录带上词库 id，面板里按所选词库过滤
    const records = learningRecords.map(([key, record]) => ({ key, book: record.book, level: record.mastered ? 6 : Math.min(record.level || 0, 5) }));
    const masteredList = learningRecords.filter(([, record]) => record.mastered && record.item)
      .map(([key, record]) => ({ key, bookId: record.book, en: record.item[0], zh: record.item[1], book: courseBooks.find(book => book.id === record.book)?.name || record.book, dueDay: record.dueDay }))
      .sort((a, b) => a.en.localeCompare(b.en));
    return { days: recentDays(store.daily, 14, now), pairTop, letterTop, targets, letterPool, records, masteredList, missAll: topEntries(store.missCount, Infinity).map(([key, count]) => [missLabel(key), count, key]) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showStats, store.daily, store.pairErrors, store.letterErrors, store.learning, store.missCount, store.wrong, data.items, allItems]);

  const startLetterPractice = () => {
    const items = stableShuffle(statsView?.letterPool || [], `letters:${Date.now()}`).slice(0, CHAPTER_SIZE);
    if (!items.length) return;
    setShowStats(false); beginPractice(items, 'letters');
  };
  const exportData = () => {
    const blob = new Blob([JSON.stringify(exportPayload(store), null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `敲英语-学习记录-${localDay()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    updateStore(value => ({ ...value, lastExport: Date.now() }));
    setNotice('已导出学习记录，请把文件保存好');
  };
  const importData = async file => {
    if (!file) return;
    try {
      const restored = parseBackup(await file.text());
      const words = Object.keys(restored.learning).length;
      if (!window.confirm(`备份里有 ${words} 个词的学习记录。导入会覆盖当前浏览器里的全部进度，确定吗？`)) return;
      resetSession();
      backupAllowShrink.current = true;   // 主动导入，允许备份随之变少
      updateStore(() => restored);
      setReloadKey(value => value + 1);
      setShowStats(false);
      setNotice(`导入成功：${words} 个词的学习记录`);
    } catch (error) {
      setNotice(`导入失败：${error.message}`);
    }
  };

  // 导入词库：同 id（或同名）再导入就是替换，学习记录按 词库id:序号 对应，不受影响
  const importBook = async file => {
    if (!file) return;
    try {
      const book = parseImport(await file.text(), file.name);
      const old = library?.find(item => item.id === book.id);
      if (old && !window.confirm(`已经有「${old.name}」，用这个文件替换吗？学习记录会保留。`)) return;
      await saveBook(book);
      setLibrary(await loadLibrary());
      setAllItems(null);
      updateStore(value => ({ ...value, lastBook: book.id }));
      const count = book.chapters.reduce((sum, chapter) => sum + chapter.rows.length, 0);
      window.alert(`已导入「${book.name}」：${book.chapters.length} 章、${count} 条${Object.keys(book.examples).length ? `，例句 ${Object.keys(book.examples).length} 条` : ''}${Object.keys(book.phrases).length ? `，短语 ${Object.keys(book.phrases).length} 条` : ''}`);
    } catch (error) {
      window.alert(`导入失败：${error.message || '无法保存词库'}`);
    }
  };
  const removeBook = async id => {
    const book = library?.find(item => item.id === id);
    if (!book || !window.confirm(`删除词库「${book.name}」？学习记录会保留，以后重新导入同一个文件就能接着学。`)) return;
    await deleteBook(id).catch(() => {});
    setLibrary(await loadLibrary().catch(() => []));
    setAllItems(null);
  };

  const emptyText = store.book === 'wrong' ? '错题本是空的'
    : store.book === 'review' ? '今天没有到期词汇，去学一点新词吧'
      : rawChapterItems.length && !chapterItems.length ? '本章词汇都已掌握，可以选择默写或下一章' : !library ? '词库加载中…' : '';
  const emptyView = loadError
    ? <div className="load-error" role="alert"><p>词库加载失败：{loadError}</p><button className="primary" onClick={() => setReloadKey(value => value + 1)}>重新加载</button></div>
    : emptyText;

  const toggleTheme = () => updateStore(value => ({ ...value, theme: value.theme === 'light' ? 'dark' : 'light' }));
  // 首页：当前词库今天到期的词（前几个用来预览）、最近一次练习时间
  const dueWords = useMemo(() => (homeBook ? dueItems(store.learning, now, homeBook.id).slice(0, 6).map(item => item.en) : []), [store.learning, now, homeBook?.id]);
  const homeDue = homeBook ? dueCount(store.learning, now, homeBook.id) : 0;
  const bookDue = Object.fromEntries(courseBooks.map(book => [book.id, dueCount(store.learning, now, book.id)]));
  const lastSeenAt = Object.values(store.learning || {}).reduce((latest, record) => (Number.isFinite(record?.lastSeen) ? Math.max(latest, record.lastSeen) : latest), 0);
  const alerts = <>
    <div className="alerts" role="status">
      {updateReady && <button className="alert-pill" onClick={() => window.location.reload()}>发现新版本，点击刷新</button>}
      {storageFailed && <div className="alert-pill warn">⚠️ 学习记录没能保存到浏览器（存储空间满或隐私模式），请到「统计」里导出备份</div>}
      {backup.state === 'permission' && <div className="alert-pill info">💾 自动备份已暂停，需要重新允许访问备份文件夹
        <button onClick={resumeBackup}>恢复自动备份</button></div>}
      {backup.state === 'shrunk' && <div className="alert-pill warn">⚠️ 学习记录比备份少（{backup.detail}），已暂停自动备份
        <button onClick={restoreFromBackup}>从备份恢复</button><button onClick={keepCurrent}>以现在为准</button></div>}
      {backup.state === 'error' && <div className="alert-pill warn">⚠️ 自动备份写入失败：{backup.detail}
        <button onClick={resumeBackup}>重试</button></div>}
      {!storageFailed && !['ok', 'permission', 'shrunk', 'error', 'loading'].includes(backup.state) && backupDue(store, now) && <div className="alert-pill info">
        💾 {store.lastExport ? `已经 ${Math.floor((now - store.lastExport) / 86400000)} 天没备份了` : '还没备份过学习记录'}
        {backup.state === 'off' && <button onClick={setupBackup}>设置自动备份</button>}
        <button onClick={exportData}>立即导出</button>
        <button onClick={() => updateStore(value => ({ ...value, backupSnoozeDay: localDay() }))}>今天不再提醒</button>
      </div>}
      {speechFailed && sound && <div className="alert-pill warn">🔇 在线发音加载失败，请检查网络（已改用系统朗读）</div>}
    </div>
  </>;
  const statsDialog = <>
    {showStats && statsView && <StatsDialog books={courseBooks} view={statsView} today={today} goal={store.goal} streak={streak} notice={notice}
      onGoal={goal => updateStore(value => ({ ...value, goal }))}
      onUnmaster={key => updateStore(value => ({ ...value, learning: unmaster(value.learning, key) }))}
      backup={backup} onSetupBackup={setupBackup} onResumeBackup={resumeBackup} onStopBackup={stopBackup}
      onLetterPractice={startLetterPractice} onExport={exportData} onImport={importData} onClose={() => setShowStats(false)} />}
  </>;

  if (view === 'phonics') return <div className={`app theme-${store.theme}`}><PhonicsHome lessons={PHONICS_LESSONS} onStart={startPhonicsLesson} onHome={goHome} /></div>;
  if (view === 'sound' && soundLesson?.id === 'repeat') return <div className={`app theme-${store.theme}`}><RepeatPractice lesson={soundLesson} questions={soundItems} index={soundIndex}
    onNext={nextSound} onSpeak={() => speak(soundItems[soundIndex]?.word, true)} onLessons={() => setView('phonics')} /></div>;
  if (view === 'sound') return <div className={`app theme-${store.theme}`}><SoundPractice lesson={soundLesson} questions={soundItems} index={soundIndex} feedback={soundFeedback}
    onAnswer={answerSound} onNext={nextSound} onSpeak={() => speak(soundItems[soundIndex]?.word, true)} onLessons={() => setView('phonics')} onHome={goHome} /></div>;

  if (view === 'home') return <div className={`app home-mode theme-${store.theme}`}>
    <HomeView store={store} books={courseBooks} bookDue={bookDue} homeBook={homeBook} homeData={homeData} progress={homeProgress}
      recommended={nextChapter(homeProgress)} due={homeDue} dueWords={dueWords} lastSeen={lastSeenAt} now={now}
      todayWords={today.words || 0} goal={store.goal} streak={streak}
      onHomeBook={id => updateStore(value => ({ ...value, lastBook: id }))}
      onStartDue={startDueFromHome} onOpenChapter={openChapterFromHome} onMarkDone={(index, on) => setChapterDone(homeBook.id, index, on)} onImportBook={importBook} onDeleteBook={removeBook} libraryLoading={!library} onSoundPractice={startSoundPractice}
      onStats={() => { setNotice(''); setShowStats(true); }} onTheme={toggleTheme} />
    {alerts}
    {statsDialog}
  </div>;

  return <div className={`app theme-${store.theme} ${dictation ? 'dictation' : ''} ${listen ? 'listen' : ''} ${typing ? 'typing' : ''}`}>
    <PracticeHeader books={books} book={store.book} chapters={chapterOptions} chapter={chapter} store={store}
      stats={{ time: `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`, wpm, accuracy, wrong: stats.wrong }}
      due={todayDue} todayWords={today.words || 0} goal={store.goal} streak={streak}
      onStats={() => { setNotice(''); setShowStats(true); }} onBook={selectBook} onChapter={selectChapter}
      onTheme={toggleTheme} onHome={() => { if (!locked && !finishing.current) goHome(); }} />
    <PracticeArea items={chapterItems} index={index} combo={combo} current={current} example={example} peek={peek} expected={expected} typed={typed} hint={hint || store.hintMode} hintTip={hint} dictation={dictation} listen={listen} accent={store.accent}
      record={current ? store.learning?.[current.learningKey] : null}
      showGloss={showGloss} showPhonetic={showPhonetic} segment={store.segment} repeat={store.repeat} round={round} mode={mode}
      onSpeak={() => speak(expected, true)} emptyText={emptyView} />
    <PracticeToolbar sound={sound} keySound={keySound} showGloss={showGloss} showPhonetic={showPhonetic} dictation={dictation} listen={listen} onListen={toggleListen}
      store={store} hint={store.hintMode} favourite={Boolean(wrongKeyFor(store.wrong, current))} index={index} total={chapterItems.length}
      onPrevious={() => { if (!locked && !finishing.current) resetRound(Math.max(0, index - 1)); }} onSound={() => setSound(value => !value)}
      onAccent={() => updateStore(value => ({ ...value, accent: value.accent === 'us' ? 'uk' : 'us' }))}
      onKeySound={() => setKeySound(value => !value)} onGloss={() => setShowGloss(value => !value)}
      onPhonetic={() => setShowPhonetic(value => !value)} onDictation={toggleDictation}
      onRandom={toggleRandom}
      onRepeat={repeat => updateStore(value => ({ ...value, repeat }))}
      onVolume={volume => updateStore(value => ({ ...value, volume: clampVolume(volume, value.volume) }))}
      onSegment={() => updateStore(value => ({ ...value, segment: !value.segment }))} onHint={toggleHintMode}
      onExample={() => updateStore(value => ({ ...value, example: !value.example }))}
      onPhrase={() => updateStore(value => ({ ...value, phrase: !value.phrase }))}
      onFavourite={toggleFavourite} onNext={skipCurrent} />
    {alerts}
    {done && doneHidden && <button className="done-pill" onClick={() => setDoneHidden(false)}>🎉 本章已完成 · 查看成绩</button>}
    {done && !doneHidden && <CompletionDialog onClose={() => setDoneHidden(true)} mode={mode} wpm={wpm} accuracy={accuracy} wrongCount={stats.wrong} wrongWords={wrongThisChapter.map(item => item.en)}
      canNext={chapter + 1 < data.chapters.length} onReviewWrong={startWrongReview} onDictation={startDictation} onListen={startListen}
      onReturn={exitReview} onRestart={restartChapter} onNext={() => selectChapter(chapter + 1)} />}
    {statsDialog}
  </div>;
}
