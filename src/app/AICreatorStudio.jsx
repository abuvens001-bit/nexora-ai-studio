"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const uid=()=>`scene-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const imageCache=new Map();
const palettes={
  cinematic:["#07111f","#12345a","#56d5e8"],
  science:["#071b25","#075b69","#6ef0ce"],
  history:["#24160f","#704326","#e9b96d"],
  mystery:["#100d20","#38245f","#c8a5ff"],
  minimal:["#101827","#26354a","#dceaff"]
};
const starter=[
  {id:uid(),duration:4,headline:"А что, если мы ошибались?",body:"Одна находка заставила учёных пересмотреть привычную картину.",visual:"Атмосферный кинематографичный фон, глубокая перспектива",transition:"fade"},
  {id:uid(),duration:5,headline:"Неожиданное открытие",body:"Главная деталь оказалась совсем не там, где её искали.",visual:"Крупный план главного объекта, выразительный свет",transition:"zoom"},
  {id:uid(),duration:4,headline:"И это только начало",body:"Следующие исследования могут изменить наше понимание истории.",visual:"Широкий финальный план, частицы света",transition:"fade"}
];

function parseScenes(raw){
  const text=String(raw||"").trim();
  const fenced=text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate=fenced?fenced[1]:text;
  const start=candidate.indexOf("[");
  const end=candidate.lastIndexOf("]");
  if(start<0||end<=start)throw new Error("AI вернул текст без массива сцен. Попробуй ещё раз или создай сцены вручную.");
  const data=JSON.parse(candidate.slice(start,end+1));
  if(!Array.isArray(data)||!data.length)throw new Error("Не найдено ни одной сцены.");
  return data.slice(0,12).map((s,i)=>({
    id:uid(),duration:clamp(Number(s.duration)||4,2,12),
    headline:String(s.headline||s.title||`Сцена ${i+1}`).slice(0,90),
    body:String(s.body||s.narration||s.text||"").slice(0,500),
    visual:String(s.visual||s.image_prompt||"").slice(0,400),
    transition:["fade","zoom","slide"].includes(s.transition)?s.transition:"fade"
  }));
}

