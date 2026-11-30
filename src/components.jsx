import React, { useEffect, useRef, useState } from 'react';
import { GOALS, REVIEW_INTERVALS, currentSegment, isSentenceText, isSkip, localDay, splitSegments, targetTokens, tokenize } from './learning.js';

// 「昨天 19:42」这类相对时间；按本地日历日算
function whenLabel(time, now) {
  if (!time) return '';
  const day = localDay(time);
  const clock = new Date(time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (day === localDay(now)) return `今天 ${clock}`;
  const yesterday = new Date(now); yesterday.setHours(12, 0, 0, 0); yesterday.setDate(yesterday.getDate() - 1);
  if (day === localDay(yesterday)) return `昨天 ${clock}`;
  return `${day.slice(5).replace('-', '月')}日`;
}

const STATUS = {
  mastered: { text: '★ 已掌握', className: 'complete' },
  done: { text: '✓ 已学习', className: 'complete' },
  active: { text: '正在学习', className: 'active' },
  new: { text: '未开始', className: 'new' },
};

/** 首页：今天先做什么（到期复习 / 继续哪一章）+ 各章学习状态；点进去就是练习页。 */
export function HomeView({ store, books, bookDue, homeBook, homeData, progress, recommended, due, dueWords, lastSeen, now, todayWords, goal, streak, onHomeBook, onStartDue, onOpenChapter, onMarkDone, onImportBook, onDeleteBook, libraryLoading, onSoundPractice, onStats, onTheme }) {
  const next = progress[recommended];
  const bookName = homeBook?.name.replace(/（.*）$/, '') || '';
  const bookFile = useRef(null);
  const learnedChapters = progress.filter(item => item.status !== 'new').length;
  return <>
    <header>
      <span className="brand">⌨️ 敲英语</span>
      <span className="spacer" />
      <button className={`chip goal ${todayWords >= goal ? 'met' : ''}`} onClick={onStats} title="今日完成 / 每日目标，点击查看统计">
        🎯 今日 {todayWords}/{goal}{streak > 0 && ` · 🔥${streak} 天`}
        <i style={{ width: `${Math.min(100, todayWords / goal * 100)}%` }} />
      </button>
      <button className="head-btn" onClick={onStats} title="学习统计、掌握情况、备份">📊 统计</button>
      <button className="head-btn" onClick={onTheme} aria-label="切换深色 / 浅色模式">{store.theme === 'light' ? '🌙' : '☀️'}</button>
    </header>
    <div className="home">
      <section className="home-intro">
        <div><h1>你的学习进度</h1><p>已经学过的内容和今天该复习的词，都在这里。</p></div>
        <p>{lastSeen ? <>上次学习：<b>{whenLabel(lastSeen, now)}</b></> : '还没有学习记录'}</p>
      </section>

      <section className="sound-start home-card">
        <div><span className="eyebrow"><i />音形拼写</span><h2>从听清声音，到选对字母组合</h2><p>按层练习：先拆音，再拼写；同音不同拼写放在最后练。</p></div>
        <button className="primary" onClick={onSoundPractice}>🔊 开始音形拼写</button>
      </section>

      {/* 词库选择：导入的词库都在这里；下面的复习和章节进度都跟着切换 */}
      <div className="book-picker" role="group" aria-label="选择词库">
        {books.map(book => {
          const due = bookDue[book.id] || 0;
          return <button key={book.id} className={book.id === homeBook?.id ? 'on' : ''} aria-pressed={book.id === homeBook?.id} onClick={() => onHomeBook(book.id)}>
            <b>{book.name.replace(/（.*）$/, '')}</b>
            <small>{book.name.match(/（(.*)）$/)?.[1]} 个{due ? ` · 待复习 ${due}` : ''}</small>
          </button>;
        })}
        <button className="add-book" onClick={() => bookFile.current?.click()} title="支持本应用的 JSON 词库，或 CSV / TSV 表格（英文,中文,美音标,英音标,章节）">
          <b>＋ 导入词库</b><small>JSON / CSV 表格</small>
        </button>
        <input ref={bookFile} type="file" accept=".json,.csv,.tsv,.txt,application/json,text/csv" hidden
          onChange={event => { onImportBook(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      {libraryLoading ? <p className="muted">词库加载中…</p> : !homeBook ? <section className="home-card home-empty">
        <h2>还没有词库</h2>
        <p>点上面的「＋ 导入词库」选择词库文件。可以是本应用的 JSON 词库，也可以是 Excel 另存的 CSV：每行 <b>英文,中文,美音标,英音标,章节</b>，后三列可以空着，没写章节就每 20 个一章。</p>
        <p>词库只保存在这个浏览器里，换电脑要重新导入；学习记录用「统计」里的导出 / 导入搬。</p>
      </section> : <>

        <section className="home-overview">
          <div className="home-card home-today">
            <div className="eyebrow"><i />今天先做什么</div>
            {due > 0 ? <>
              <h2>⏰ 有 <b>{due} 个词</b> 到期复习</h2>
              <p>都来自「{bookName}」，只复习这个词库。{next && <>复习完再继续学 <b>{next.name}</b>。</>}</p>
              <div className="home-actions">
                <button className="primary" onClick={onStartDue}>开始今日复习（{due}）</button>
                {next && <button className="link" onClick={() => onOpenChapter(recommended)}>先学新词：{next.name} →</button>}
              </div>
            </> : <>
              <h2>✅ 今天没有到期的复习</h2>
              <p>{next ? <>接着学 <b>{next.name}</b>{next.learned ? `（已学 ${next.learned} / ${next.count}）` : ''}。</> : '选一章开始学习吧。'}</p>
              <div className="home-actions">
                {next && <button className="primary" onClick={() => onOpenChapter(recommended)}>{next.learned ? '继续学习' : '开始学习'}：{next.name}</button>}
              </div>
            </>}
          </div>
          <aside className="home-card home-due">
            <h3>今天要复习 · {bookName}</h3>
            {dueWords.length ? <div className="due-words">
              {dueWords.map((word, index) => <span key={`${word}-${index}`}>{word}</span>)}
              {due > dueWords.length && <span className="more">…还有 {due - dueWords.length} 个</span>}
            </div> : <p className="none">没有到期的词 🎉</p>}
            <p>拼对后按 {REVIEW_INTERVALS.join(' / ')} 天间隔自动安排复习；拼错次日重复。</p>
          </aside>
        </section>

        <section className="home-card home-progress">
          <div className="progress-head">
            <div>
              <h2>{bookName} · 章节进度</h2>
              <p>练到一章结束即记为「已学习」（也可点卡片右下角手动标记）；连续 3 个不同日子拼对才算「已掌握」。{progress.length > 0 && ` 已开始 ${learnedChapters} / ${progress.length} 章。`}</p>
            </div>
            <button className="mark" onClick={() => onDeleteBook(homeBook.id)} title="从这个浏览器删除词库，学习记录保留">删除词库</button>
          </div>
          {!homeData ? <p className="muted">词库加载中…</p>
              : <div className="units">{progress.map(item => {
                const status = STATUS[item.status];
                const isNext = item.index === recommended && item.status !== 'done' && item.status !== 'mastered';
                // 卡片是 div（里面还有「标记已学完」按钮，不能嵌套 button），用 role=button + 回车/空格保持可用键盘进入
                const open = () => onOpenChapter(item.index);
                const learnedAll = item.learned === item.count;
                return <div key={item.index} role="button" tabIndex={0} className={`unit ${item.status} ${isNext ? 'next' : ''}`} onClick={open}
                  onKeyDown={event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); open(); } }}
                  title={`进入 ${item.name} 练习`}>
                  <span className="unit-top"><b>{item.name}</b><span className={`state ${status.className}`}>{status.text}</span></span>
                  <span className="unit-line">{item.learned
                    ? `已学 ${item.learned} / ${item.count} · 已掌握 ${item.mastered}${item.due ? ` · 待复习 ${item.due}` : ''}`
                    : `共 ${item.count} 个，还没开始`}</span>
                  <span className="unit-bar" aria-hidden="true"><i className="learned" style={{ width: `${item.count ? item.learned / item.count * 100 : 0}%` }} /><i className="mastered" style={{ width: `${item.count ? item.mastered / item.count * 100 : 0}%` }} /></span>
                  <span className="unit-foot">
                    <small>{isNext ? '👉 建议从这里继续' : item.doneDay ? `${whenLabel(new Date(`${item.doneDay}T12:00:00`).getTime(), now).replace(/ \d\d:\d\d$/, '')}学完` : item.lastSeen ? `上次学习：${whenLabel(item.lastSeen, now)}` : '—'}</small>
                    {item.status !== 'mastered' && !learnedAll && (item.learned > 0 || item.doneDay) && <button className="mark" onClick={event => { event.stopPropagation(); onMarkDone(item.index, !item.doneDay); }}
                      title={item.doneDay ? '取消「已学习」标记' : '这章其实已经学完了，标记为已学习'}>{item.doneDay ? '取消标记' : '✓ 标记已学完'}</button>}
                  </span>
                </div>;
              })}</div>}
          <div className="legend"><span><i className="dot mastered" />已掌握</span><span><i className="dot learned" />已学习</span><span><i className="dot current" />建议下一章</span><span><i className="dot todo" />未开始</span></div>
        </section>
      </>}
    </div>
  </>;
}

/** 音形映射：听完整单词，在同音的几个字母组合中选出这个词实际采用的写法。 */
export function PhonicsHome({ lessons, onStart, onHome }) {
  return <div className="sound-practice"><header><button className="head-btn" onClick={onHome}>🏠 进度</button><span className="brand">🔊 音形拼写</span></header>
    <main><div className="phonics-home"><h1>听音，拆音，再拼写</h1><p>英语拼写从听清每一个声音开始。建议按顺序练，后面的内容会用到前面学过的本领。</p>
      <div className="phonics-lessons">{lessons.map(lesson => <button key={lesson.id} onClick={() => onStart(lesson.id)}><b>{lesson.title}</b><span>{lesson.subtitle}</span><small>{lesson.questions.length} 题 · {lesson.id === 'alternatives' ? '进阶' : '基础'}</small></button>)}</div>
    </div></main></div>;
}

/** 音形映射：先播放单词，再按当前层级选择声音数量、字母或字母组合。 */
export function SoundPractice({ lesson, questions, index, feedback, onAnswer, onNext, onSpeak, onLessons, onHome }) {
  const question = questions[index];
  if (!question) return <main><div className="stage"><div className="empty">这一层暂时没有题目。</div><button className="primary" onClick={onLessons}>返回音形拼写</button></div></main>;
  return <div className="sound-practice">
    <header><button className="head-btn" onClick={onLessons}>‹ 音形拼写</button><span className="brand">{lesson.title}</span><span className="spacer" /><span className="sound-count">{index + 1} / {questions.length}</span></header>
    <main><div className="stage sound-stage">
      <p className="sound-kicker">{lesson.intro}</p>
      <button className="sound-play" onClick={onSpeak} aria-label="播放单词发音">🔊</button>
      <p className="sound-label">听一听：这个词怎么拼？</p>
      {/* 「听音拆分」问的就是声音个数，答完再显示格子，否则数格子就知道答案 */}
      {(lesson.id !== 'sounds' || feedback) && <div className="sound-boxes" aria-label="单词声音">{question.phonemes.map((sound, soundIndex) => <span key={`${sound}-${soundIndex}`}>{sound}</span>)}</div>}
      <p className="sound-prompt">{lesson.id === 'sounds' ? '这个词有几个声音？' : '请选择正确答案'}</p>
      <div className="sound-options">{question.choices.map(spelling => <button key={spelling} disabled={Boolean(feedback)}
        className={feedback ? (spelling === question.answer ? 'right' : feedback.choice === spelling ? 'wrong' : '') : ''}
        onClick={() => onAnswer(spelling)}>{spelling}</button>)}</div>
      {feedback && <div className={`sound-result ${feedback.correct ? 'right' : 'wrong'}`}>
        {feedback.correct ? '答对了' : '这次不对'}：<b>{question.word}</b><span>{question.phonemes.join(' ')}</span><small>{question.zh}{question.hint && ` · ${question.hint}`}</small>
        <button className="primary" onClick={onNext}>{index + 1 === questions.length ? '完成本层' : '下一题'}</button>
      </div>}
    </div></main>
  </div>;
}

/** 浏览器本地跟读：录音只留在内存里，切题或离开页面立即释放。 */
export function RepeatPractice({ lesson, questions, index, onSpeak, onNext, onLessons }) {
  const question = questions[index];
  const [state, setState] = useState('idle');
  const recorder = useRef(null);
  const stream = useRef(null);
  const audio = useRef(null);
  const [recording, setRecording] = useState(null);
  const latest = useRef(null);
  latest.current = recording;
  // 只在卸载时停止录音并释放麦克风；换题时只释放上一条录音
  useEffect(() => () => {
    if (recorder.current?.state === 'recording') { recorder.current.onstop = null; recorder.current.stop(); }
    stream.current?.getTracks().forEach(track => track.stop());
    if (latest.current) URL.revokeObjectURL(latest.current);
  }, []);
  useEffect(() => {
    if (recorder.current?.state === 'recording') { recorder.current.onstop = null; recorder.current.stop(); stream.current?.getTracks().forEach(track => track.stop()); }
    setState('idle'); setRecording(old => { if (old) URL.revokeObjectURL(old); return null; });
  }, [index]);
  if (!question) return null;
  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setState('unsupported'); return; }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const parts = [];
      recorder.current = new MediaRecorder(stream.current);
      recorder.current.ondataavailable = event => event.data.size && parts.push(event.data);
      recorder.current.onstop = () => {
        stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
        setRecording(URL.createObjectURL(new Blob(parts, { type: recorder.current.mimeType || 'audio/webm' }))); setState('recorded');
      };
      recorder.current.start(); setState('recording');
    } catch { setState('denied'); }
  };
  const stop = () => recorder.current?.state === 'recording' && recorder.current.stop();
  return <div className="sound-practice"><header><button className="head-btn" onClick={onLessons}>‹ 音形拼写</button><span className="brand">{lesson.title}</span><span className="spacer" /><span className="sound-count">{index + 1} / {questions.length}</span></header>
    <main><div className="stage repeat-stage"><p className="sound-kicker">{lesson.intro}</p><button className="sound-play" onClick={onSpeak} aria-label="播放标准发音">🔊</button>
      <div className="repeat-sound">{question.phonemes[0]}</div><p className="repeat-word">例词：<b>{question.word}</b> · {question.zh}</p><p className="repeat-tip">{question.hint}</p>
      {state === 'unsupported' && <p className="repeat-error">当前浏览器不支持录音。</p>}{state === 'denied' && <p className="repeat-error">没有获得麦克风权限。请在浏览器地址栏允许麦克风后重试。</p>}
      {state === 'recording' ? <button className="recording" onClick={stop}>■ 停止录音</button> : <button className="record" onClick={start}>● 录下我的跟读</button>}
      {recording && <><audio ref={audio} controls src={recording} /><p className="muted">先听自己的录音，再点一次上方扬声器对照标准音。</p></>}
      <button className="primary repeat-done" onClick={onNext}>{index + 1 === questions.length ? '我已对照完成' : '读好了，下一音 →'}</button>
    </div></main></div>;
}

