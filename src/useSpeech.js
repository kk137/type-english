import { useCallback, useEffect, useRef } from 'react';
import { isSentenceText } from './learning.js';

const NOVELTY = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Junior|Organ|Superstar|Ralph|Kathy|Trinoids|Whisper|Zarvox|Grandma|Grandpa|Rocko/i;

function pickVoice(accent) {
  if (!('speechSynthesis' in window)) return null;
  const voices = speechSynthesis.getVoices();
  const pinned = voices.find(voice => voice.name.startsWith(accent === 'uk' ? 'Daniel' : 'Samantha'));
  if (pinned) return pinned;
  const wanted = accent === 'uk' ? /en[-_]GB/i : /en[-_]US/i;
  const score = voice => (wanted.test(voice.lang) ? 10 : 0)
    + (/premium|enhanced|natural|neural/i.test(voice.name) ? 8 : 0)
    + (/Samantha|Daniel|Ava|Allison|Serena|Google/i.test(voice.name) ? 6 : 0)
    - (NOVELTY.test(voice.name) ? 30 : 0);
  return voices.filter(voice => /^en[-_]/i.test(voice.lang)).sort((a, b) => score(b) - score(a))[0] || null;
}

if ('speechSynthesis' in window) speechSynthesis.getVoices();

/** onStatus(ok)：在线发音全部失败时传 false，有一条在线发音播完时传 true。 */
export function useSpeech(accent, enabled, volume = 80, onStatus = null) {
  const audio = useRef(null);
  const request = useRef(0);
  const finishActive = useRef(null);
  const level = Math.min(1, Math.max(0, Number(volume) / 100 || 0));
  const status = useRef(onStatus);
  status.current = onStatus;

  useEffect(() => {
    if (audio.current) audio.current.volume = level;
  }, [level]);

  return useCallback((text, force = false) => {
    if (!enabled && !force) return Promise.resolve();
    finishActive.current?.();
    const id = ++request.current;
    const sentence = isSentenceText(text);
    const query = encodeURIComponent(text);
    const sources = [
      ...(sentence ? [] : [`https://dict.youdao.com/dictvoice?audio=${query}&type=${accent === 'uk' ? 1 : 2}&le=en`]),
      `https://fanyi.baidu.com/gettts?lan=${accent === 'uk' ? 'uk' : 'en'}&text=${query}&spd=${sentence ? 3 : 4}&source=web`,
    ];

    return new Promise(resolve => {
      let finished = false;
      let fellBack = false;
      let timeout;
      const done = () => {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        if (finishActive.current === done) finishActive.current = null;
        resolve();
      };
      finishActive.current = done;
      const speakLocally = () => {
        if (fellBack || id !== request.current || !('speechSynthesis' in window)) return done();
        fellBack = true;
        const synth = window.speechSynthesis;
        const utterance = new SpeechSynthesisUtterance(text);
        const voice = pickVoice(accent);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang || (accent === 'uk' ? 'en-GB' : 'en-US');
        utterance.rate = sentence ? 0.85 : 0.9;
        utterance.volume = level;
        let started = false;
        utterance.onstart = () => { started = true; };
        utterance.onend = utterance.onerror = done;
        if (synth.speaking || synth.pending) synth.cancel();
        synth.resume();
        synth.speak(utterance);
        setTimeout(() => { if (!started && id === request.current) { synth.cancel(); done(); } }, 2000);
      };
      const playFrom = index => {
        if (id !== request.current) return done();
        if (index >= sources.length) { status.current?.(false); return speakLocally(); }
        audio.current ||= new Audio();
        const element = audio.current;
        element.volume = level;
        element.onended = () => { status.current?.(true); done(); };
        element.onerror = () => playFrom(index + 1);
        element.src = sources[index];
        element.play().catch(error => {
          if (error.name === 'AbortError') return;
          // 页面还没被点击/按键时浏览器禁止自动播放，不算网络故障，也不换下一个源
          if (error.name === 'NotAllowedError') return done();
          playFrom(index + 1);
        });
      };
      timeout = setTimeout(done, 5000 + text.length * 120);
      audio.current?.pause();
      if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
      playFrom(0);
    });
  }, [accent, enabled, level]);
}
