"use client";

import { useEffect, useRef, useState } from "react";

const VOICES_DEFAULT = [
  { name: "晓晓（女，自然）", lang: "zh" },
  { name: "云希（男，阳光）", lang: "zh" },
  { name: "晓涵（女，温柔）", lang: "zh" },
  { name: "晓墨（女，活泼）", lang: "zh" },
  { name: "云扬（男，新闻）", lang: "zh" },
  { name: "晓伊（女，情感）", lang: "zh" },
  { name: "Jenny (F, Friendly)", lang: "en" },
  { name: "Guy (M, News)", lang: "en" },
  { name: "Aria (F, Natural)", lang: "en" },
  { name: "Davis (M, Casual)", lang: "en" },
  { name: "Sonia (F, British)", lang: "en" },
  { name: "Ryan (M, British)", lang: "en" },
];

function formatTime(s: number) {
  if (!s || isNaN(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

export default function Home() {
  const [voices, setVoices] = useState(VOICES_DEFAULT);
  const [voice, setVoice] = useState(VOICES_DEFAULT[0].name);
  const [playerVoice, setPlayerVoice] = useState(VOICES_DEFAULT[0].name);
  const [text, setText] = useState("");
  const [genSpeed, setGenSpeed] = useState(1.0);
  const [playSpeed, setPlaySpeed] = useState(1.0);
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState("");
  const [statusErr, setStatusErr] = useState(false);
  const [voiceChanged, setVoiceChanged] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const currentVoiceRef = useRef<string>("");

  useEffect(() => {
    fetch("/api/tts")
      .then((r) => r.json())
      .then((d) => { if (d.edge) setVoices(d.edge); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = playSpeed;
  }, [playSpeed]);

  function setMsg(msg: string, err = false) {
    setStatus(msg);
    setStatusErr(err);
  }

  async function generate(voiceOverride?: string) {
    if (!text.trim()) { setMsg("请先输入文稿内容", true); return; }
    const useVoice = voiceOverride ?? voice;
    setLoading(true);
    setMsg("");

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, voice: useVoice, speed: genSpeed }),
      });
      if (!res.ok) {
        const e = await res.json();
        throw new Error(e.error ?? "生成失败");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(url);
      currentVoiceRef.current = useVoice;
      setPlayerVoice(useVoice);
      setVoiceChanged(false);
      setMsg("生成完成，正在播放");
      setTimeout(() => {
        const el = audioRef.current;
        if (!el) return;
        el.src = url;
        el.playbackRate = playSpeed;
        el.play();
      }, 50);
    } catch (e: unknown) {
      setMsg("错误：" + (e instanceof Error ? e.message : String(e)), true);
    } finally {
      setLoading(false);
    }
  }

  function onPlayerVoiceChange(v: string) {
    setPlayerVoice(v);
    setVoice(v);
    setVoiceChanged(v !== currentVoiceRef.current && !!audioUrl);
  }

  const zhVoices = voices.filter((v) => v.lang === "zh");
  const enVoices = voices.filter((v) => v.lang === "en");

  return (
    <main className="min-h-screen bg-[#f0f0f5] flex flex-col items-center py-10 px-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-2xl">
        <h1 className="text-xl font-bold mb-1">文稿朗读器</h1>
        <p className="text-sm text-gray-400 mb-6">粘贴文稿，生成音频，随时调速 / 跳转</p>

        <textarea
          className="w-full h-48 border border-gray-200 rounded-xl p-4 text-sm leading-relaxed resize-y outline-none focus:border-blue-500 transition-colors font-sans"
          placeholder="把文稿粘贴到这里……"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div className="flex flex-wrap gap-4 mt-4">
          <div className="flex flex-col gap-1.5 flex-1 min-w-36">
            <label className="text-xs font-semibold text-gray-500">声音</label>
            <select
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500"
              value={voice}
              onChange={(e) => { setVoice(e.target.value); setPlayerVoice(e.target.value); }}
            >
              <optgroup label="中文">
                {zhVoices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
              </optgroup>
              <optgroup label="English">
                {enVoices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
              </optgroup>
            </select>
          </div>

          <div className="flex flex-col gap-1.5 flex-1 min-w-36">
            <label className="text-xs font-semibold text-gray-500">
              生成语速 <span className="text-blue-500 font-bold">{genSpeed.toFixed(1)}×</span>
            </label>
            <input
              type="range" min={0.5} max={2.0} step={0.1}
              value={genSpeed}
              onChange={(e) => setGenSpeed(parseFloat(e.target.value))}
              className="accent-blue-500 cursor-pointer"
            />
          </div>
        </div>

        <button
          onClick={() => generate()}
          disabled={loading}
          className={`mt-5 w-full py-3.5 rounded-xl text-white text-base font-semibold flex items-center justify-center gap-3 relative overflow-hidden transition-colors ${loading ? "bg-blue-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700"}`}
        >
          {loading && (
            <span className="flex items-end gap-[3px] h-5">
              {[8, 14, 20, 14, 8].map((h, i) => (
                <span
                  key={i}
                  className="block w-[3px] rounded-sm bg-white/90"
                  style={{ height: h, animation: "wave 0.8s ease-in-out infinite", animationDelay: `${i * 0.1}s` }}
                />
              ))}
            </span>
          )}
          <span>{loading ? "正在合成语音…" : "生成音频"}</span>
        </button>

        {audioUrl && (
          <div className="mt-6 bg-gray-50 rounded-xl p-5">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-gray-400">切换声音</span>
                <select
                  className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm outline-none focus:border-blue-500"
                  value={playerVoice}
                  onChange={(e) => onPlayerVoiceChange(e.target.value)}
                >
                  <optgroup label="中文">
                    {zhVoices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
                  </optgroup>
                  <optgroup label="English">
                    {enVoices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
                  </optgroup>
                </select>
                <button
                  onClick={() => generate(playerVoice)}
                  className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                >
                  重新生成
                </button>
              </div>
              {voiceChanged && (
                <span className="text-xs text-amber-500">⚠ 声音已更改，点击重新生成</span>
              )}
            </div>

            <div className="flex items-center gap-3 mb-4">
              <button
                onClick={() => { const el = audioRef.current; if (!el) return; el.paused ? el.play() : el.pause(); }}
                className="w-11 h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-full flex items-center justify-center text-lg flex-shrink-0 transition-colors"
              >
                {playing ? "⏸" : "▶"}
              </button>
              <span className="text-xs text-gray-400 w-10">{formatTime(currentTime)}</span>
              <div
                className="flex-1 h-1.5 bg-gray-200 rounded-full cursor-pointer"
                onClick={(e) => {
                  const el = audioRef.current;
                  if (!el || !duration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  el.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
                }}
              >
                <div
                  className="h-full bg-blue-600 rounded-full pointer-events-none"
                  style={{ width: duration ? `${(currentTime / duration) * 100}%` : "0%" }}
                />
              </div>
              <span className="text-xs text-gray-400 w-10 text-right">{formatTime(duration)}</span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-400">播放速度</span>
              <input
                type="range" min={0.5} max={3.0} step={0.1}
                value={playSpeed}
                onChange={(e) => setPlaySpeed(parseFloat(e.target.value))}
                className="flex-1 accent-blue-500 cursor-pointer"
              />
              <span className="text-xs text-blue-500 font-bold w-10 text-right">{playSpeed.toFixed(1)}×</span>
            </div>

            <div className="mt-4">
              <a
                href={audioUrl}
                download="朗读.mp3"
                className="inline-flex items-center gap-1.5 text-sm text-blue-600 border border-blue-500 rounded-lg px-3 py-1.5 hover:bg-blue-50 transition-colors"
              >
                ⬇ 下载音频
              </a>
            </div>
          </div>
        )}

        {status && (
          <p className={`mt-4 text-sm text-center ${statusErr ? "text-red-500" : "text-gray-400"}`}>
            {status}
          </p>
        )}
      </div>

      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration ?? 0)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setMsg("播放完毕"); }}
      />

      <style>{`
        @keyframes wave {
          0%, 100% { transform: scaleY(0.4); opacity: 0.6; }
          50% { transform: scaleY(1); opacity: 1; }
        }
      `}</style>
    </main>
  );
}