export function PracticeHeader({ books, book, chapters, chapter, store, stats, due, todayWords, goal, streak, onStats, onBook, onChapter, onTheme, onHome }) {
  return <header>
    <button className="head-btn" onClick={onHome} title="回到学习进度首页">🏠 进度</button>
    <select aria-label="词库" value={book} onChange={event => onBook(event.target.value)}>
      {books.map(item => <option key={item.id} value={item.id}>{item.name}{item.id === 'review' ? `（${due}）` : ''}</option>)}
    </select>
    <select aria-label="章节" value={chapter} onChange={event => onChapter(Number(event.target.value))}>
      {chapters.map((item, index) => <option key={`${item.name}-${index}`} value={index}>{item.label || `${item.name}（${item.count}）`}</option>)}
    </select>
    <span className="spacer" />
    <button className={`chip goal ${todayWords >= goal ? 'met' : ''}`} onClick={onStats} title="今日完成 / 每日目标，点击查看统计">
      🎯 今日 {todayWords}/{goal}{streak > 0 && ` · 🔥${streak} 天`}
      <i style={{ width: `${Math.min(100, todayWords / goal * 100)}%` }} />
    </button>
    <span className="chip ok" title="本章正确率">✔ 正确率 {stats.accuracy ?? '--'}{stats.accuracy !== null && '%'}</span>
    <span className="chip err" title="本章错误次数">✘ 错 {stats.wrong}</span>
    <span className="chip plain" title="本章用时">⏱ {stats.time}</span>
    <button className="head-btn" onClick={onStats} title="学习统计、掌握情况、备份">📊 统计</button>
    <button className="head-btn" onClick={onTheme} title={store.theme === 'light' ? '切换到深色模式' : '切换到浅色模式'} aria-label="切换深色 / 浅色模式">{store.theme === 'light' ? '🌙' : '☀️'}</button>
  </header>;
}

