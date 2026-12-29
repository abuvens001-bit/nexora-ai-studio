"use client";

import { useEffect, useState } from "react";
import ContentCalendar from "./components/content-calendar";
import HookLab from "./components/hook-lab";
import ScriptStudio from "./components/script-studio";
import ProductionBoard from "./components/production-board";
import ContentRemixer from "./components/content-remixer";

const nav = [
  ["Overview", "Обзор"], ["Video Studio", "Video Studio"], ["Script Studio", "Сценарии"], ["SEO Studio", "SEO Studio"], ["Research Lab", "Исследования"], ["YouTube Intelligence", "YouTube Intelligence"], ["Analytics", "Аналитика"],
  ["Projects", "Проекты"], ["Content Calendar", "Календарь"], ["Hook Lab", "Хуки"], ["Production Board", "Производство"], ["Copy & Remake", "Copy & Remake Content"], ["Security", "Безопасность"]
];
const modes = [
  ["script", "Сценарий"], ["ideas", "Идеи"], ["research", "Исследование"],
  ["titles", "Заголовки"], ["factcheck", "Проверка фактов"], ["general", "Помощник"]
];

export default function Home() {
  const [tab, setTab] = useState("Overview");
  const [mode, setMode] = useState("script");
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);
  const [ready, setReady] = useState(false);
  const [videoTopic, setVideoTopic] = useState("");
  const [videoFormat, setVideoFormat] = useState("9:16");
  const [videoLength, setVideoLength] = useState("45–60 секунд");
  const [visualPrompt, setVisualPrompt] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  const [generatedImage, setGeneratedImage] = useState("");
  const [ytItems, setYtItems] = useState([]);
  const [ytBusy, setYtBusy] = useState(false);
  const [ytError, setYtError] = useState("");
  const [ytUpdated, setYtUpdated] = useState("");
  const [ytChannel, setYtChannel] = useState("");
  const [ytSearch, setYtSearch] = useState("");
  const [ytCategory, setYtCategory] = useState("Все");
  const [channelIdInput, setChannelIdInput] = useState("");
  const [trackedChannels, setTrackedChannels] = useState([]);
  const [channelVideos, setChannelVideos] = useState([]);
  const [channelBusy, setChannelBusy] = useState(false);
  const [channelError, setChannelError] = useState("");
  const [radarBusy, setRadarBusy] = useState(false);
  const [seoTopic, setSeoTopic] = useState("");
  const [seoAudience, setSeoAudience] = useState("Русскоязычная аудитория");
  const [seoFormat, setSeoFormat] = useState("YouTube Shorts");

  useEffect(() => {
    try { setProjects(JSON.parse(localStorage.getItem("nx-projects") || "[]")); } catch {}
    setReady(true);
  }, []);

  function persist(items) {
    setProjects(items);
    try { localStorage.setItem("nx-projects", JSON.stringify(items)); } catch {}
  }

  async function generate(requestMode = mode, requestPrompt = prompt) {
    if (!requestPrompt.trim() || busy) return;
    setBusy(true); setError(""); setResult("");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: requestMode, prompt: requestPrompt })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Ошибка генерации.");
      setResult(data.text);
    } catch (e) {
      setError(e.message || "Не удалось выполнить запрос.");
    } finally { setBusy(false); }
  }

  async function generateKeyframe() {
    if (!visualPrompt.trim() || imageBusy) return;
    setImageBusy(true); setImageError(""); setGeneratedImage("");
    try {
      const response = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: visualPrompt }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось создать изображение.");
      setGeneratedImage(data.image);
    } catch (e) { setImageError(e.message || "Ошибка генерации изображения."); }
    finally { setImageBusy(false); }
  }

  function save(overrides = {}) {
    if (!result) return;
    const savedPrompt = overrides.prompt ?? prompt;
    const savedMode = overrides.mode ?? mode;
    const item = {
      id: Date.now(),
      title: overrides.title || savedPrompt.trim().slice(0, 58) || "Новый проект",
      prompt: savedPrompt, text: result,
      mode: savedMode, date: new Date().toLocaleString("ru-RU")
    };
    persist([item, ...projects].slice(0, 100));
    setTab("Projects");
  }

  function remove(id) { persist(projects.filter(p => p.id !== id)); }

  const visibleYtItems = ytItems.filter(item => `${item.title} ${item.summary}`.toLowerCase().includes(ytSearch.toLowerCase()));

  useEffect(() => {
    try { setTrackedChannels(JSON.parse(localStorage.getItem("nx-yt-channels") || "[]")); } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem("nx-yt-channels", JSON.stringify(trackedChannels)); } catch {}
  }, [trackedChannels]);

  async function refreshChannels(ids = trackedChannels) {
    if (!ids.length || channelBusy) return;
    setChannelBusy(true); setChannelError("");
    try {
      const response = await fetch("/api/youtube-channels", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelIds: ids })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось загрузить каналы.");
      setChannelVideos(data.items || []);
    } catch (e) { setChannelError(e.message || "Ошибка загрузки каналов."); }
    finally { setChannelBusy(false); }
  }

  function addTrackedChannel() {
    const id = channelIdInput.trim();
    if (!/^UC[A-Za-z0-9_-]{22}$/.test(id)) {
      setChannelError("Вставь корректный YouTube Channel ID: он начинается с UC и содержит 24 символа.");
      return;
    }
    if (trackedChannels.includes(id)) { setChannelError("Этот канал уже добавлен."); return; }
    if (trackedChannels.length >= 8) { setChannelError("Можно отслеживать не более 8 каналов."); return; }
    const next = [...trackedChannels, id];
    setTrackedChannels(next); setChannelIdInput(""); setChannelError("");
    refreshChannels(next);
  }

  async function generateTopicRadar() {
    if (radarBusy) return;
    setRadarBusy(true); setError(""); setResult("");
    const request = "Подготовь радар из 10 перспективных идей YouTube Shorts для научно-популярного канала NEXORA (космос, наука, технологии, история и загадки). Для каждой: тема, честный хук, почему зрителю может быть интересно, план из 3 пунктов и какие факты/первоисточники проверить. Не утверждай, что это реальные текущие тренды или что у тебя есть статистика просмотров. Отметь идеи как редакционные гипотезы.";
    try {
      const response = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "ideas", prompt: request }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось создать радар.");
      setResult(data.text);
    } catch (e) { setError(e.message || "Ошибка создания радара."); }
    finally { setRadarBusy(false); }
  }

  useEffect(() => { if (tab === "YouTube Intelligence" && ytItems.length === 0 && !ytBusy && !ytError) refreshYouTube(); }, [tab]);

  async function refreshYouTube() {
    if (ytBusy) return;
    setYtBusy(true); setYtError("");
    try {
      const response = await fetch("/api/youtube-intelligence", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось обновить ленту.");
      setYtItems(data.items || []); setYtUpdated(new Date().toLocaleString("ru-RU"));
    } catch (e) { setYtError(e.message || "Ошибка обновления."); }
    finally { setYtBusy(false); }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brandmark">N</div><div><b>NEXORA</b><small>AI STUDIO</small></div></div>
        <div className="eyebrow">WORKSPACE</div>
        {nav.map(([key,label]) => <button key={key} className={tab===key?"nav active":"nav"} onClick={()=>setTab(key)}>{label}</button>)}
        <div className="sidefoot"><span className="statusdot"/> AI WORKSPACE <small>Personal studio</small></div>
      </aside>
      <main className="main">
        <header><div><div className="eyebrow">NEXORA / WORKSPACE</div><h1>{nav.find(x=>x[0]===tab)?.[1] || "Обзор"}</h1></div><div className="badge">● ЛИЧНАЯ СТУДИЯ</div></header>

        {tab==="Video Studio" && <section className="workspace video-workspace">
          <div className="eyebrow">NEXORA / AI VIDEO PIPELINE</div><h2>Создай YouTube Shorts</h2>
          <p className="muted">Подготовь понятное техническое задание для человека, который будет собирать ролик: сценарий, таймкоды, кадры, текст на экране, звук и монтаж. Автоматическую сборку видео пока не запускаем.</p>
          <label className="fieldlabel" htmlFor="video-topic">ТЕМА ВИДЕО</label>
          <textarea id="video-topic" value={videoTopic} onChange={e=>setVideoTopic(e.target.value)} maxLength={5000} placeholder="Например: Что скрывается под ледяной поверхностью Европы — спутника Юпитера?"/>
          <div className="video-options"><div><label className="fieldlabel">ФОРМАТ</label><select value={videoFormat} onChange={e=>setVideoFormat(e.target.value)}><option value="9:16">YouTube Shorts · 9:16</option><option value="16:9">Обычное видео · 16:9</option></select></div><div><label className="fieldlabel">ДЛИТЕЛЬНОСТЬ</label><select value={videoLength} onChange={e=>setVideoLength(e.target.value)}><option>30 секунд</option><option>45–60 секунд</option><option>до 90 секунд</option></select></div></div>
          <button className="primary video-create" disabled={busy||!videoTopic.trim()} onClick={()=>{const request=`Создай подробное, готовое к ручному производству техническое задание для автора/монтажёра NEXORA YouTube Shorts. Тема: ${videoTopic}. Формат кадра: ${videoFormat}. Длительность: ${videoLength}. Цель — удержать внимание и побудить зрителя подписаться или оставить осмысленный комментарий, без манипуляций и ложного кликбейта. Дай: сильный хук в первые 1–2 секунды; полный естественный текст диктора; покадровую раскадровку с таймкодами; что именно должен сделать человек при создании каждого кадра; экранные надписи; англоязычные промпты для визуалов; ракурс и движение камеры; музыку и звуковые эффекты; монтажные указания; финальный призыв к действию; список фактов и источников, которые нужно проверить перед публикацией. Не генерируй видео автоматически и не утверждай, что медиа уже созданы. Не выдумывай факты.`;setPrompt(request);generate("video",request);}}> {busy?"Создаю план…":"Создать сценарий и раскадровку →"} </button>
          {error && <div className="errorbox">{error}</div>}
          {result && <div className="result"><div className="resulthead"><b>VIDEO BLUEPRINT</b><button onClick={save}>Сохранить проект</button></div><pre>{result}</pre><button onClick={()=>navigator.clipboard?.writeText(result)}>Копировать раскадровку</button></div>}
          <div className="keyframe-box"><div className="eyebrow">AI KEYFRAME GENERATOR</div><h3>Создать визуальный кадр</h3><p className="muted">FLUX.1 schnell · Cloudflare Workers AI. Бесплатный дневной лимит аккаунта Cloudflare ограничен.</p>
            <textarea value={visualPrompt} onChange={e=>setVisualPrompt(e.target.value)} maxLength={2048} placeholder="Опиши один кадр: объект, действие, окружение, ракурс камеры, свет и атмосферу..."/>
            <button className="primary" disabled={imageBusy||!visualPrompt.trim()} onClick={generateKeyframe}>{imageBusy?"Создаю изображение…":"Сгенерировать кадр →"}</button>
            {imageError && <div className="errorbox">{imageError}</div>}
            {generatedImage && <div className="generated-frame"><img src={generatedImage} alt="Сгенерированный визуальный кадр NEXORA"/><a href={generatedImage} download="nexora-keyframe.jpg">Сохранить изображение</a></div>}
          </div>
        </section>}


        {tab==="YouTube Intelligence" && <section className="workspace intelligence-workspace">
          <div className="intel-topline"><div><div className="eyebrow">NEXORA / CREATOR INTELLIGENCE</div><h2>YouTube Intelligence</h2><p className="muted">Важные обновления платформы и инструменты для принятия решений по контенту NEXORA.</p></div><div className="intel-live"><i/> ОФИЦИАЛЬНЫЙ ИСТОЧНИК</div></div>
          <div className="intel-toolbar"><div><b className="intel-count">{ytItems.length}</b><span className="muted"> публикаций в ленте</span>{ytUpdated && <small className="intel-update">Обновлено: {ytUpdated}</small>}</div><button className="primary" onClick={refreshYouTube} disabled={ytBusy}>{ytBusy?"Загружаю…":"↻ Обновить ленту"}</button></div>
          {ytError && <div className="errorbox">{ytError}<button className="intel-retry" onClick={refreshYouTube}>Повторить</button></div>}
          <div className="intel-cards">
            <article><span className="intel-icon">◉</span><div><b>Новости YouTube</b><p>Официальные анонсы, инструменты и изменения платформы.</p><small>ИСТОЧНИК: YOUTUBE BLOG</small></div></article>
            <article><span className="intel-icon">◎</span><div><b>Мониторинг каналов</b><p>Последние публичные видео из RSS-лент до 8 выбранных каналов.</p><small>PUBLIC YOUTUBE RSS</small></div></article>
            <article><span className="intel-icon">↗</span><div><b>Радар идей</b><p>AI-гипотезы для новых Shorts; это не статистика текущих трендов.</p><small>AI EDITORIAL IDEAS</small></div></article>
          </div>
          <div className="intel-feed-head"><div><div className="eyebrow">ОФИЦИАЛЬНЫЕ ИСТОЧНИКИ</div><h3>Последние обновления</h3></div><span className="intel-source">YouTube Official Blog ↗</span></div>
          <div className="intel-controls"><input aria-label="Поиск по публикациям" value={ytSearch} onChange={e=>setYtSearch(e.target.value)} placeholder="Поиск по заголовкам и описаниям…"/><span>{visibleYtItems.length} из {ytItems.length}</span></div>
          {ytBusy && ytItems.length===0 ? <div className="intel-loading"><i/> Получаю свежие публикации…</div> : visibleYtItems.length===0 ? <div className="empty">{ytItems.length===0?"Публикации пока не загружены. Нажми «Обновить ленту» или попробуй позже.":"Ничего не найдено. Измени поисковый запрос."}</div> : <div className="intel-feed">{visibleYtItems.map((item,i)=><article className="intel-item" key={item.link||i}><div className="intel-item-meta"><span>YOUTUBE BLOG</span><small>{item.date||"Официальная публикация"}</small></div><h3><a href={item.link} target="_blank" rel="noreferrer">{item.title}</a></h3>{item.summary && <p>{item.summary}</p>}<a className="intel-read" href={item.link} target="_blank" rel="noreferrer">Читать источник ↗</a></article>)}</div>}
          <div className="intel-feed-head"><div><div className="eyebrow">CHANNEL WATCHLIST</div><h3>Мониторинг выбранных каналов</h3></div></div>
          <p className="muted">Добавь до 8 Channel ID. Последние публичные видео загружаются из официальных YouTube RSS-лент. Список хранится в этом браузере.</p>
          <div className="intel-controls">
            <input aria-label="YouTube Channel ID" value={channelIdInput} onChange={e=>setChannelIdInput(e.target.value)} placeholder="UC… — YouTube Channel ID"/>
            <button className="primary" onClick={addTrackedChannel} disabled={!channelIdInput.trim()}>Добавить канал</button>
          </div>
          {trackedChannels.length>0 && <div className="tracked-channels">{trackedChannels.map(id=><span className="tracked-channel" key={id}>{id}<button aria-label={"Удалить "+id} onClick={()=>{const next=trackedChannels.filter(x=>x!==id);setTrackedChannels(next);if(next.length)refreshChannels(next);else setChannelVideos([]);}}>×</button></span>)}</div>}
          <div className="intel-toolbar"><span className="muted">{channelVideos.length} видео из отслеживаемых каналов</span><button onClick={()=>refreshChannels()} disabled={channelBusy||trackedChannels.length===0}>{channelBusy?"Загружаю…":"↻ Обновить каналы"}</button></div>
          {channelError && <div className="errorbox">{channelError}</div>}
          {channelBusy && channelVideos.length===0 ? <div className="intel-loading">Загружаю видео каналов…</div> : channelVideos.length===0 ? <div className="empty">Добавь Channel ID, чтобы увидеть последние видео.</div> : <div className="intel-feed">{channelVideos.map((item,i)=><article className="intel-item" key={item.videoId||i}><div className="intel-item-meta"><span>{item.channelTitle}</span><small>{item.published||""}</small></div><h3><a href={item.link} target="_blank" rel="noreferrer">{item.title}</a></h3><a className="intel-read" href={item.link} target="_blank" rel="noreferrer">Открыть видео ↗</a></article>)}</div>}
          <div className="intel-feed-head"><div><div className="eyebrow">EDITORIAL RADAR</div><h3>Радар идей для NEXORA</h3></div></div>
          <p className="muted">AI предлагает темы для дальнейшей проверки. Это не live-тренды и не статистика YouTube.</p>
          <button className="primary" onClick={generateTopicRadar} disabled={radarBusy}>{radarBusy?"Подбираю идеи…":"Сформировать радар идей →"}</button>
          {error && <div className="errorbox">{error}</div>}
          {result && <div className="result"><div className="resulthead"><b>EDITORIAL RADAR</b><button onClick={()=>navigator.clipboard?.writeText(result)}>Копировать</button></div><pre>{result}</pre><button onClick={()=>save({title:"Радар идей NEXORA",prompt:"AI-радар идей для YouTube Shorts канала NEXORA",mode:"ideas"})}>Сохранить в проекты</button></div>}
          <div className="intel-disclaimer"><b>Что важно знать</b><p>Эта вкладка отслеживает официальные публикации, а не внутренний алгоритм рекомендаций YouTube. Данные о просмотрах, CTR и удержании чужих каналов публично недоступны. Обновление ленты выполняется при открытии вкладки и по кнопке.</p></div>
        </section>}
        {tab==="Overview" && <>
          <section className="hero"><div className="eyebrow">CREATE · EXPLORE · BUILD</div><h2>Идеи превращаются<br/><span>в открытия.</span></h2><p>Твоя рабочая среда для контента NEXORA: сценарии, исследования и творческие проекты.</p><button className="primary" onClick={()=>setTab("Video Studio")}>Открыть Video Studio →</button></section>
          <div className="cards"><article><small>00 / PRODUCE</small><h3>Video Studio</h3><p>Сценарии и подробные задания для создания Shorts.</p><button onClick={()=>setTab("Video Studio")}>Открыть →</button></article><article><small>01 / CREATE</small><h3>Script Studio</h3><p>Сценарии, идеи, заголовки и тексты.</p><button onClick={()=>setTab("Script Studio")}>Открыть →</button></article><article><small>02 / DISCOVER</small><h3>Research Lab</h3><p>Разбор тем, фактов и исследовательских заметок.</p><button onClick={()=>setTab("Research Lab")}>Открыть →</button></article><article><small>03 / ORGANIZE</small><h3>Projects</h3><p>Сохранённые материалы на этом устройстве.</p><button onClick={()=>setTab("Projects")}>Открыть →</button></article></div>
        </>}

        {tab==="Research Lab" && <section className="workspace">
          <div className="eyebrow">AI GENERATION</div><h2>{tab==="Research Lab"?"Исследуй тему":"Создай материал"}</h2>{tab==="Research Lab" && <div className="pipeline-note"><b>Исследовательский режим NEXORA</b><br/>Для проверки конкретных утверждений выбери «Проверка фактов» и вставь исходный текст вместе с материалами или выдержками из источников. Без предоставленных источников ИИ не сможет подтвердить факты и не будет имитировать фактчекинг.</div>}
          <label className="fieldlabel">РЕЖИМ РАБОТЫ</label><div className="modegrid">{modes.map(([key,label])=><button key={key} className={mode===key?"mode selected":"mode"} onClick={()=>setMode(key)}>{label}</button>)}</div>
          <label className="fieldlabel" htmlFor="prompt">ТВОЙ ЗАПРОС</label><textarea id="prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={8000} placeholder="Например: создай сценарий YouTube Shorts на 45 секунд о необычном открытии в космосе..."/>
          <div className="actions"><small>{prompt.length}/8000</small><button className="primary" disabled={busy||!prompt.trim()} onClick={() => generate()}>{busy?"Генерирую…":"Сгенерировать →"}</button></div>
          {error && <div className="errorbox">{error}</div>}
          {result && <div className="result"><div className="resulthead"><b>РЕЗУЛЬТАТ</b><button onClick={save}>Сохранить в проекты</button></div><pre>{result}</pre><button onClick={()=>navigator.clipboard?.writeText(result)}>Копировать текст</button></div>}
        </section>}

        {tab==="SEO Studio" && <section className="workspace intelligence-workspace">
          <div className="eyebrow">NEXORA / SEARCH OPTIMIZATION</div><h2>YouTube SEO Studio</h2>
          <p className="muted">Подготовка публикации: варианты заголовков, описание, ключевые фразы, хештеги и проверка соответствия теме. Это AI-рекомендации, а не официальные показатели поискового спроса.</p>
          <label className="fieldlabel" htmlFor="seo-topic">ТЕМА И СОДЕРЖАНИЕ ВИДЕО</label>
          <textarea id="seo-topic" value={seoTopic} onChange={e=>setSeoTopic(e.target.value)} maxLength={4000} placeholder="Опиши, о чём ролик, какие факты в нём раскрываются и чем он полезен зрителю."/>
          <div className="video-options">
            <div><label className="fieldlabel" htmlFor="seo-format">ФОРМАТ</label><select id="seo-format" value={seoFormat} onChange={e=>setSeoFormat(e.target.value)}><option>YouTube Shorts</option><option>Длинное видео</option></select></div>
            <div><label className="fieldlabel" htmlFor="seo-audience">АУДИТОРИЯ</label><select id="seo-audience" value={seoAudience} onChange={e=>setSeoAudience(e.target.value)}><option>Русскоязычная аудитория</option><option>Англоязычная аудитория</option><option>Международная аудитория</option></select></div>
          </div>
          <button className="primary video-create" disabled={busy||!seoTopic.trim()} onClick={()=>{const request=`Подготовь полный YouTube SEO-пакет для канала NEXORA. Формат: ${seoFormat}. Целевая аудитория: ${seoAudience}. Содержание ролика: ${seoTopic}. Верни: 5 честных заголовков до 100 символов; выбери лучший и объясни почему; описание; 10–15 релевантных ключевых фраз; 3–5 хештегов; закреплённый комментарий; список слов, которые не следует использовать, если они не соответствуют ролику. Не обещай гарантированные просмотры и не выдумывай объёмы поиска или конкуренцию. Учитывай, что теги имеют ограниченное влияние и не заменяют качество содержания.`;setPrompt(request);generate("seo",request);}}> {busy?"Готовлю SEO-пакет…":"Создать SEO-пакет →"} </button>
          {error && <div className="errorbox">{error}</div>}
          {result && <div className="result"><div className="resulthead"><b>SEO PACKAGE</b><button onClick={save}>Сохранить проект</button></div><pre>{result}</pre><button onClick={()=>navigator.clipboard?.writeText(result)}>Копировать SEO-пакет</button></div>}
        </section>}

        {tab==="Analytics" && <section className="workspace intelligence-workspace">
          <div className="eyebrow">NEXORA / CREATOR ANALYTICS</div><h2>Аналитика проектов</h2>
          <p className="muted">Пока это аналитика материалов, сохранённых в этом браузере. Статистика просмотров, удержания и подписчиков появится после подключения канала через официальный YouTube OAuth и YouTube Analytics API.</p>
          <div className="intel-grid">
            <article><b>{projects.length}</b><p>Сохранённых проектов на этом устройстве</p></article>
            <article><b>{projects.filter(x=>x.mode==="video").length}</b><p>Планов видео</p></article>
            <article><b>{projects.filter(x=>x.mode==="seo").length}</b><p>SEO-пакетов</p></article>
          </div>
          <div className="pipeline-note"><b>Подключение YouTube ещё не настроено.</b><br/>Не показываем вымышленные просмотры, CTR или удержание. Для реальной аналитики нужно настроить OAuth-приложение Google, разрешения канала, серверное хранение токенов и API-запросы.</div>
          <h3 className="intel-heading">Последние сохранённые материалы</h3>
          {projects.length===0?<div className="empty">Сначала сохрани сценарий или SEO-пакет — здесь появится сводка по проектам.</div>:projects.slice(0,8).map(item=><article className="intel-item" key={item.id}><small>{item.date} · {item.mode}</small><h3>{item.title}</h3><p>{(item.text||"").slice(0,180)}</p></article>)}
        </section>}

        {tab==="Script Studio" && <ScriptStudio />}

        {tab==="Production Board" && <ProductionBoard />}

        {tab==="Copy & Remake" && <ContentRemixer />}

        {tab==="Content Calendar" && <ContentCalendar />}

        {tab==="Hook Lab" && <HookLab />}

        {tab==="Projects" && <section className="workspace"><div className="eyebrow">LOCAL LIBRARY</div><h2>Твои проекты</h2><p className="muted">Сейчас материалы сохраняются только в этом браузере и на этом устройстве.</p>{!ready?<p>Загрузка…</p>:projects.length===0?<div className="empty">Пока нет сохранённых проектов. Создай материал в студии и нажми «Сохранить».</div>:projects.map(p=><article className="project" key={p.id}><div><small>{p.date} · {p.mode}</small><h3>{p.title}</h3><p>{p.text.slice(0,180)}{p.text.length>180?"…":""}</p></div><button onClick={()=>{setPrompt(p.prompt);setResult(p.text);setMode(p.mode);setTab(p.mode==="video"?"Video Studio":"Script Studio");}}>Открыть</button><button className="danger" onClick={()=>remove(p.id)}>Удалить</button></article>)}</section>}

        {tab==="Security" && <section className="workspace"><div className="eyebrow">SECURITY STATUS</div><h2>Безопасность</h2><div className="securityrow"><span>API-ключи</span><b>Хранятся на сервере через переменные Vercel</b></div><div className="securityrow"><span>Проверка запросов</span><b>Origin, размер тела, лимит запросов</b></div><div className="securityrow"><span>HTTP-заголовки</span><b>Базовые защитные заголовки включены</b></div><div className="securityrow"><span>Облачная авторизация</span><b className="warn">Ещё не реализована</b></div><div className="securityrow"><span>Облачная база данных</span><b className="warn">Ещё не подключена</b></div><div className="securityrow"><span>Резервное копирование</span><b className="warn">Не настроено</b></div><p className="muted">Не сохраняй пароли, API-ключи или личные секреты в проектах.</p></section>}
        <footer>NEXORA AI STUDIO <span>BUILDING THE NEXT IDEA</span></footer>
      </main>
    </div>
  );
}
