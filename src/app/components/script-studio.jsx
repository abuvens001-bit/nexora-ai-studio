"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "nx-script-studio-drafts-v2";

export default function ScriptStudio() {
  const [topic, setTopic] = useState("");
  const [format, setFormat] = useState("YouTube Shorts · 9:16");
  const [duration, setDuration] = useState("45 секунд");
  const [audience, setAudience] = useState("Русскоязычная аудитория");
  const [tone, setTone] = useState("Научно-популярный и интригующий");
  const [language, setLanguage] = useState("Русский");
  const [detail, setDetail] = useState("Подробная раскадровка");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(parsed)) setHistory(parsed);
    } catch { setHistory([]); }
  }, []);

  async function generate() {
    if (!topic.trim() || busy) return;
    setBusy(true);
    setError("");
    setResult("");
    setSaved(false);
    const prompt = `Создай полный сценарий для канала NEXORA.
ТЕМА: ${topic.trim()}
ФОРМАТ: ${format}
ЦЕЛЕВАЯ ДЛИТЕЛЬНОСТЬ: ${duration}
АУДИТОРИЯ: ${audience}
ЯЗЫК: ${language}
ТОН: ${tone}
УРОВЕНЬ РАСКАДРОВКИ: ${detail}

Требования:
- Подготовь готовый к записи текст, а не только план.
- Начни с сильного, но честного хука, который соответствует содержанию.
- Разбей сценарий на сцены с таймкодами; общая длительность должна соответствовать заданной.
- Для каждой сцены укажи текст диктора, что показывать, экранную надпись и звук/переход.
- Пиши естественно, без канцелярита и повторов; учитывай темп устной речи.
- В конце добавь ясный вывод и короткий CTA без давления.
- Отдельно перечисли фактические утверждения, которые редактор должен проверить, и подходящие первоисточники (например, научные публикации, официальные сайты миссий, музеи или государственные архивы).
- Не выдумывай факты, цифры, даты, цитаты, источники и URL. Если деталь не подтверждена входными данными, пометь [ТРЕБУЕТ ПРОВЕРКИ] или исключи её.
- Не утверждай, что ты искал в интернете или уже проверил источники.
Отвечай на языке: ${language}.`;
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "script", prompt })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось создать сценарий.");
      setResult(data.text || "");
    } catch (err) {
      setError(err.message || "Ошибка генерации. Попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  async function copyResult() {
    try { await navigator.clipboard.writeText(result); }
    catch { setError("Не удалось скопировать. Выдели текст вручную."); }
  }

  function saveDraft() {
    if (!result) return;
    try {
      const item = {
        id: Date.now(), topic, format, duration, audience, tone, language,
        result, createdAt: new Date().toISOString()
      };
      const next = [item, ...history].slice(0, 15);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setHistory(next);
      setSaved(true);
    } catch {
      setError("Не удалось сохранить черновик в этом браузере.");
    }
  }

  function openDraft(item) {
    setTopic(item.topic || "");
    setFormat(item.format || "YouTube Shorts · 9:16");
    setDuration(item.duration || "45 секунд");
    setAudience(item.audience || "Русскоязычная аудитория");
    setTone(item.tone || "Научно-популярный и интригующий");
    setLanguage(item.language || "Русский");
    setResult(item.result || "");
    setSaved(true);
    setError("");
  }

  function deleteDraft(id) {
    const next = history.filter(item => item.id !== id);
    setHistory(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setError("Не удалось обновить локальную историю."); }
  }

  return (
    <section className="workspace intelligence-workspace script-workspace">
      <div className="eyebrow">NEXORA / SCRIPT PRODUCTION</div>
      <h2>Script Studio 2.0</h2>
      <p className="muted">Полный сценарий от идеи до готовой раскадровки. Факты, которые нельзя подтвердить по исходным данным, будут отмечены для проверки.</p>

      <label className="fieldlabel" htmlFor="script-topic">ТЕМА ИЛИ ИДЕЯ РОЛИКА</label>
      <textarea id="script-topic" value={topic} onChange={e => setTopic(e.target.value)} maxLength={4000} placeholder="Например: почему подо льдом Антарктиды существуют скрытые озёра и что они могут рассказать учёным?" />

      <div className="video-options script-options">
        <div>
          <label className="fieldlabel" htmlFor="script-format">ФОРМАТ</label>
          <select id="script-format" value={format} onChange={e => setFormat(e.target.value)}>
            <option>YouTube Shorts · 9:16</option>
            <option>YouTube · 16:9</option>
            <option>Instagram Reels · 9:16</option>
            <option>TikTok · 9:16</option>
          </select>
        </div>
        <div>
          <label className="fieldlabel" htmlFor="script-duration">ДЛИТЕЛЬНОСТЬ</label>
          <select id="script-duration" value={duration} onChange={e => setDuration(e.target.value)}>
            <option>30 секунд</option>
            <option>45 секунд</option>
            <option>60 секунд</option>
            <option>90 секунд</option>
            <option>3 минуты</option>
            <option>5 минут</option>
            <option>8–10 минут</option>
          </select>
        </div>
        <div>
          <label className="fieldlabel" htmlFor="script-audience">АУДИТОРИЯ</label>
          <select id="script-audience" value={audience} onChange={e => setAudience(e.target.value)}>
            <option>Русскоязычная аудитория</option>
            <option>Англоязычная аудитория</option>
            <option>Международная аудитория</option>
          </select>
        </div>
        <div>
          <label className="fieldlabel" htmlFor="script-language">ЯЗЫК СЦЕНАРИЯ</label>
          <select id="script-language" value={language} onChange={e => setLanguage(e.target.value)}>
            <option>Русский</option>
            <option>English</option>
            <option>O‘zbek</option>
          </select>
        </div>
      </div>

      <label className="fieldlabel" htmlFor="script-tone">СТИЛЬ ПОДАЧИ</label>
      <select id="script-tone" className="script-wide-select" value={tone} onChange={e => setTone(e.target.value)}>
        <option>Научно-популярный и интригующий</option>
        <option>Документальный и серьёзный</option>
        <option>Динамичный и энергичный</option>
        <option>Атмосферный и загадочный</option>
        <option>Спокойный и образовательный</option>
      </select>

      <label className="fieldlabel" htmlFor="script-detail">ДЕТАЛИЗАЦИЯ</label>
      <select id="script-detail" className="script-wide-select" value={detail} onChange={e => setDetail(e.target.value)}>
        <option>Подробная раскадровка</option>
        <option>Только текст диктора и таймкоды</option>
        <option>Сценарий + визуальные промпты на английском</option>
      </select>

      <button className="primary video-create" onClick={generate} disabled={busy || !topic.trim()}>
        {busy ? "Пишу сценарий…" : "Создать полный сценарий →"}
      </button>
      {error && <div className="errorbox">{error}</div>}

      {result && <div className="result script-result">
        <div className="resulthead">
          <b>СЦЕНАРИЙ NEXORA</b>
          <div className="script-actions">
            <button type="button" onClick={copyResult}>Копировать</button>
            <button type="button" onClick={saveDraft}>Сохранить черновик</button>
          </div>
        </div>
        <pre>{result}</pre>
        {saved && <p className="script-saved">Черновик сохранён в истории на этом устройстве.</p>}
      </div>}

      <div className="script-history">
        <div className="calendar-list-head"><h3>История сценариев</h3><span>{history.length}/15</span></div>
        {history.length === 0 ? <div className="empty">Сохраняй готовые сценарии — они появятся здесь.</div> :
          <div className="calendar-list">{history.map(item => <article className="calendar-item" key={item.id}>
            <div className="calendar-item-main">
              <div className="calendar-item-meta"><span>{item.format}</span><span>{item.duration}</span><span>{new Date(item.createdAt).toLocaleDateString("ru-RU")}</span></div>
              <h4>{item.topic}</h4>
            </div>
            <div className="calendar-item-actions">
              <button type="button" onClick={() => openDraft(item)}>Открыть</button>
              <button type="button" onClick={() => deleteDraft(item.id)}>Удалить</button>
            </div>
          </article>)}</div>}
      </div>
      <div className="pipeline-note"><b>Редакционное правило:</b><br/>Сценарий — это черновик для производства. Перед публикацией проверь даты, цифры, научные утверждения и первоисточники. AI не заявляет о внешнем фактчекинге, если он не выполнялся.</div>
    </section>
  );
}