// ghost：普通模式下没敲的字母占位但不显示（保留词长），提示时才亮出当前字母
// faint：按住 ↑ 看整句 / 整词提示时，没敲的字母浅灰显示
function Letter({ letter, index, typed, hint, conceal, ghost, faint }) {
  const isCurrent = index === typed.length;
  // 已敲的字母：对的绿色、错的红色显示敲的那个字母（可退格改正）
  if (index < typed.length && !isSkip(letter) && typed[index].toLowerCase() !== letter.toLowerCase()) return <span className="done wrong">{typed[index]}</span>;
  const covered = index >= typed.length && !(hint && isCurrent) && !isSkip(letter);
  const hidden = conceal && covered && !faint;
  return <span className={`${index < typed.length ? 'done' : ''} ${isCurrent ? 'current' : ''} ${hint && isCurrent ? 'reveal' : ''} ${faint && covered ? 'faint' : ghost && covered ? 'ghost' : ''}`}>{hidden ? '•' : letter}</span>;
}

// 词组和句子：每个词一条下划线槽，槽下写这个词的中文；长句分段，一次只显示一段
function SlotLine({ expected, typed, hint, conceal, gloss, showGloss, segment, target, peek, wordHint }) {
  const tokens = tokenize(expected);
  // 例句里的目标词加高亮底色（默写/听写时只高亮空槽，不露字母）
  const targets = target ? targetTokens(tokens, target) : null;
  const segments = segment ? splitSegments(tokens) : [{ from: 0, to: tokens.length }];
  const segIndex = currentSegment(segments, tokens, typed.length);
  const { from, to } = segments[segIndex];
  const letters = to - from > 6 || expected.length > 40 ? 'small' : '';
  return <>
    {segments.length > 1 && <div className="seg" aria-label={`分段 ${segIndex + 1} / ${segments.length}`}>
      分段练习 {segments.map((_, i) => <i key={i} className={i <= segIndex ? 'on' : ''} />)} {segIndex + 1} / {segments.length}
    </div>}
    <div className={`slots ${letters} ${tokens.length === 1 ? 'single' : ''}`} role="img"
      aria-label={conceal ? `英文答案已隐藏，已输入 ${typed.length} 个字符` : `拼写进度：已输入 ${typed.length} 个字符`}>
      {tokens.slice(from, to).map((token, offset) => {
        const state = typed.length >= token.end ? 'done' : typed.length >= token.start ? 'now' : 'todo';
        const chars = [...token.text];
        let body;
        if (peek || (wordHint && state === 'now')) {
          // 按住 ↑：整句浅灰；整词提示：只把当前词浅灰亮出来
          body = chars.map((letter, i) => <Letter key={i} letter={letter} index={token.start + i} typed={typed} hint={hint} faint />);
        } else if (conceal && state === 'todo') {
          // 默写/听写：还没开始的词一律等长空槽，不透露词长
          body = <span className="blank" />;
        } else if (conceal && state === 'now') {
          // 只显示已敲的字母和当前光标，后面的字母不渲染，同样不透露词长
          const upto = typed.length - token.start;
          body = chars.slice(0, upto + 1).map((letter, i) => <Letter key={i} letter={letter} index={token.start + i} typed={typed} hint={hint} conceal />);
        } else {
          body = chars.map((letter, i) => <Letter key={i} letter={letter} index={token.start + i} typed={typed} hint={hint} ghost />);
        }
        const word = tokens.length > 1 ? gloss?.[from + offset] : null;
        return <div className={`slot ${state} ${conceal ? 'eq' : ''} ${targets?.has(from + offset) ? 'target' : ''}`} key={`${from + offset}-${token.text}`}>
          <span className="slot-en">{body}</span>
          {showGloss && gloss && tokens.length > 1 && <span className="slot-gl">{word || '\u00a0'}</span>}
        </div>;
      })}
    </div>
  </>;
}

