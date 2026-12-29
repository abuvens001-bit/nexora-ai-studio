"use client";

import { useState } from "react";

const STORAGE_KEY = "nx-hook-lab-history-v1";

export default function HookLab() {
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("Русскоязычная аудитория");
  const [style, setStyle] = useState("Интрига и любопытство");
  const [length, setLength] = useState("YouTube Shorts");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function generate() {
    if (!topic.trim() || busy) return;
    setBusy(true);
    setError("");
    setResult("");
    setSaved(false);
    const prompt = `Тема ролика: ${topic.trim()}\nФормат: ${length}\nАудитория: ${audience}\nЖелаемый стиль: ${style}.\nСоздай 8 разных вариантов вступления по правилам Hook Lab. Учитывай, что начало должно соответствовать реальному содержанию видео и не обещать того, чего в нём нет.`;
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "hooks", prompt })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось создать варианты.");
      setResult(data.text || "");
    } catch (err) {
      setError(err.message || "Ошибка генерации. Попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(result);
      setSaved(false);
    } catch {
      setError("Не удалось скопировать. Выдели текст результата вручную.");
    }
  }

  function saveResult() {
    if (!result) return;
    try {
      const previous = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      const items = Array.isArray(previous) ? previous : [];
      localStorage.setItem(STORAGE_KEY, JSON.stringify([
        { id: Date.now(), topic, audience, style, format: length, result, createdAt: new Date().toISOString() },
        ...items
      ].slice(0, 20)));
      setSaved(true);
    } catch {
      setError("Не удалось сохранить в этом браузере.");
    }
  }

  return (
    <section className="workspace intelligence-workspace hook-workspace">
      <div className="eyebrow">NEXORA / FIRST-SECONDS LAB</div>
      <h2>Hook Lab</h2>
      <p className="muted">Создавай честные и разные варианты первых секунд ролика. Это редакционные идеи, а не гарантия просмотров или удержания.</p>

      <label className="fieldlabel" htmlFor="hook-topic">ТЕМА РОЛИКА</label>
      <textarea id="hook-topic" value={topic} onChange={event => setTopic(event.target.value)} maxLength={3000} placeholder="Например: подо льдом Антарктиды обнаружены скрытые озёра..." />
      <div className="video-options">
        <div>
          <label className="fieldlabel" htmlFor="hook-format">ФОРМАТ</label>
          <select id="hook-format" value={length} onChange={event => setLength(event.target.value)}>
            <option>YouTube Shorts</option>
            <option>Длинное видео</option>
            <option>Instagram Reels</option>
            <option>TikTok</option>
          </select>
        </div>
        <div>
          <label className="fieldlabel" htmlFor="hook-audience">АУДИТОРИЯ</label>
          <select id="hook-audience" value={audience} onChange={event => setAudience(event.target.value)}>
            <option>Русскоязычная аудитория</option>
            <option>Англоязычная аудитория</option>
            <option>Международная аудитория</option>
          </select>
        </div>
      </div>
      <label className="fieldlabel" htmlFor="hook-style">СТИЛЬ ВСТУПЛЕНИЯ</label>
      <select id="hook-style" value={style} onChange={event => setStyle(event.target.value)}>
        <option>Интрига и любопытство</option>
        <option>Научная точность и спокойствие</option>
        <option>Неожиданный контраст</option>
        <option>История и атмосфера</option>
        <option>Динамично и коротко</option>
      </select>
      <button className="primary video-create" onClick={generate} disabled={busy || !topic.trim()}>{busy ? "Создаю варианты…" : "Создать 8 вариантов →"}</button>

      {error && <div className="errorbox">{error}</div>}
      {result && (
        <div className="result hook-result">
          <div className="resulthead"><b>HOOK OPTIONS</b><div className="hook-actions"><button type="button" onClick={copyResult}>Копировать</button><button type="button" onClick={saveResult}>Сохранить локально</button></div></div>
          <pre>{result}</pre>
          {saved && <p className="hook-saved">Сохранено в истории Hook Lab на этом устройстве.</p>}
        </div>
      )}
      <div className="pipeline-note"><b>Принцип NEXORA:</b><br/>Сильное начало должно вызывать интерес к реальному содержанию, а не вводить зрителя в заблуждение. Любые конкретные факты нужно проверить перед публикацией.</div>
    </section>
  );
}
