"use client";

import { useEffect, useState } from "react";

const KEY = "nx-content-remixer-history-v1";

export default function ContentRemixer() {
  const [source, setSource] = useState("");
  const [platform, setPlatform] = useState("YouTube Shorts");
  const [length, setLength] = useState("45–60 секунд");
  const [language, setLanguage] = useState("Русский");
  const [audience, setAudience] = useState("Любознательная широкая аудитория");
  const [angle, setAngle] = useState("Объяснить тему с неожиданного ракурса");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [history, setHistory] = useState([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (Array.isArray(data)) setHistory(data);
    } catch { setHistory([]); }
  }, []);

  async function remake() {
    if (!source.trim() || busy) return;
    setBusy(true); setError(""); setResult(""); setSaved(false);
    const prompt = `ИСХОДНЫЙ МАТЕРИАЛ / ЗАМЕТКИ:
${source.trim()}

ПЛАТФОРМА: ${platform}
ДЛИТЕЛЬНОСТЬ / ОБЪЁМ: ${length}
ЯЗЫК: ${language}
АУДИТОРИЯ: ${audience}
НОВЫЙ УГОЛ: ${angle}

Создай самостоятельный новый материал, а не пересказ строка за строкой. Учитывай особенности выбранной платформы. Если вход содержит только URL, не притворяйся, что открыл его: попроси текст или тезисы. В конце добавь короткий список фактов для проверки.`;
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "remix", prompt })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось переработать материал.");
      setResult(data.text || "");
    } catch (err) { setError(err.message || "Ошибка генерации."); }
    finally { setBusy(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(result); }
    catch { setError("Не удалось скопировать. Выдели текст вручную."); }
  }

  function save() {
    if (!result) return;
    const item = { id: Date.now(), source, platform, length, language, result, createdAt: new Date().toISOString() };
    const next = [item, ...history].slice(0, 10);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      setHistory(next); setSaved(true);
    } catch { setError("Не удалось сохранить историю в этом браузере."); }
  }

  function open(item) {
    setSource(item.source); setPlatform(item.platform); setLength(item.length); setLanguage(item.language);
    setResult(item.result); setSaved(true); setError("");
  }

  function remove(id) {
    const next = history.filter(x => x.id !== id);
    setHistory(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch { setError("Не удалось обновить историю."); }
  }

  return (
    <section className="workspace intelligence-workspace remixer-workspace">
      <div className="eyebrow">NEXORA / ORIGINAL CONTENT WORKFLOW</div>
      <h2>Copy &amp; Remake Content</h2>
      <p className="muted">Возьми идею, заметки или текст за отправную точку и создай собственную версию с новым углом, структурой и подачей.</p>
      <div className="remixer-notice"><b>Оригинальность прежде всего.</b> Инструмент не копирует чужие формулировки и не делает механический рерайт. Используй материалы, на которые у тебя есть право, и проверяй факты перед публикацией.</div>
      <label className="fieldlabel" htmlFor="remix-source">ИСХОДНЫЙ ТЕКСТ, ТЕЗИСЫ ИЛИ ИДЕЯ</label>
      <textarea id="remix-source" value={source} onChange={e => setSource(e.target.value)} maxLength={7000} rows={9} placeholder="Вставь собственный текст, свои заметки, краткое содержание или идею. Если у тебя только ссылка, добавь её вместе с основными тезисами — инструмент не открывает внешние страницы." />
      <div className="video-options remixer-options">
        <div><label className="fieldlabel" htmlFor="remix-platform">ПЛАТФОРМА</label><select id="remix-platform" value={platform} onChange={e => setPlatform(e.target.value)}><option>YouTube Shorts</option><option>YouTube · длинное видео</option><option>Instagram Reels</option><option>TikTok</option><option>Telegram пост</option><option>Instagram пост</option></select></div>
        <div><label className="fieldlabel" htmlFor="remix-length">ДЛИТЕЛЬНОСТЬ / ОБЪЁМ</label><select id="remix-length" value={length} onChange={e => setLength(e.target.value)}><option>30 секунд</option><option>45–60 секунд</option><option>до 90 секунд</option><option>3–5 минут</option><option>8–10 минут</option><option>Короткий пост</option><option>Подробный пост</option></select></div>
        <div><label className="fieldlabel" htmlFor="remix-language">ЯЗЫК</label><select id="remix-language" value={language} onChange={e => setLanguage(e.target.value)}><option>Русский</option><option>English</option><option>O‘zbek</option></select></div>
        <div><label className="fieldlabel" htmlFor="remix-audience">АУДИТОРИЯ</label><select id="remix-audience" value={audience} onChange={e => setAudience(e.target.value)}><option>Любознательная широкая аудитория</option><option>Подростки и молодые зрители</option><option>Любители науки и технологий</option><option>Профессиональная аудитория</option></select></div>
      </div>
      <label className="fieldlabel" htmlFor="remix-angle">НОВЫЙ УГОЛ ПОДАЧИ</label>
      <select id="remix-angle" className="remixer-angle" value={angle} onChange={e => setAngle(e.target.value)}>
        <option>Объяснить тему с неожиданного ракурса</option>
        <option>Разобрать мифы и реальные факты</option>
        <option>Рассказать через короткую историю</option>
        <option>Объяснить простыми словами</option>
        <option>Сделать практический разбор</option>
        <option>Сравнить разные точки зрения</option>
      </select>
      <button className="primary video-create" disabled={busy || !source.trim()} onClick={remake}>{busy ? "Создаю оригинальную версию…" : "Remake content →"}</button>
      {error && <div className="errorbox">{error}</div>}
      {result && <div className="result remixer-result">
        <div className="resulthead"><b>ORIGINAL REMAKE</b><div className="script-actions"><button type="button" onClick={copy}>Копировать</button><button type="button" onClick={save}>Сохранить</button></div></div>
        <pre>{result}</pre>
        {saved && <p className="script-saved">Материал сохранён локально.</p>}
      </div>}
      <div className="script-history">
        <div className="calendar-list-head"><h3>История ремейков</h3><span>{history.length}/10</span></div>
        {history.length === 0 ? <div className="empty">Сохраняй готовые версии, чтобы вернуться к ним позже.</div> :
          <div className="calendar-list">{history.map(item => <article className="calendar-item" key={item.id}>
            <div className="calendar-item-main"><div className="calendar-item-meta"><span>{item.platform}</span><span>{item.length}</span><span>{new Date(item.createdAt).toLocaleDateString("ru-RU")}</span></div><h4>{item.source.slice(0, 90)}{item.source.length > 90 ? "…" : ""}</h4></div>
            <div className="calendar-item-actions"><button type="button" onClick={() => open(item)}>Открыть</button><button type="button" onClick={() => remove(item.id)}>Удалить</button></div>
          </article>)}</div>}
      </div>
      <div className="pipeline-note"><b>Перед публикацией:</b><br/>Проверь факты по надёжным источникам, соблюдай права на исходный материал и добавь собственный анализ, примеры или опыт.</div>
    </section>
  );
}