export function PracticeArea({ items, index, current: word, example, peek, expected, typed, hint, hintTip, dictation, listen, record, accent, showGloss, showPhonetic, segment, repeat, round, mode, combo, onSpeak, emptyText }) {
  if (!word) return <main><div className="stage"><div className="empty">{emptyText}</div></div></main>;
  const conceal = dictation || listen;
  // 例句阶段：显示例句和它的中文，没有逐词中文和音标
  const current = example ? { ...word, en: example.en, zh: example.zh, gloss: example.gloss, us: '', uk: '' } : word;
  const sentence = Boolean(example) || isSentenceText(expected);
  // 已敲的内容里有没有拼错的字母（红色）
  const hasWrong = [...typed].some((ch, i) => !isSkip(expected[i] || '') && ch.toLowerCase() !== (expected[i] || '').toLowerCase());
  const tokenEnd = (() => { const at = expected.indexOf(' ', typed.length); return at < 0 ? expected.length : at; })();
  const tokenStart = expected.lastIndexOf(' ', Math.max(0, typed.length - 1)) + 1;
  const currentWord = expected.slice(typed.length && expected[typed.length - 1] === ' ' ? typed.length : tokenStart, tokenEnd).replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '');
  return <main>
    <div className="stage">
    {combo && <div className="combo" key={combo.id}>+1 连对 {combo.count} 个 ✨</div>}
    {listen && <div className="listen-tip">🎧 听音拼写 · 按 Tab 再听一遍</div>}
    {showGloss && !listen && <div className={`meaning ${current.zh.length > 18 ? 'long' : ''}`}>{current.zh}</div>}
    {/* 不显示目标词的英文：它就在要敲的句子里，显示出来等于提前给答案 */}
    {example?.kind === 'phrase' && <div className="example-tag">🧩 短语 · 刚学的词常这样用
      {example.source && <small title="这个短语在真题/课本原句里出现过">✅ {example.source}</small>}</div>}
    {example && example.kind !== 'phrase' && <div className="example-tag">📝 例句 ·
      {example.sense ? <> 刚学的词在这里：{example.sense.pos} {example.sense.text}{!example.sense.inList && <em className="off-list" title="这个意思不在词表释义里，是真题里的另一种用法">词表外释义</em>}</> : ' 用上刚学的词'}
      {example.source && <small>{example.source}</small>}</div>}
    <SlotLine expected={expected} typed={typed} hint={hint} conceal={conceal} gloss={current.gloss} showGloss={showGloss && !listen} segment={segment} target={example ? word.en : null} peek={peek && sentence} wordHint={hintTip && sentence} />
    {showPhonetic && !listen && (current[accent] || current.us || current.uk) && <button className="phonetic" onClick={onSpeak}>{accent === 'uk' ? '英' : '美'} /{current[accent] || current.us || current.uk}/</button>}
    {mode === 'wrong' && <div className="review-tag">📝 正在复习错词</div>}
    {mode === 'dictation' && <div className="review-tag">👁 正在默写本章</div>}
    {mode === 'listen' && <div className="review-tag">🎧 正在听写本章</div>}
    {mode === 'letters' && <div className="review-tag">🔤 正在练易错字母组合</div>}
    {mode === 'due' && <div className="review-tag">⏰ 正在完成今日复习</div>}
    {peek && sentence && <div className="peek-badge">👀 正在看整句 · 松开 ↑ 隐藏</div>}
    {hasWrong && <div className="hint-tip wrong-tip">{typed.length === expected.length ? '⌫ 有红色字母拼错了，按退格删掉改正' : '红色是拼错的字母，可以按退格删掉改正'}</div>}
    {!hasWrong && hintTip && expected[typed.length] && (sentence
      ? <div className="hint-tip">💡 这个词是 <b>{currentWord}</b></div>
      : <div className="hint-tip">💡 下一个字母是 <b>{expected[typed.length]}</b></div>)}
    {repeat > 1 && !example && <div className="round">第 {round + 1} / {repeat} 遍</div>}
    {record && <div className="level-tag" title={`下次复习：${record.dueDay || '--'}`}>{levelLabel(record)}</div>}
    <div className="keys" aria-label="快捷键">
      <span><kbd>Tab</kbd>重听</span>
      {sentence && <span className={peek ? 'hot' : ''}><kbd>↑</kbd>按住看整句</span>}
      <span className={hintTip ? 'hot' : ''}><kbd>Enter</kbd>{sentence ? '提示当前词' : '提示字母'}</span>
      <span className={hasWrong ? 'hot' : ''}><kbd>⌫</kbd>删除改正</span>
      <span><kbd>Esc</kbd>跳过</span>
    </div>
    </div>
  </main>;
}