export default function AICreatorStudio({onOpenEditor=()=>{}}){
  const [step,setStep]=useState(1);
  const [topic,setTopic]=useState("");
  const [format,setFormat]=useState("9:16");
  const [style,setStyle]=useState("cinematic");
  const [target,setTarget]=useState(35);
  const [scenes,setScenes]=useState(starter);
  const [selected,setSelected]=useState(starter[0].id);
  const [busy,setBusy]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("Редактор работает локально в браузере. Экспорт — WebM.");
  const [time,setTime]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [assets,setAssets]=useState([]);
  const [audioFiles,setAudioFiles]=useState([]);
  const [projectName,setProjectName]=useState("Новый NEXORA проект");
  const canvasRef=useRef(null);
  const mediaRef=useRef([]);
  const rafRef=useRef(0);
  const selectedScene=scenes.find(s=>s.id===selected)||scenes[0];
  const duration=useMemo(()=>scenes.reduce((n,s)=>n+s.duration,0),[scenes]);
  const dims=format==="9:16"?[720,1280]:format==="1:1"?[1080,1080]:[1280,720];

  useEffect(()=>()=>{cancelAnimationFrame(rafRef.current);mediaRef.current.forEach(URL.revokeObjectURL);},[]);
  useEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    canvas.width=dims[0];canvas.height=dims[1];
    drawFrame(canvas,time,scenes,style,assets);
  },[time,scenes,style,format,assets]);

  useEffect(()=>{
    if(!playing)return;
    let previous=performance.now();
    const tick=(now)=>{const dt=Math.min(.08,(now-previous)/1000);previous=now;setTime(t=>{if(t+dt>=duration){setPlaying(false);return 0;}return t+dt;});rafRef.current=requestAnimationFrame(tick);};
    rafRef.current=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(rafRef.current);
  },[playing,duration]);

  function addScene(){
    const s={id:uid(),duration:4,headline:"Новая сцена",body:"Добавь текст диктора для этой сцены.",visual:"Опиши визуальный образ сцены",transition:"fade"};
    setScenes(p=>[...p,s]);setSelected(s.id);
  }
  function updateScene(id,patch){setScenes(p=>p.map(s=>s.id===id?{...s,...patch}:s));}
  function deleteScene(id){setScenes(p=>{const next=p.filter(s=>s.id!==id);if(!next.length)return p;if(selected===id)setSelected(next[0].id);return next;});}
  function moveScene(id,delta){setScenes(p=>{const i=p.findIndex(s=>s.id===id),j=i+delta;if(i<0||j<0||j>=p.length)return p;const next=[...p];[next[i],next[j]]=[next[j],next[i]];return next;});}
  function addAudio(files){const items=Array.from(files||[]).filter(f=>f.type.startsWith("audio/")).slice(0,8).map(file=>({id:uid(),name:file.name,file,url:URL.createObjectURL(file)}));setAudioFiles(p=>[...p,...items]);}
  function addAssets(files){
    const items=Array.from(files||[]).filter(f=>f.type.startsWith("image/")).slice(0,20).map(file=>{const url=URL.createObjectURL(file);mediaRef.current.push(url);return{id:uid(),name:file.name,url};});
    setAssets(p=>[...p,...items]);
  }

  async function generatePlan(){
    if(topic.trim().length<8||busy)return;
    setBusy(true);setError("");setNotice("Создаём структуру сцен…");
    const request=`Ты — сценарист и режиссёр научно-популярного YouTube канала NEXORA. Создай ${Math.min(10,Math.max(3,Math.round(target/5)))} последовательных сцен для ролика на тему: ${topic}. Формат ${format}, стиль ${style}. Верни ТОЛЬКО корректный JSON-массив без Markdown. Каждая сцена: {"duration":4,"headline":"короткий экранный заголовок","body":"естественный текст диктора на русском, 1-2 предложения","visual":"подробное описание визуального кадра для генератора/монтажёра","transition":"fade"}. Не выдумывай проверяемые факты и цифры. Суммарная длительность около ${target} секунд. Хук должен быть в первой сцене, развитие во второй половине, финальная мысль в последней сцене. Не добавляй поля вне этой схемы.`;
    try{
      const response=await fetch("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"video",prompt:request})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"AI-сервис сценария недоступен.");
      const next=parseScenes(data.text);
      setScenes(next);setSelected(next[0].id);setTime(0);setStep(2);
      setNotice(`Готово: ${next.length} сцен. Проверь факты, текст и длительность перед экспортом.`);
    }catch(e){setError(e.message||"Не удалось создать план.");setNotice("Можно продолжить вручную или повторить генерацию.");}
    finally{setBusy(false);}
  }

  async function saveProject(){
    const toDataUrl=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
    const audio=[];for(const item of audioFiles)audio.push({name:item.name,type:item.file.type,data:await toDataUrl(item.file)});
    const imageAssets=[];for(const item of assets){const response=await fetch(item.url),blob=await response.blob();imageAssets.push({name:item.name,type:blob.type,data:await toDataUrl(blob)});}
    const payload={id:Date.now(),name:projectName,topic,format,style,scenes,audio,assets:imageAssets,updatedAt:new Date().toISOString()};
    const old=JSON.parse(localStorage.getItem("nx-native-creator-projects")||"[]");
    localStorage.setItem("nx-native-creator-projects",JSON.stringify([payload,...old.filter(x=>x.name!==projectName)].slice(0,10)));
    setNotice("Проект и медиа сохранены локально.");
    return payload;
  }
  function openInEditor(){saveProject().then(()=>{localStorage.setItem("nx-native-creator-handoff",JSON.stringify({name:projectName,topic,format,style,scenes}));onOpenEditor();}).catch(e=>setError(e.message||"Не удалось подготовить проект для Editor Studio."));}
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  async function exportVideo(){
    const canvas=canvasRef.current;
    if(!canvas||!canvas.captureStream||!window.MediaRecorder){setError("Браузер не поддерживает WebM-экспорт. Обнови Chrome.");return;}
    if(!scenes.length)return;
    setExporting(true);setPlaying(false);setError("");setNotice("Рендерим ролик на устройстве…");
    let stream,recorder;
    try{
      const fps=30;stream=canvas.captureStream(fps);
      const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
      if(!mime)throw new Error("В этом браузере нет совместимого WebM-кодека.");
      recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:7_000_000});
      const chunks=[];recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
      const finished=new Promise((resolve,reject)=>{recorder.onstop=()=>resolve(new Blob(chunks,{type:mime}));recorder.onerror=()=>reject(new Error("Ошибка записи видео."));});
      recorder.start(250);
      const total=Math.ceil(duration*fps);
      for(let frame=0;frame<total;frame++){
        const t=frame/fps;drawFrame(canvas,t,scenes,style,assets);setTime(t);
        await new Promise(resolve=>setTimeout(resolve,1000/fps));
      }
      recorder.stop();const blob=await finished;
      if(blob.size<1000)throw new Error("Экспорт получился пустым. Попробуй ещё раз.");
      downloadBlob(blob,`nexora-${Date.now()}.webm`);
      setNotice(`Экспорт завершён: ${(blob.size/1024/1024).toFixed(1)} МБ WebM. Видео создано локально.`);
    }catch(e){if(recorder?.state==="recording")recorder.stop();setError(e.message||"Не удалось экспортировать.");setNotice("Экспорт не завершён.");}
    finally{stream?.getTracks().forEach(t=>t.stop());setExporting(false);}
  }

  return <section className="workspace native-creator">
    <div className="native-head"><div><div className="eyebrow">NEXORA / NATIVE CREATIVE ENGINE</div><h2>AI Creator Studio</h2><p className="muted">Сценарий → сцены → визуальный монтаж → видеофайл. Рендер выполняется прямо в браузере, без Runway и без платного видеоредактора.</p></div><span className="editor-local-badge">● LOCAL RENDER</span></div>
    <div className="native-steps" aria-label="Этапы создания видео">{[[1,"1","Проект"],[2,"2","Сцены и монтаж"],[3,"3","Экспорт"]].map(([n,num,label])=><button key={n} className={step===n?"native-step active":step>n?"native-step complete":"native-step"} onClick={()=>setStep(n)}><i>{num}</i><span>{label}</span></button>)}</div>
    {step===1&&<div className="native-brief">
      <label className="fieldlabel">НАЗВАНИЕ ПРОЕКТА<input value={projectName} onChange={e=>setProjectName(e.target.value)} maxLength={80}/></label>
      <label className="fieldlabel">ТЕМА РОЛИКА<textarea value={topic} onChange={e=>setTopic(e.target.value)} maxLength={1200} placeholder="Например: загадочные сигналы из космоса, которые учёные пока не могут объяснить…"/></label>
      <div className="native-options">
        <label className="fieldlabel">ФОРМАТ<select value={format} onChange={e=>setFormat(e.target.value)}><option value="9:16">Shorts · 9:16</option><option value="16:9">YouTube · 16:9</option><option value="1:1">Квадрат · 1:1</option></select></label>
        <label className="fieldlabel">ВИЗУАЛЬНЫЙ СТИЛЬ<select value={style} onChange={e=>setStyle(e.target.value)}><option value="cinematic">Кинематографичный</option><option value="science">Научный / технологичный</option><option value="history">Исторический</option><option value="mystery">Мистика / загадка</option><option value="minimal">Минимализм</option></select></label>
        <label className="fieldlabel">ЦЕЛЕВАЯ ДЛИТЕЛЬНОСТЬ<select value={target} onChange={e=>setTarget(Number(e.target.value))}><option value={20}>20 секунд</option><option value={30}>30 секунд</option><option value={35}>35 секунд</option><option value={45}>45 секунд</option><option value={60}>60 секунд</option></select></label>
      </div>
      <div className="native-actions"><button className="primary" onClick={generatePlan} disabled={busy||topic.trim().length<8}>{busy?"Создаём сценарий…":"Создать сценарий и сцены →"}</button><button onClick={()=>{setScenes(starter.map(s=>({...s,id:uid()})));setSelected(null);setStep(2);}}>Начать с шаблона</button></div>
    </div>}
    {step===2&&<>
    <div className="native-edit-toolbar"><div><b>Этап 2. Сцены и монтаж</b><p>Проверь текст, настрой сцены и добавь свои изображения или звук.</p></div><div className="native-actions"><label className="editor-upload small">＋ Изображения<input type="file" accept="image/*" multiple onChange={e=>{addAssets(e.target.files);e.target.value="";}}/></label><label className="editor-upload small">♫ Аудио<input type="file" accept="audio/*" multiple onChange={e=>{addAudio(e.target.files);e.target.value="";}}/></label><button onClick={addScene}>＋ Сцена</button></div></div>
    <div className="native-workbench">
      <div className="native-preview-wrap"><div className="native-preview-top"><span>LIVE PREVIEW</span><span>{format} · {Math.round(duration)} сек.</span></div><canvas ref={canvasRef} width={dims[0]} height={dims[1]} className="native-canvas"/><div className="native-preview-controls"><button onClick={()=>setPlaying(p=>!p)} disabled={exporting}>{playing?"Ⅱ Пауза":"▶ Просмотр"}</button><input type="range" min="0" max={Math.max(.1,duration)} step=".05" value={Math.min(time,duration)} onChange={e=>setTime(Number(e.target.value))}/><span>{time.toFixed(1)}s / {duration.toFixed(1)}s</span></div></div>
      <div className="native-inspector"><div className="eyebrow">SCENE INSPECTOR</div>{selectedScene?<><label className="fieldlabel">ЗАГОЛОВОК<input value={selectedScene.headline} onChange={e=>updateScene(selected,{headline:e.target.value})} maxLength={90}/></label><label className="fieldlabel">ТЕКСТ ДИКТОРА<textarea value={selectedScene.body} onChange={e=>updateScene(selected,{body:e.target.value})} maxLength={500}/></label><label className="fieldlabel">ОПИСАНИЕ ВИЗУАЛА<textarea value={selectedScene.visual} onChange={e=>updateScene(selected,{visual:e.target.value})} maxLength={400}/></label><label className="fieldlabel">ДЛИТЕЛЬНОСТЬ: {selectedScene.duration} сек.<input type="range" min="2" max="12" value={selectedScene.duration} onChange={e=>updateScene(selected,{duration:Number(e.target.value)})}/></label><label className="fieldlabel">ПЕРЕХОД<select value={selectedScene.transition} onChange={e=>updateScene(selected,{transition:e.target.value})}><option value="fade">Плавное появление</option><option value="zoom">Приближение</option><option value="slide">Сдвиг</option></select></label><div className="native-actions"><button onClick={()=>moveScene(selected,-1)}>←</button><button onClick={()=>moveScene(selected,1)}>→</button><button onClick={()=>deleteScene(selected)}>Удалить сцену</button></div></>:<p className="muted">Выбери сцену.</p>}</div>
    </div>
    <div className="native-scenes"><div className="native-section-head"><div><div className="eyebrow">SEQUENCE / STORYBOARD</div><b>{scenes.length} сцен · {duration.toFixed(1)} секунд</b></div><button onClick={addScene}>＋ Сцена</button></div><div className="native-scene-grid">{scenes.map((s,i)=><button key={s.id} className={selected===s.id?"native-scene active":"native-scene"} onClick={()=>{setSelected(s.id);let start=0;for(const x of scenes){if(x.id===s.id)break;start+=x.duration;}setTime(start);}}><span>SCENE {String(i+1).padStart(2,"0")} · {s.duration}s</span><b>{s.headline||"Без заголовка"}</b><small>{s.body}</small></button>)}</div></div>
    <div className="native-footer"><div className="native-audio-list"><b>Аудиоматериалы: {audioFiles.length}</b>{audioFiles.map(a=><div key={a.id}>{a.name}<button onClick={()=>setAudioFiles(p=>p.filter(x=>x.id!==a.id))}>Удалить</button></div>)}</div><div className="native-actions"><button onClick={()=>setStep(1)}>← Назад к проекту</button><button className="primary" onClick={()=>setStep(3)}>Перейти к экспорту →</button></div></div></>}
    {step===3&&<div className="native-export-panel"><div className="eyebrow">FINAL RENDER</div><h3>Этап 3. Экспорт видео</h3><p>Проверь параметры проекта и создай файл на устройстве.</p><div className="native-export-summary"><span><b>{projectName}</b><small>Название проекта</small></span><span><b>{scenes.length} сцен</b><small>Монтажная последовательность</small></span><span><b>{duration.toFixed(1)} сек.</b><small>Длительность</small></span><span><b>{format}</b><small>Формат кадра</small></span></div><p className="muted">{notice}</p>{error&&<div className="errorbox">{error}</div>}<div className="native-actions"><button onClick={()=>setStep(2)}>← Вернуться к монтажу</button><button onClick={saveProject}>Сохранить проект</button><button onClick={openInEditor}>Открыть в расширенном редакторе</button><button className="primary" onClick={exportVideo} disabled={exporting||!scenes.length}>{exporting?"Создаём видеофайл…":"Экспортировать видео (WebM) →"}</button></div><p className="editor-footnote">Экспорт создаёт анимированный ролик из текста и добавленных изображений. Это не генерация фотореалистичного видео нейросетью. Формат файла — WebM.</p></div>}
  </section>;
}

