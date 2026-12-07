"use client";

import { useEffect, useState } from "react";
import EditorStudio from "./EditorStudio";

const nav = [
  ["Overview", "Обзор"], ["AI Generator", "AI Generator"], ["Creator Studio", "Creator Studio"], ["Editor Studio", "AI Editor"], ["Script Studio", "Сценарии"], ["SEO Studio", "SEO Studio"], ["Research Lab", "Исследования"], ["YouTube Intelligence", "YouTube Intelligence"], ["Analytics", "Аналитика"],
  ["Projects", "Проекты"], ["Security", "Безопасность"]
];
const modes = [
  ["script", "Сценарий"], ["ideas", "Идеи"], ["research", "Исследование"],
  ["titles", "Заголовки"], ["general", "Помощник"]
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
  const [realVideoPrompt, setRealVideoPrompt] = useState("");
  const [realVideoDuration, setRealVideoDuration] = useState(5);
  const [realVideoBusy, setRealVideoBusy] = useState(false);
  const [realVideoStatus, setRealVideoStatus] = useState("");
  const [realVideoTaskId, setRealVideoTaskId] = useState("");
  const [realVideoUrl, setRealVideoUrl] = useState("");
  const [realVideoError, setRealVideoError] = useState("");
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


  async function generateRealVideo() {
    if (realVideoBusy || realVideoPrompt.trim().length < 20) return;
    setRealVideoBusy(true);
    setRealVideoError("");
    setRealVideoUrl("");
    setRealVideoTaskId("");
    setRealVideoStatus("Отправляем запрос провайдеру…");
    let taskId = "";
    try {
      const startResponse = await fetch("/api/video-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: realVideoPrompt.trim(), duration: realVideoDuration, ratio: videoFormat === "16:9" ? "1280:720" : "720:1280" })
      });
      const startData = await startResponse.json();
      if (!startResponse.ok) throw new Error(startData.error || "Не удалось начать генерацию.");
      taskId = startData.taskId;
      setRealVideoTaskId(taskId);
      setRealVideoStatus("Видео рендерится. Это может занять несколько минут…");

      for (let attempt = 0; attempt < 90; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, attempt < 5 ? 7000 : 10000));
        const pollResponse = await fetch(`/api/video-task?id=${encodeURIComponent(taskId)}`, { cache: "no-store" });
        const pollData = await pollResponse.json();
        if (!pollResponse.ok) throw new Error(pollData.error || "Не удалось проверить статус генерации.");
        const status = String(pollData.status || "").toUpperCase();
        if (status === "SUCCEEDED" || status === "COMPLETED") {
          if (!pollData.videoUrl) throw new Error("Провайдер завершил задачу, но не вернул ссылку на видео.");
          setRealVideoUrl(pollData.videoUrl);
          setRealVideoStatus("Готово — настоящее AI-видео создано.");
          return;
        }
        if (status === "FAILED" || status === "CANCELED" || status === "CANCELLED") {
          throw new Error(pollData.failure || "Генерация не удалась.");
        }
        setRealVideoStatus(status === "THROTTLED" ? "Задача ожидает свободного ресурса…" : "Видео генерируется…");
      }
      setRealVideoStatus("Генерация всё ещё выполняется. ID задачи сохранён — можно проверить позже.");
    } catch (e) {
      setRealVideoError(e.message || "Ошибка генерации видео.");
      setRealVideoStatus(taskId ? "Задача могла продолжить работу у провайдера. Не запускай её повторно сразу." : "");
    } finally {
      setRealVideoBusy(false);
    }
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

  function save() {
    if (!result) return;
    const item = {
      id: Date.now(),
      title: prompt.trim().slice(0, 58) || "Новый проект",
      prompt, text: result,
      mode, date: new Date().toLocaleString("ru-RU")
    };
    persist([item, ...projects].slice(0, 100));
    setTab("Projects");
  }

  function remove(id) { persist(projects.filter(p => p.id !== id)); }

  const visibleYtItems = ytItems.filter(item => `${item.title} ${item.summary}`.toLowerCase().includes(ytSearch.toLowerCase()));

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
        <header><div><div className="eyebrow">NEXORA / CREATIVE WORKSPACE</div><h1>{nav.find(x=>x[0]===tab)?.[1] || "Обзор"}</h1></div><div className="badge">● ЛИЧНАЯ СТУДИЯ</div></header>

        {tab==="AI Generator" && <section className="workspace video-workspace">
          <div className="eyebrow">NEXORA / REAL AI VIDEO PIPELINE</div>
          <h2>Генерация настоящего AI-видео</h2>
          <p className="muted">Здесь используется text-to-video генерация: модель создаёт движущийся видеоклип по текстовому описанию, а не слайд-шоу из статичных картинок. Один запуск создаёт отдельный клип на 5 или 10 секунд. Полный Shorts из нескольких сцен и монтажная шкала — следующий этап.</p>

          <div className="pipeline-note"><b>Перед запуском</b><br/>Для генерации нужны активный Runway API-ключ и доступные кредиты. Каждый запуск может расходовать платные кредиты провайдера. Само приложение не запускает генерацию без нажатия кнопки.</div>
          <label className="fieldlabel" htmlFor="real-video-prompt">ОПИШИ ВИДЕО</label>
          <textarea id="real-video-prompt" value={realVideoPrompt} onChange={e=>setRealVideoPrompt(e.target.value)} maxLength={1800} placeholder="Например: Cinematic documentary shot of a spacecraft approaching Europa, Jupiter enormous in the background, realistic ice surface, subtle camera push-in, physically plausible lighting, detailed science documentary style."/>
          <div className="video-options">
            <div><label className="fieldlabel" htmlFor="real-video-ratio">ФОРМАТ</label><select id="real-video-ratio" value={videoFormat} onChange={e=>setVideoFormat(e.target.value)}><option value="9:16">Вертикальный · 9:16</option><option value="16:9">Горизонтальный · 16:9</option></select></div>
            <div><label className="fieldlabel" htmlFor="real-video-duration">ДЛИТЕЛЬНОСТЬ КЛИПА</label><select id="real-video-duration" value={realVideoDuration} onChange={e=>setRealVideoDuration(Number(e.target.value))}><option value={5}>5 секунд</option><option value={10}>10 секунд</option></select></div>
          </div>
          <button className="primary video-create" disabled={realVideoBusy||realVideoPrompt.trim().length<20} onClick={generateRealVideo}>{realVideoBusy?"Генерируется настоящее видео…":"Сгенерировать AI-видео →"}</button>
          {realVideoStatus && <div className="pipeline-note"><b>Статус:</b> {realVideoStatus}{realVideoTaskId && <><br/><small>ID задачи: {realVideoTaskId}</small></>}</div>}
          {realVideoError && <div className="errorbox">{realVideoError}</div>}
          {realVideoUrl && <div className="generated-frame real-video-result"><video src={realVideoUrl} controls playsInline preload="metadata" style={{width:"100%",maxWidth:520,borderRadius:16}}/><a href={realVideoUrl} target="_blank" rel="noreferrer">Открыть / сохранить готовое видео ↗</a></div>}

          <div className="keyframe-box">
            <div className="eyebrow">AI KEYFRAME GENERATOR</div><h3>Создать изображение для будущей сцены</h3>
            <p className="muted">Изображение можно использовать как концепт или отправную точку для image-to-video. Само по себе оно не является видео.</p>
            <textarea value={visualPrompt} onChange={e=>setVisualPrompt(e.target.value)} maxLength={2048} placeholder="Опиши один кадр: объект, действие, окружение, ракурс камеры, свет и атмосферу..."/>
            <button className="primary" disabled={imageBusy||!visualPrompt.trim()} onClick={generateKeyframe}>{imageBusy?"Создаю изображение…":"Сгенерировать изображение →"}</button>
            {imageError && <div className="errorbox">{imageError}</div>}
            {generatedImage && <div className="generated-frame"><img src={generatedImage} alt="Сгенерированный визуальный кадр NEXORA"/><a href={generatedImage} download="nexora-keyframe.jpg">Сохранить изображение</a></div>}
          </div>
        </section>}


        
        {tab==="Creator Studio" && <section className="workspace video-workspace">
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


        
        {tab==="Editor Studio" && <EditorStudio/>}

        {tab==="YouTube Intelligence" && <section className="workspace intelligence-workspace">
          <div className="intel-topline"><div><div className="eyebrow">NEXORA / CREATOR INTELLIGENCE</div><h2>YouTube Intelligence</h2><p className="muted">Важные обновления платформы и инструменты для принятия решений по контенту NEXORA.</p></div><div className="intel-live"><i/> ОФИЦИАЛЬНЫЙ ИСТОЧНИК</div></div>
          <div className="intel-toolbar"><div><b className="intel-count">{ytItems.length}</b><span className="muted"> публикаций в ленте</span>{ytUpdated && <small className="intel-update">Обновлено: {ytUpdated}</small>}</div><button className="primary" onClick={refreshYouTube} disabled={ytBusy}>{ytBusy?"Загружаю…":"↻ Обновить ленту"}</button></div>
          {ytError && <div className="errorbox">{ytError}<button className="intel-retry" onClick={refreshYouTube}>Повторить</button></div>}
          <div className="intel-cards">
            <article><span className="intel-icon">◉</span><div><b>Новости YouTube</b><p>Официальные анонсы, инструменты и изменения платформы.</p><small>ИСТОЧНИК: YOUTUBE BLOG</small></div></article>
            <article><span className="intel-icon">◎</span><div><b>Мониторинг каналов</b><p>Следующий этап — подписки на RSS-ленты выбранных авторов.</p><small>ПОКА НЕ ПОДКЛЮЧЁН</small></div></article>
            <article><span className="intel-icon">↗</span><div><b>Поиск трендов</b><p>Для статистики и поиска популярных видео потребуется YouTube Data API.</p><small>ТРЕБУЕТ API</small></div></article>
          </div>
          <div className="intel-feed-head"><div><div className="eyebrow">ОФИЦИАЛЬНЫЕ ИСТОЧНИКИ</div><h3>Последние обновления</h3></div><span className="intel-source">YouTube Official Blog ↗</span></div>
          <div className="intel-controls"><input aria-label="Поиск по публикациям" value={ytSearch} onChange={e=>setYtSearch(e.target.value)} placeholder="Поиск по заголовкам и описаниям…"/><span>{visibleYtItems.length} из {ytItems.length}</span></div>
          {ytBusy && ytItems.length===0 ? <div className="intel-loading"><i/> Получаю свежие публикации…</div> : visibleYtItems.length===0 ? <div className="empty">{ytItems.length===0?"Публикации пока не загружены. Нажми «Обновить ленту» или попробуй позже.":"Ничего не найдено. Измени поисковый запрос."}</div> : <div className="intel-feed">{visibleYtItems.map((item,i)=><article className="intel-item" key={item.link||i}><div className="intel-item-meta"><span>YOUTUBE BLOG</span><small>{item.date||"Официальная публикация"}</small></div><h3><a href={item.link} target="_blank" rel="noreferrer">{item.title}</a></h3>{item.summary && <p>{item.summary}</p>}<a className="intel-read" href={item.link} target="_blank" rel="noreferrer">Читать источник ↗</a></article>)}</div>}
          <div className="intel-disclaimer"><b>Что важно знать</b><p>Эта вкладка отслеживает официальные публикации, а не внутренний алгоритм рекомендаций YouTube. Данные о просмотрах, CTR и удержании чужих каналов публично недоступны. Обновление ленты выполняется при открытии вкладки и по кнопке.</p></div>
        </section>}
        {tab==="Overview" && <>
          <section className="hero"><div className="eyebrow">CREATE · GENERATE · EDIT</div><h2>От идеи до готового<br/><span>видеопроекта.</span></h2><p>Три самостоятельных инструмента: AI Generator, Creator Studio и полноценная монтажная рабочая область.</p><button className="primary" onClick={()=>setTab("Creator Studio")}>Открыть Creator Studio →</button></section>
          <div className="cards"><article><small>00 / GENERATE</small><h3>AI Generator</h3><p>Создание настоящих AI-видеоклипов и визуальных кадров.</p><button onClick={()=>setTab("AI Generator")}>Открыть →</button></article><article><small>00 / PRODUCE</small><h3>Creator Studio</h3><p>Сценарии, раскадровки и контент-пакеты для Shorts и длинных видео.</p><button onClick={()=>setTab("Creator Studio")}>Открыть →</button></article><article><small>01 / CREATE</small><h3>Script Studio</h3><p>Сценарии, идеи, заголовки и тексты.</p><button onClick={()=>setTab("Script Studio")}>Открыть →</button></article><article><small>02 / DISCOVER</small><h3>Research Lab</h3><p>Разбор тем, фактов и исследовательских заметок.</p><button onClick={()=>setTab("Research Lab")}>Открыть →</button></article><article><small>03 / ORGANIZE</small><h3>Projects</h3><p>Сохранённые материалы на этом устройстве.</p><button onClick={()=>setTab("Projects")}>Открыть →</button></article></div>
        </>}

        {(tab==="Script Studio" || tab==="Research Lab") && <section className="workspace">
          <div className="eyebrow">AI GENERATION</div><h2>{tab==="Research Lab"?"Исследуй тему":"Создай материал"}</h2>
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

        {tab==="Projects" && <section className="workspace"><div className="eyebrow">LOCAL LIBRARY</div><h2>Твои проекты</h2><p className="muted">Сейчас материалы сохраняются только в этом браузере и на этом устройстве.</p>{!ready?<p>Загрузка…</p>:projects.length===0?<div className="empty">Пока нет сохранённых проектов. Создай материал в студии и нажми «Сохранить».</div>:projects.map(p=><article className="project" key={p.id}><div><small>{p.date} · {p.mode}</small><h3>{p.title}</h3><p>{p.text.slice(0,180)}{p.text.length>180?"…":""}</p></div><button onClick={()=>{setPrompt(p.prompt);setResult(p.text);setMode(p.mode);setTab(p.mode==="video"?"Video Studio":"Script Studio");}}>Открыть</button><button className="danger" onClick={()=>remove(p.id)}>Удалить</button></article>)}</section>}

        {tab==="Security" && <section className="workspace"><div className="eyebrow">SECURITY STATUS</div><h2>Безопасность</h2><div className="securityrow"><span>API-ключи</span><b>Хранятся на сервере через переменные Vercel</b></div><div className="securityrow"><span>Проверка запросов</span><b>Origin, размер тела, лимит запросов</b></div><div className="securityrow"><span>HTTP-заголовки</span><b>Базовые защитные заголовки включены</b></div><div className="securityrow"><span>Облачная авторизация</span><b className="warn">Ещё не реализована</b></div><div className="securityrow"><span>Облачная база данных</span><b className="warn">Ещё не подключена</b></div><div className="securityrow"><span>Резервное копирование</span><b className="warn">Не настроено</b></div><p className="muted">Не сохраняй пароли, API-ключи или личные секреты в проектах.</p></section>}
        <footer>NEXORA AI STUDIO <span>BUILDING THE NEXT IDEA</span></footer>
      </main>
    </div>
  );
}