// 传了 on 的是开关按钮：开 = 实心彩色底，关 = 图标变灰；普通按钮（上一个/下一个）不受影响
const Tool = ({ icon, label, on, ...props }) => {
  const toggle = on !== undefined;
  return <button className={`tool ${toggle ? 'toggle' : ''} ${on ? 'on' : ''}`} aria-pressed={toggle ? Boolean(on) : undefined} onMouseDown={event => event.preventDefault()} {...props}><i>{icon}</i>{label}</button>;
};

export function PracticeToolbar({ sound, keySound, showGloss, showPhonetic, dictation, listen, onListen, store, hint, favourite, index, total, onPrevious, onSound, onAccent, onKeySound, onGloss, onPhonetic, onDictation, onRandom, onRepeat, onVolume, onSegment, onHint, onExample, onPhrase, onFavourite, onNext }) {
  const [more, setMore] = useState(false);
  const moreRef = useRef(null);
  useEffect(() => {
    if (!more) return undefined;
    const close = event => { if (!moreRef.current?.contains(event.target)) setMore(false); };
    // Esc 只关菜单：在 document 捕获阶段拦下，不让它传到练习区的「Esc 跳过」
    const onKey = event => { if (event.key === 'Escape') { event.stopPropagation(); setMore(false); } };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', onKey, true); };
  }, [more]);
  return <nav>
    <Tool icon="‹" label="上一个" onClick={onPrevious} title="上一个" />
    <span className="divider" />
    <Tool icon="🔊" label="发音" on={sound} onClick={onSound} title="自动发音开关" />
    <Tool icon="👁" label="默写" on={dictation} onClick={onDictation} title="默写模式：看中文拼英文" />
    <Tool icon="🎧" label="听写" on={listen} onClick={onListen} title="听写模式：只听读音拼英文" />
    <Tool icon="✂️" label="分段" on={store.segment} onClick={onSegment} title="长句（10 个词以上）分成几段来敲" />
    <Tool icon="🧩" label="短语" on={store.phrase} onClick={onPhrase} title="单词拼完后，先拼一个含这个词的常用短语" />
    <Tool icon="📝" label="例句" on={store.example} onClick={onExample} title="单词拼完后，再拼一句含这个词的例句" />
    <Tool icon="💡" label="提示" on={hint} onClick={onHint} title={hint ? "提示已开：每个字母都会亮出来，点一下关闭" : "打开后每个字母都会亮出来；关着时按回车可临时提示一个字母"} />
    <Tool icon={favourite ? '★' : '☆'} label="收藏" on={favourite} onClick={onFavourite} title="收藏到错题本" />
    <div className="more-wrap" ref={moreRef}>
      <Tool icon="⚙️" label="更多" on={more || undefined} onClick={() => setMore(value => !value)} aria-expanded={more} title="更多设置" />
      {more && <div className="more-menu" role="menu">
        <button className="on" onClick={onAccent}>{store.accent === 'us' ? '🇺🇸' : '🇬🇧'} 口音<b>{store.accent === 'us' ? '美音' : '英音'}</b></button>
        <button className={keySound ? 'on' : ''} onClick={onKeySound}>⌨ 键盘音效<b>{keySound ? '开' : '关'}</b></button>
        <button className={showGloss ? 'on' : ''} onClick={onGloss}>释 中文释义<b>{showGloss ? '显示' : '隐藏'}</b></button>
        <button className={showPhonetic ? 'on' : ''} onClick={onPhonetic}>ə 音标<b>{showPhonetic ? '显示' : '隐藏'}</b></button>
        <button className={store.random ? 'on' : ''} onClick={onRandom}>🔀 乱序<b>{store.random ? '开' : '关'}</b></button>
        <label className="volume">🔊 发音音量
          <input type="range" min="0" max="100" step="5" value={store.volume ?? 80} aria-label="发音音量" onChange={event => onVolume(Number(event.target.value))} />
          <b>{store.volume ?? 80}%</b>
        </label>
        <div className="repeat">🔁 每个词拼
          {[1, 3, 5].map(value => <button key={value} className={store.repeat === value ? 'on' : ''} onClick={() => onRepeat(value)}>{value} 遍</button>)}
        </div>
        <p>直接敲英文 · 空格和标点自动跳过<br />Tab 重听 · 回车提示字母 · Esc 跳过</p>
      </div>}
    </div>
    <Tool icon="›" label="下一个" onClick={onNext} title="跳过，下一个" />
    <span className="divider" />
    <div className="progress"><i style={{ width: `${total ? (index + 1) / total * 100 : 0}%` }} /></div>
    <span className="count">{total ? `${index + 1} / ${total}` : '0 / 0'}</span>
  </nav>;
}