function drawFrame(canvas,t,scenes,style,assets){
  const ctx=canvas.getContext("2d");if(!ctx)return;
  const w=canvas.width,h=canvas.height;
  let elapsed=0,index=0,scene=scenes[0]||{headline:"NEXORA",body:""};
  for(let i=0;i<scenes.length;i++){if(t<elapsed+scenes[i].duration||i===scenes.length-1){index=i;scene=scenes[i];break;}elapsed+=scenes[i].duration;}
  const local=clamp((t-elapsed)/Math.max(.1,scene.duration),0,1),p=palettes[style]||palettes.cinematic;
  const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,p[0]);grad.addColorStop(.55,p[1]);grad.addColorStop(1,"#050914");ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  const glow=ctx.createRadialGradient(w*(.2+.6*local),h*.25,10,w*.5,h*.45,w*.8);glow.addColorStop(0,p[2]+"55");glow.addColorStop(1,"transparent");ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.globalAlpha=.12;ctx.strokeStyle=p[2];ctx.lineWidth=1;for(let x=0;x<w;x+=48){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=0;y<h;y+=48){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}ctx.restore();
  const fade=Math.min(1,local*5,(1-local)*5);const zoom=scene.transition==="zoom"?1+local*.06:1;ctx.save();ctx.globalAlpha=clamp(fade,0,1);ctx.translate(w/2,h/2);ctx.scale(zoom,zoom);ctx.translate(-w/2,-h/2);
  const img=assets[index%Math.max(1,assets.length)];if(img){let image=imageCache.get(img.url);if(!image){image=new Image();image.onload=()=>{if(canvas.isConnected)drawFrame(canvas,t,scenes,style,assets);};image.src=img.url;imageCache.set(img.url,image);}if(image.complete&&image.naturalWidth){const scale=Math.max(w/image.width,h/image.height);ctx.globalAlpha=.22;ctx.drawImage(image,(w-image.width*scale)/2,(h-image.height*scale)/2,image.width*scale,image.height*scale);}}
  ctx.textAlign="left";ctx.fillStyle=p[2];ctx.font=`700 ${Math.max(18,w*.025)}px Arial`;ctx.fillText(`NEXORA  /  0${index+1}`,w*.09,h*.15);
  ctx.fillStyle="#ffffff";ctx.font=`700 ${Math.max(34,w*.075)}px Arial`;drawWrapped(ctx,scene.headline||"",w*.09,h*.43,w*.82,Math.max(42,w*.095));
  ctx.fillStyle="#d5e3f6";ctx.font=`400 ${Math.max(20,w*.033)}px Arial`;drawWrapped(ctx,scene.body||"",w*.09,h*.66,w*.8,Math.max(30,w*.047));
  ctx.fillStyle="rgba(255,255,255,.65)";ctx.fillRect(w*.09,h*.88,w*.82,4);ctx.fillStyle=p[2];ctx.fillRect(w*.09,h*.88,w*.82*local,4);
  ctx.restore();
}
function drawWrapped(ctx,text,x,y,maxWidth,lineHeight){const words=String(text).split(/\s+/);let line="",lines=[];for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);const visible=lines.slice(0,5);visible.forEach((l,i)=>ctx.fillText(l,x,y+i*lineHeight));}
