"use client";

import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "nx-calendar-v1";
const STATUSES = ["Идея", "Сценарий", "В производстве", "Готово", "Опубликовано"];

function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function ContentCalendar() {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(localToday);
  const [platform, setPlatform] = useState("YouTube Shorts");
  const [note, setNote] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) setItems(saved);
    } catch {
      setItems([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch {}
    }
  }, [items, ready]);

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => a.date.localeCompare(b.date) || b.createdAt - a.createdAt),
    [items]
  );
  const published = items.filter(item => item.status === "Опубликовано").length;
  const inProgress = items.filter(item => ["Сценарий", "В производстве", "Готово"].includes(item.status)).length;

  function addItem(event) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !date) return;
    setItems(current => [{
      id: globalThis.crypto?.randomUUID?.() || String(Date.now()),
      title: cleanTitle,
      date,
      platform,
      note: note.trim(),
      status: "Идея",
      createdAt: Date.now()
    }, ...current]);
    setTitle("");
    setNote("");
  }

  function changeStatus(id, status) {
    setItems(current => current.map(item => item.id === id ? { ...item, status } : item));
  }

  function removeItem(id) {
    setItems(current => current.filter(item => item.id !== id));
  }

  return (
    <section className="workspace intelligence-workspace calendar-workspace">
      <div className="eyebrow">NEXORA / CREATOR PLANNING</div>
      <h2>Календарь публикаций</h2>
      <p className="muted">Планируй ролики, следи за подготовкой и отмечай публикации. Записи хранятся локально в этом браузере — автоматической публикации здесь нет.</p>

      <div className="calendar-stats">
        <article><b>{items.length}</b><span>Всего материалов</span></article>
        <article><b>{inProgress}</b><span>В работе</span></article>
        <article><b>{published}</b><span>Опубликовано</span></article>
      </div>

      <form className="calendar-form" onSubmit={addItem}>
        <h3>Добавить публикацию</h3>
        <label className="fieldlabel" htmlFor="calendar-title">НАЗВАНИЕ РОЛИКА</label>
        <input id="calendar-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={120} required placeholder="Например: Что скрывается подо льдом Антарктиды?" />
        <div className="video-options">
          <div>
            <label className="fieldlabel" htmlFor="calendar-date">ДАТА ПУБЛИКАЦИИ</label>
            <input id="calendar-date" type="date" value={date} onChange={event => setDate(event.target.value)} required />
          </div>
          <div>
            <label className="fieldlabel" htmlFor="calendar-platform">ПЛАТФОРМА</label>
            <select id="calendar-platform" value={platform} onChange={event => setPlatform(event.target.value)}>
              <option>YouTube Shorts</option>
              <option>YouTube</option>
              <option>Instagram Reels</option>
              <option>TikTok</option>
            </select>
          </div>
        </div>
        <label className="fieldlabel" htmlFor="calendar-note">ЗАМЕТКА (НЕОБЯЗАТЕЛЬНО)</label>
        <textarea id="calendar-note" className="calendar-note" value={note} onChange={event => setNote(event.target.value)} maxLength={500} placeholder="Ключевая мысль, ссылка на сценарий или напоминание..." />
        <button className="primary" type="submit" disabled={!title.trim() || !date}>Добавить в календарь +</button>
      </form>

      <div className="calendar-list-head">
        <h3>План публикаций</h3>
        <span>{items.length} записей</span>
      </div>
      {!ready ? <div className="empty">Загрузка календаря…</div> : sortedItems.length === 0 ? (
        <div className="empty">Пока нет запланированных роликов. Добавь первую публикацию выше.</div>
      ) : (
        <div className="calendar-list">
          {sortedItems.map(item => (
            <article className="calendar-item" key={item.id}>
              <div className="calendar-item-main">
                <div className="calendar-item-meta"><span>{item.date}</span><span>{item.platform}</span></div>
                <h4>{item.title}</h4>
                {item.note && <p>{item.note}</p>}
              </div>
              <div className="calendar-item-actions">
                <select aria-label={`Статус: ${item.title}`} value={item.status} onChange={event => changeStatus(item.id, event.target.value)}>
                  {STATUSES.map(status => <option key={status}>{status}</option>)}
                </select>
                <button type="button" className="danger" onClick={() => removeItem(item.id)} aria-label={`Удалить: ${item.title}`}>Удалить</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