export function CompletionDialog({ mode, wpm, accuracy, wrongCount, wrongWords, canNext, onReviewWrong, onDictation, onListen, onReturn, onRestart, onNext, onClose }) {
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const titles = { normal: '🎉 本章完成', wrong: '📝 复习完成', dictation: '👁 默写完成', listen: '🎧 听写完成', letters: '🔤 易错组合练习完成', due: '⏰ 今日复习完成' };
  return <div className="backdrop" onClick={event => event.target === event.currentTarget && onClose()}><section className="dialog" role="dialog" aria-modal="true">
    <div className="stats-head"><h2>{titles[mode] || titles.normal}</h2><button className="close" onClick={onClose} aria-label="关闭" title="关闭（Esc）">✕</button></div>
    <div className="results"><b>{wpm}<small>WPM</small></b><b>{accuracy ?? '--'}{accuracy !== null && '%'}<small>正确率</small></b><b>{wrongCount}<small>错误</small></b></div>
    <p>{wrongWords.length ? `错词：${wrongWords.join('、')}` : '全部一次敲对，太棒了！'}</p>
    <div className="actions">
      {wrongWords.length > 0 && <button className="primary" onClick={onReviewWrong}>{mode === 'wrong' ? '再复习一遍错词' : '复习错词'}（{wrongWords.length}）</button>}
      {mode === 'normal' && <button className="dictation-action" onClick={onDictation}>👁 默写本章</button>}
      {mode === 'normal' && <button className="dictation-action" onClick={onListen}>🎧 听写本章</button>}
      {mode === 'normal' ? <button onClick={onRestart}>重练本章</button> : <button onClick={onReturn}>返回本章</button>}
      {mode === 'normal' && canNext && <button onClick={onNext}>下一单元</button>}
    </div>
  </section></div>;
}


