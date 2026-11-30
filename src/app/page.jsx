"use client";

import { useEffect, useState } from "react";

const nav = [
  ["Overview", "Обзор"], ["Video Studio", "Video Studio"], ["Script Studio", "Сценарии"], ["Research Lab", "Исследования"],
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
  const [ready, setReady] = useState(false);\n  const [videoTopic, setVideoTopic] = useState("");\n  const [videoFormat, setVideoFormat] = useState("16:9");\n  const [videoLength, setVideoLength] = useState("3 минуты");\n  const [visualPrompt, setVisualPrompt] = useState("");\n  const [imageBusy, setImageBusy] = useState(false);\n  const [imageError, setImageError] = useState("");\n  const [generatedImage, setGeneratedImage] = useState("");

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

  async function generateKeyframe() {\n    if (!visualPrompt.trim() || imageBusy) return;\n    setImageBusy(true); setImageError(""); setGeneratedImage("");\n    try {\n      const response = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: visualPrompt }) });\n      const data = await response.json();\n      if (!response.ok) throw new Error(data.error || "Не удалось создать изображение.");\n      setGeneratedImage(data.image);\n    } catch (e) { setImageError(e.message || "Ошибка генерации изображения."); }\n    finally { setImageBusy(false); }\n  }\n\n  function save() {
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
          <div className="eyebrow">NEXORA / AI VIDEO PIPELINE</div><h2>Создай видеопроект</h2>
          <p className="muted">Собери сценарий, раскадровку и визуальные кадры. Генерация изображений работает через Cloudflare Workers AI; генерация полноценных видеоклипов пока не подключена.</p>
          <label className="fieldlabel" htmlFor="video-topic">ТЕМА ВИДЕО</label>
          <textarea id="video-topic" value={videoTopic} onChange={e=>setVideoTopic(e.target.value)} maxLength={5000} placeholder="Например: Что скрывается под ледяной поверхностью Европы — спутника Юпитера?"/>
          <div className="video-options"><div><label className="fieldlabel">ФОРМАТ</label><select value={videoFormat} onChange={e=>setVideoFormat(e.target.value)}><option value="16:9">YouTube · 16:9</option><option value="9:16">Shorts · 9:16</option></select></div><div><label className="fieldlabel">ДЛИТЕЛЬНОСТЬ</label><select value={videoLength} onChange={e=>setVideoLength(e.target.value)}><option>30–60 секунд</option><option>90 секунд</option><option>3 минуты</option><option>5 минут</option><option>8–10 минут</option></select></div></div>
          <button className="primary video-create" disabled={busy||!videoTopic.trim()} onClick={()=>{const request=`Создай production-ready видеопроект NEXORA. Тема: ${videoTopic}. Формат кадра: ${videoFormat}. Длительность: ${videoLength}. Составь сценарий диктора, сцены с таймкодами, экранный текст, подробные англоязычные промпты для каждого кадра, ракурсы, движение камеры, свет, переходы, звук и монтажный план. Не выдумывай факты.`;setPrompt(request);generate("video",request);}}> {busy?"Создаю план…":"Создать сценарий и раскадровку →"} </button>
          {error && <div className="errorbox">{error}</div>}
          {result && <div className="result"><div className="resulthead"><b>VIDEO BLUEPRINT</b><button onClick={save}>Сохранить проект</button></div><pre>{result}</pre><button onClick={()=>navigator.clipboard?.writeText(result)}>Копировать раскадровку</button></div>}
          <div className="keyframe-box"><div className="eyebrow">AI KEYFRAME GENERATOR</div><h3>Создать визуальный кадр</h3><p className="muted">FLUX.1 schnell · Cloudflare Workers AI. Бесплатный дневной лимит аккаунта Cloudflare ограничен.</p>
            <textarea value={visualPrompt} onChange={e=>setVisualPrompt(e.target.value)} maxLength={2048} placeholder="Опиши один кадр: объект, действие, окружение, ракурс камеры, свет и атмосферу..."/>
            <button className="primary" disabled={imageBusy||!visualPrompt.trim()} onClick={generateKeyframe}>{imageBusy?"Создаю изображение…":"Сгенерировать кадр →"}</button>
            {imageError && <div className="errorbox">{imageError}</div>}
            {generatedImage && <div className="generated-frame"><img src={generatedImage} alt="Сгенерированный визуальный кадр NEXORA"/><a href={generatedImage} download="nexora-keyframe.jpg">Сохранить изображение</a></div>}
          </div>
        </section>}

        {tab==="Overview" && <>
          <section className="hero"><div className="eyebrow">CREATE · EXPLORE · BUILD</div><h2>Идеи превращаются<br/><span>в открытия.</span></h2><p>Твоя рабочая среда для контента NEXORA: сценарии, исследования и творческие проекты.</p><button className="primary" onClick={()=>setTab("Video Studio")}>Открыть Video Studio →</button></section>
          <div className="cards"><article><small>00 / PRODUCE</small><h3>Video Studio</h3><p>Сценарии, раскадровки и AI-визуальные кадры.</p><button onClick={()=>setTab("Video Studio")}>Открыть →</button></article><article><small>01 / CREATE</small><h3>Script Studio</h3><p>Сценарии, идеи, заголовки и тексты.</p><button onClick={()=>setTab("Script Studio")}>Открыть →</button></article><article><small>02 / DISCOVER</small><h3>Research Lab</h3><p>Разбор тем, фактов и исследовательских заметок.</p><button onClick={()=>setTab("Research Lab")}>Открыть →</button></article><article><small>03 / ORGANIZE</small><h3>Projects</h3><p>Сохранённые материалы на этом устройстве.</p><button onClick={()=>setTab("Projects")}>Открыть →</button></article></div>
        </>}

        {(tab==="Script Studio" || tab==="Research Lab") && <section className="workspace">
          <div className="eyebrow">AI GENERATION</div><h2>{tab==="Research Lab"?"Исследуй тему":"Создай материал"}</h2>
          <label className="fieldlabel">РЕЖИМ РАБОТЫ</label><div className="modegrid">{modes.map(([key,label])=><button key={key} className={mode===key?"mode selected":"mode"} onClick={()=>setMode(key)}>{label}</button>)}</div>
          <label className="fieldlabel" htmlFor="prompt">ТВОЙ ЗАПРОС</label><textarea id="prompt" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={8000} placeholder="Например: создай сценарий YouTube Shorts на 45 секунд о пяти необычных фактах о космосе..."/>
          <div className="actions"><small>{prompt.length}/8000</small><button className="primary" disabled={busy||!prompt.trim()} onClick={generate}>{busy?"Генерирую…":"Сгенерировать →"}</button></div>
          {error && <div className="errorbox">{error}</div>}
          {result && <div className="result"><div className="resulthead"><b>РЕЗУЛЬТАТ</b><button onClick={save}>Сохранить в проекты</button></div><pre>{result}</pre><button onClick={()=>navigator.clipboard?.writeText(result)}>Копировать текст</button></div>}
        </section>}

        {tab==="Projects" && <section className="workspace"><div className="eyebrow">LOCAL LIBRARY</div><h2>Твои проекты</h2><p className="muted">Сейчас материалы сохраняются только в этом браузере и на этом устройстве.</p>{!ready?<p>Загрузка…</p>:projects.length===0?<div className="empty">Пока нет сохранённых проектов. Создай материал в студии и нажми «Сохранить».</div>:projects.map(p=><article className="project" key={p.id}><div><small>{p.date} · {p.mode}</small><h3>{p.title}</h3><p>{p.text.slice(0,180)}{p.text.length>180?"…":""}</p></div><button onClick={()=>{setPrompt(p.prompt);setResult(p.text);setMode(p.mode);setTab(p.mode==="video"?"Video Studio":"Script Studio");}}>Открыть</button><button className="danger" onClick={()=>remove(p.id)}>Удалить</button></article>)}</section>}

        {tab==="Security" && <section className="workspace"><div className="eyebrow">SECURITY STATUS</div><h2>Безопасность</h2><div className="securityrow"><span>API-ключи</span><b>Хранятся на сервере через переменные Vercel</b></div><div className="securityrow"><span>Проверка запросов</span><b>Origin, размер тела, лимит запросов</b></div><div className="securityrow"><span>HTTP-заголовки</span><b>Базовые защитные заголовки включены</b></div><div className="securityrow"><span>Облачная авторизация</span><b className="warn">Ещё не реализована</b></div><div className="securityrow"><span>Облачная база данных</span><b className="warn">Ещё не подключена</b></div><div className="securityrow"><span>Резервное копирование</span><b className="warn">Не настроено</b></div><p className="muted">Не сохраняй пароли, API-ключи или личные секреты в проектах.</p></section>}
        <footer>NEXORA AI STUDIO <span>BUILDING THE NEXT IDEA</span></footer>
      </main>
    </div>
  );
}
