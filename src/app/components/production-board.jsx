"use client";

import { useEffect, useMemo, useState } from "react";

const KEY = "nx-production-board-v1";
const emptyShot = (id) => ({ id, scene: "Новая сцена", duration: "4 сек.", visual: "", camera: "", overlay: "", audio: "", prompt: "", done: false });

export default function ProductionBoard() {
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState("YouTube Shorts · 9:16");
  const [duration, setDuration] = useState("45 секунд");
  const [shots, setShots] = useState([]);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (Array.isArray(data.history)) setHistory(data.history);
    } catch { setHistory([]); }
  }, []);

  const completed = shots.filter(s => s.done).length;
  const progress = shots.length ? Math.round(completed / shots.length * 100) : 0;

  async function generate() {
    if (!topic.trim() || busy) return;
    setBusy(true); setError(""); setSaved(false);
    try {
      const prompt = `Тема: ${topic.trim()}\nФормат: ${format}\nОбщая длительность: ${duration}\nСоздай план производства. Распредели тайминг сцен так, чтобы суммарная длительность примерно соответствовала заданной. Все сцены должны быть понятными и пригодными для самостоятельного производства. Верни JSON строго по схеме из системной инструкции.`;
      const response = await fetch("/api/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "production", prompt })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось создать план.");
      const raw = String(data.text || "").trim();
      const clean = raw.replace(/^\x60{3}(?:json)?\s*/i, "").replace(/\s*\x60{3}$/i, "");
      const start = clean.indexOf("{"), end = clean.lastIndexOf("}");
      if (start < 0 || end <= start) throw new Error("AI вернул ответ не в формате JSON. Попробуй ещё раз.");
      const parsed = JSON.parse(clean.slice(start, end + 1));
      if (!Array.isArray(parsed.shots) || parsed.shots.length < 1) throw new Error("В ответе нет списка сцен. Попробуй ещё раз.");
      const normalized = parsed.shots.slice(0, 15).map((s, i) => ({
        id: Number(s.id) || Date.now() + i,
        scene: String(s.scene || `Сцена ${i + 1}`),
        duration: String(s.duration || "—"),
        visual: String(s.visual || ""),
        camera: String(s.camera || ""),
        overlay: String(s.overlay || ""),
        audio: String(s.audio || ""),
        prompt: String(s.prompt || ""),
        done: false
      }));
      setTitle(String(parsed.title || topic.trim()));
      setShots(normalized);
    } catch (err) { setError(err.message || "Ошибка создания плана."); }
    finally { setBusy(false); }
  }

  function updateShot(id, field, value) {
    setShots(current => current.map(s => s.id === id ? { ...s, [field]: value } : s));
    setSaved(false);
  }
  function addShot() {
    setShots(current => [...current, emptyShot(Date.now())]);
    setSaved(false);
  }
  function removeShot(id) {
    setShots(current => current.filter(s => s.id !== id));
    setSaved(false);
  }
  async function copyPlan() {
    const text = [title, `Тема: ${topic}`, `Формат: ${format}`, ...shots.map((s, i) =>
      `\n${i + 1}. ${s.scene} (${s.duration})\nВизуал: ${s.visual}\nКамера: ${s.camera}\nТекст: ${s.overlay}\nЗвук: ${s.audio}\nPrompt: ${s.prompt}\nСтатус: ${s.done ? "готово" : "в работе"}`
    )].join("\n");
    try { await navigator.clipboard.writeText(text); }
    catch { setError("Не удалось скопировать. Выдели карточки и скопируй вручную."); }
  }
  function savePlan() {
    if (!shots.length) return;
    const item = { id: Date.now(), title, topic, format, duration, shots, createdAt: new Date().toISOString() };
    const next = [item, ...history].slice(0, 12);
    try {
      localStorage.setItem(KEY, JSON.stringify({ history: next }));
      setHistory(next); setSaved(true);
    } catch { setError("Не удалось сохранить план в этом браузере."); }
  }
  function openPlan(item) {
    setTitle(item.title); setTopic(item.topic); setFormat(item.format); setDuration(item.duration); setShots(item.shots); setSaved(true); setError("");
  }
  function deletePlan(id) {
    const next = history.filter(x => x.id !== id);
    setHistory(next);
    try { localStorage.setItem(KEY, JSON.stringify({ history: next })); }
    catch { setError("Не удалось обновить историю."); }
  }

  return (
    <section className="workspace intelligence-workspace production-workspace">
      <div className="eyebrow">NEXORA / PRODUCTION CONTROL</div>
      <h2>Production Board</h2>
      <p className="muted">Превращай идею в понятный список сцен. Редактируй кадры, отмечай готовые и отслеживай прогресс производства.</p>
      <label className="fieldlabel" htmlFor="production-topic">ТЕМА РОЛИКА</label>
      <textarea id="production-topic" value={topic} onChange={e => setTopic(e.target.value)} maxLength={3000} placeholder="О чём будет ролик? Укажи основные факты или приложи готовый сценарий в описании." />
      <div className="video-options">
        <div><label className="fieldlabel" htmlFor="production-format">ФОРМАТ</label><select id="production-format" value={format} onChange={e => setFormat(e.target.value)}><option>YouTube Shorts · 9:16</option><option>YouTube · 16:9</option><option>Instagram Reels · 9:16</option><option>TikTok · 9:16</option></select></div>
        <div><label className="fieldlabel" htmlFor="production-duration">ДЛИТЕЛЬНОСТЬ</label><select id="production-duration" value={duration} onChange={e => setDuration(e.target.value)}><option>30 секунд</option><option>45 секунд</option><option>60 секунд</option><option>90 секунд</option><option>3 минуты</option><option>5 минут</option></select></div>
      </div>
      <button className="primary video-create" disabled={busy || !topic.trim()} onClick={generate}>{busy ? "Составляю план сцен…" : "Создать Production Board →"}</button>
      {error && <div className="errorbox">{error}</div>}
      {shots.length > 0 && <>
        <div className="production-summary">
          <div><small>ПРОГРЕСС ПРОИЗВОДСТВА</small><b>{completed}/{shots.length} сцен готово</b></div>
          <strong>{progress}%</strong>
          <div className="production-progress"><span style={{ width: progress + "%" }} /></div>
        </div>
        <div className="production-toolbar"><h3>{title || "План производства"}</h3><div><button type="button" onClick={copyPlan}>Копировать</button><button type="button" onClick={savePlan}>Сохранить план</button></div></div>
        <div className="production-shots">{shots.map((shot, i) => <article className={"production-shot" + (shot.done ? " is-done" : "")} key={shot.id}>
          <div className="production-shot-head"><label><input type="checkbox" checked={shot.done} onChange={e => updateShot(shot.id, "done", e.target.checked)} /> СЦЕНА {i + 1}</label><button type="button" onClick={() => removeShot(shot.id)}>Удалить</button></div>
          <div className="production-shot-grid">
            <label>Название сцены<input value={shot.scene} onChange={e => updateShot(shot.id, "scene", e.target.value)} /></label>
            <label>Длительность<input value={shot.duration} onChange={e => updateShot(shot.id, "duration", e.target.value)} /></label>
            <label>Что показать<textarea value={shot.visual} onChange={e => updateShot(shot.id, "visual", e.target.value)} rows={2} /></label>
            <label>Камера / движение<textarea value={shot.camera} onChange={e => updateShot(shot.id, "camera", e.target.value)} rows={2} /></label>
            <label>Текст на экране<input value={shot.overlay} onChange={e => updateShot(shot.id, "overlay", e.target.value)} /></label>
            <label>Звук / переход<input value={shot.audio} onChange={e => updateShot(shot.id, "audio", e.target.value)} /></label>
            <label className="production-prompt">Prompt для визуала<textarea value={shot.prompt} onChange={e => updateShot(shot.id, "prompt", e.target.value)} rows={3} /></label>
          </div>
        </article>)}</div>
        <div className="production-bottom-actions"><button type="button" onClick={addShot}>+ Добавить сцену</button><span>{saved ? "План сохранён локально" : "Изменения пока не сохранены"}</span></div>
      </>}
      <div className="pipeline-note"><b>Важно:</b><br/>Это план производства, а не готовое видео. Сцены, визуалы и факты нужно проверить и создать отдельно. История хранится только в браузере этого устройства.</div>
      <div className="script-history">
        <div className="calendar-list-head"><h3>Сохранённые планы</h3><span>{history.length}/12</span></div>
        {history.length === 0 ? <div className="empty">Сохрани план, чтобы вернуться к нему позже.</div> : <div className="calendar-list">{history.map(item => <article className="calendar-item" key={item.id}>
          <div className="calendar-item-main"><div className="calendar-item-meta"><span>{item.format}</span><span>{item.duration}</span></div><h4>{item.title}</h4></div>
          <div className="calendar-item-actions"><button type="button" onClick={() => openPlan(item)}>Открыть</button><button type="button" onClick={() => deletePlan(item.id)}>Удалить</button></div>
        </article>)}</div>}
      </div>
    </section>
  );
}