export function levelLabel(record) {
  if (record.mastered) return '✅ 已掌握';
  const level = record.level || 0;
  return level ? `掌握度 ${level}/${REVIEW_INTERVALS.length} · ${REVIEW_INTERVALS[level - 1]} 天后复习` : '🔁 需要重练';
}

const LEVEL_NAMES = ['需重练', ...REVIEW_INTERVALS.map(days => `${days} 天`), '已掌握'];
const minutes = ms => Math.round((ms || 0) / 60000);

export function StatsDialog({ books, view, today, goal, streak, notice, backup, onSetupBackup, onResumeBackup, onStopBackup, onGoal, onUnmaster, onLetterPractice, onExport, onImport, onClose }) {
  const [query, setQuery] = useState('');
  // 掌握情况、最常拼错按词库分开看；每日练习量和易错字母没有按词库记录，始终是全部
  const [statsBook, setStatsBook] = useState('all');
  const fileInput = useRef(null);
  const inBook = key => statsBook === 'all' || key.startsWith(`${statsBook}:`);
  const records = view.records.filter(record => inBook(record.key));
  const levels = Array(7).fill(0);
  records.forEach(record => { levels[record.level] += 1; });
  const missTop = view.missAll.filter(([, , key]) => inBook(key)).slice(0, 10);
  const bookTabs = [['all', '全部'], ...books.map(book => [book.id, book.name.replace(/（.*）$/, '')])]
    .map(([id, name]) => ({ id, name, count: id === 'all' ? view.records.length : view.records.filter(record => record.key.startsWith(`${id}:`)).length }));
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const keys = (today.correct || 0) + (today.wrong || 0);
  const peak = Math.max(goal, ...view.days.map(day => day.words), 1);
  const needle = query.trim().toLowerCase();
  const masteredShown = view.masteredList.filter(item => inBook(item.key)).filter(item => !needle || item.en.toLowerCase().includes(needle) || item.zh.includes(query.trim()));

  return <div className="backdrop" onClick={event => event.target === event.currentTarget && onClose()}>
    <section className="dialog stats-dialog" role="dialog" aria-modal="true" aria-label="学习统计">
      <div className="stats-head"><h2>📊 学习统计</h2><button className="close" onClick={onClose} aria-label="关闭">✕</button></div>

      <div className="results">
        <b>{today.words || 0}<small>今日完成 / 目标 {goal}</small></b>
        <b>{minutes(today.ms)}<small>今日练习（分钟）</small></b>
        <b>{keys ? Math.round(today.correct / keys * 100) : '--'}{keys ? '%' : ''}<small>今日正确率</small></b>
        <b>{streak}<small>连续达标（天）</small></b>
      </div>
      <div className="goal-row">每日目标：{GOALS.map(value => <button key={value} className={value === goal ? 'on' : ''} onClick={() => onGoal(value)}>{value} 个</button>)}</div>

      <h3>最近 14 天</h3>
      <div className="chart" role="img" aria-label="最近 14 天每日完成词数和正确率">
        <span className="goal-line" style={{ bottom: `${goal / peak * 100}%` }} title={`目标 ${goal}`} />
        {view.days.map(day => <div className="bar" key={day.day} title={`${day.day}：${day.words} 个，${minutes(day.ms)} 分钟，正确率 ${day.accuracy ?? '--'}%`}>
          <em>{day.accuracy ?? ''}{day.accuracy !== null && '%'}</em>
          <i className={day.words >= goal ? 'met' : ''} style={{ height: `${day.words / peak * 100}%` }} />
          <small>{day.day.slice(5)}</small>
        </div>)}
      </div>
      <p className="muted">柱高 = 完成词数，虚线 = 每日目标，柱顶数字 = 当天正确率。</p>

      <h3>易错字母</h3>
      {view.pairTop.length || view.letterTop.length ? <>
        <div className="chips">{view.pairTop.map(([key, count]) => <span key={key}><b>{key}</b> ×{count}</span>)}</div>
        <div className="chips">{view.letterTop.map(([key, count]) => <span key={key}>{key} ×{count}</span>)}</div>
        <button className="action" disabled={!view.letterPool.length} onClick={onLetterPractice}>
          🔤 练含 {view.targets.join(' / ')} 的词（{Math.min(view.letterPool.length, 20)}）</button>
        {!view.letterPool.length && <p className="muted">所有词库里都没有含这些组合的未掌握词。</p>}
      </> : <p className="muted">还没有拼错记录。</p>}

      <h3>按词库查看</h3>
      <div className="goal-row book-tabs">{bookTabs.map(tab => <button key={tab.id} className={tab.id === statsBook ? 'on' : ''} onClick={() => setStatsBook(tab.id)}>
        {tab.name} <small>{tab.count}</small></button>)}</div>
      <p className="muted">数字是练过的词数。下面的「最常拼错」「掌握情况」跟随所选词库。</p>

      {missTop.length > 0 && <><h3>最常拼错的词</h3>
        <div className="chips">{missTop.map(([word, count, key]) => <span key={key}>{word} ×{count}</span>)}</div></>}

      <h3>掌握情况</h3>
      <div className="chips levels">{LEVEL_NAMES.map((name, index) => <span key={name}>{name} <b>{levels[index]}</b></span>)}</div>
      {masteredShown.length > 0 || query ? <>
        <input className="search" placeholder="搜索已掌握的词，可取消掌握" value={query} onChange={event => setQuery(event.target.value)} />
        <ul className="mastered">{masteredShown.slice(0, 50).map(item => <li key={item.key}>
          <b>{item.en}</b><span>{item.zh}</span><small>{item.book}</small>
          <button onClick={() => onUnmaster(item.key)} title="取消掌握后今天重新复习">取消掌握</button>
        </li>)}</ul>
        {masteredShown.length > 50 && <p className="muted">还有 {masteredShown.length - 50} 个，请用搜索缩小范围。</p>}
      </> : null}

      <h3>数据备份</h3>
      <p className="muted">学习记录保存在这个浏览器里，清缓存或换电脑会丢失。开启自动备份后，每次练习都会存一份到你选的文件夹（建议选 iCloud 云盘里的文件夹）。</p>
      <p className="backup-status">{{
        unsupported: '这个浏览器不支持自动备份，请定期手动导出。',
        loading: '自动备份：检查中…',
        off: '自动备份：未开启',
        ok: `自动备份：已开启 · 「${backup.folder?.name}」${backup.at ? ` · 最近 ${new Date(backup.at).toLocaleTimeString()}` : ''}`,
        permission: `自动备份：已暂停，需要重新允许访问「${backup.folder?.name}」`,
        shrunk: `自动备份：已暂停（${backup.detail}）`,
        error: `自动备份：写入失败 ${backup.detail}`,
      }[backup.state]}</p>
      <div className="actions left">
        {backup.state === 'off' && <button onClick={onSetupBackup}>📁 开启自动备份</button>}
        {['permission', 'error'].includes(backup.state) && <button onClick={onResumeBackup}>🔓 恢复自动备份</button>}
        {!['off', 'unsupported', 'loading'].includes(backup.state) && <><button onClick={onSetupBackup}>更换文件夹</button><button onClick={onStopBackup}>停止自动备份</button></>}
      </div>
      <div className="actions left">
        <button onClick={onExport}>⬇️ 导出学习记录</button>
        <button onClick={() => fileInput.current?.click()}>⬆️ 导入备份</button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden
          onChange={event => { onImport(event.target.files?.[0]); event.target.value = ''; }} />
      </div>
      {notice && <p className="notice">{notice}</p>}
    </section>
  </div>;
}
