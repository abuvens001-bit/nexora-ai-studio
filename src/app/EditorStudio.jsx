"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const uid = () => `clip-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
const fmt = (n) => `${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,"0")}`;

export default function EditorStudio() {
  const [clips,setClips]=useState([]);
  const [selected,setSelected]=useState("");
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [ratio,setRatio]=useState("9:16");
  const [caption,setCaption]=useState("");
  const [busy,setBusy]=useState(false);
  const [assistant,setAssistant]=useState("");
  const [error,setError]=useState("");
  const [exporting,setExporting]=useState(false);
  const videoRef=useRef(null);
  const imageRef=useRef(null);
  const canvasRef=useRef(null);
  const rafRef=useRef(0);
  const clipsRef=useRef(clips);
  const urlsRef=useRef([]);

  useEffect(()=>{clipsRef.current=clips;},[clips]);
  useEffect(()=>()=>{urlsRef.current.forEach(URL.revokeObjectURL);cancelAnimationFrame(rafRef.current);},[]);
  const duration=useMemo(()=>clips.reduce((n,c)=>n+c.duration,0),[clips]);
  const active=useMemo(()=>{
    let cursor=0;
    for(const clip of clips){if(time>=cursor && time<cursor+clip.duration)return {...clip,offset:cursor,localTime:time-cursor};cursor+=clip.duration;}
    return clips.length?{...clips[clips.length-1],offset:duration-clips[clips.length-1].duration,localTime:clips[clips.length-1].duration}:null;
  },[clips,time,duration]);
  const chosen=clips.find(c=>c.id===selected)||active;

  useEffect(()=>{
    const el=videoRef.current;
    if(!el||!active||active.kind!=="video")return;
    const seek=()=>{const target=active.start+active.localTime;if(Math.abs(el.currentTime-target)>.35)el.currentTime=Math.min(target,Math.max(0,el.duration||target));};
    if(el.src!==active.url)el.src=active.url;
    if(el.readyState>=1)seek();else el.onloadedmetadata=seek;
    if(playing)el.play().catch(()=>setPlaying(false));else el.pause();
  },[active?.id,active?.localTime,active?.kind,playing]);

  useEffect(()=>{
    if(!playing)return;
    let last=performance.now();
    const tick=(now)=>{const dt=Math.min(.1,(now-last)/1000);last=now;setTime(t=>{const next=t+dt;if(next>=duration){setPlaying(false);return duration;}return next;});rafRef.current=requestAnimationFrame(tick);};
    rafRef.current=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(rafRef.current);
  },[playing,duration]);

  useEffect(()=>{
    const canvas=canvasRef.current,ctx=canvas?.getContext("2d");if(!ctx)return;
    const w=canvas.width,h=canvas.height;
    ctx.fillStyle="#080d17";ctx.fillRect(0,0,w,h);
    if(active?.kind==="video"&&videoRef.current?.readyState>=2){drawCover(ctx,videoRef.current,w,h);}
    else if(active?.kind==="image"&&imageRef.current?.complete){drawCover(ctx,imageRef.current,w,h);}
    else {ctx.fillStyle="#172943";ctx.fillRect(50,50,w-100,h-100);ctx.fillStyle="#d9e8ff";ctx.textAlign="center";ctx.font="bold 44px sans-serif";ctx.fillText("NEXORA",w/2,h/2-18);ctx.font="24px sans-serif";ctx.fillStyle="#8fa9ca";ctx.fillText("Добавь видео или изображение",w/2,h/2+35);}
    const text=active?.caption||"";
    if(text){ctx.textAlign="center";ctx.font="bold 48px sans-serif";ctx.lineWidth=8;ctx.strokeStyle="rgba(0,0,0,.8)";wrapText(ctx,text,w/2,h*.78,w-100,58,true);ctx.fillStyle="#fff";wrapText(ctx,text,w/2,h*.78,w-100,58,false);}
  },[active?.id,active?.localTime,active?.caption,ratio]);

  function drawCover(ctx,media,w,h){const mw=media.videoWidth||media.naturalWidth||w,mh=media.videoHeight||media.naturalHeight||h;if(!mw||!mh)return;const scale=Math.max(w/mw,h/mh),sw=w/scale,sh=h/scale,sx=(mw-sw)/2,sy=(mh-sh)/2;ctx.drawImage(media,sx,sy,sw,sh,0,0,w,h);}
  function wrapText(ctx,text,x,y,maxWidth,lineHeight,stroke){const words=text.split(/\s+/);let line="",lines=[];for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);const start=y-(lines.length-1)*lineHeight/2;lines.forEach((l,i)=>stroke?ctx.strokeText(l,x,start+i*lineHeight):ctx.fillText(l,x,start+i*lineHeight));}

  function addFiles(files){
    const incoming=Array.from(files||[]).filter(f=>f.type.startsWith("video/")||f.type.startsWith("image/")||f.type.startsWith("audio/"));
    const created=incoming.map(file=>{const url=URL.createObjectURL(file);urlsRef.current.push(url);const kind=file.type.startsWith("video/")?"video":file.type.startsWith("image/")?"image":"audio";return {id:uid(),name:file.name,file,url,kind,duration:kind==="image"?4:kind==="audio"?Math.max(1,Math.min(30,4)):4,start:0,caption:"",volume:1};});
    setClips(prev=>[...prev,...created]);if(created.length)setSelected(created[0].id);
    incoming.forEach((file)=>{if(file.type.startsWith("video/")||file.type.startsWith("audio/")){const url=URL.createObjectURL(file),el=document.createElement(file.type.startsWith("video/")?"video":"audio");el.preload="metadata";el.src=url;el.onloadedmetadata=()=>{setClips(prev=>prev.map(c=>c.file===file?{...c,duration:Math.max(.5,Math.min(180,el.duration||4))}:c));URL.revokeObjectURL(url);};}});
  }
  function update(id,patch){setClips(prev=>prev.map(c=>c.id===id?{...c,...patch}:c));}
  function remove(id){setClips(prev=>prev.filter(c=>c.id!==id));if(selected===id)setSelected("");}
  function move(id,dir){setClips(prev=>{const i=prev.findIndex(c=>c.id===id),j=i+dir;if(i<0||j<0||j>=prev.length)return prev;const a=[...prev];[a[i],a[j]]=[a[j],a[i]];return a;});}
  function split(){if(!active||active.kind==="audio")return;const c=clips.find(x=>x.id===active.id),local=time-active.offset;if(!c||local<.35||c.duration-local<.35)return;const left={...c,id:uid(),duration:local},right={...c,id:uid(),start:c.start+local,duration:c.duration-local,caption:""};setClips(prev=>{const i=prev.findIndex(x=>x.id===c.id);return [...prev.slice(0,i),left,right,...prev.slice(i+1)];});setSelected(right.id);}
  async function makeCaption(){if(!chosen)return;setBusy(true);setError("");try{const r=await fetch("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"general",prompt:`Create one short punchy on-screen caption (maximum 8 words) for this video clip: ${chosen.name}. Return only the caption, no quotation marks.`})});const d=await r.json();if(!r.ok)throw new Error(d.error||"AI-помощник недоступен");const value=String(d.text||"").trim().replace(/^["'«]|["'»]$/g,"");setCaption(value);update(chosen.id,{caption:value});setAssistant("AI предложил короткую экранную надпись. Проверь её перед экспортом.");}catch(e){setError(e.message);}finally{setBusy(false);}}
  function applyCaption(){if(chosen)update(chosen.id,{caption});}
  async function exportVideo(){
    if(!clips.some(c=>c.kind!=="audio")){setError("Добавь хотя бы одно видео или изображение.");return;}
    const canvas=canvasRef.current;if(!canvas?.captureStream||!window.MediaRecorder){setError("Этот браузер не поддерживает экспорт видео. Попробуй Chrome на компьютере.");return;}
    setExporting(true);setError("");setPlaying(false);
    const stream=canvas.captureStream(30);
    const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mime){setExporting(false);setError("Браузер не поддерживает WebM-экспорт.");return;}
    const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000}),chunks=[];
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    const done=new Promise(resolve=>{recorder.onstop=()=>resolve(new Blob(chunks,{type:mime}));});
    recorder.start(250);
    const fps=30,step=1000/fps,total=Math.ceil(duration*fps);
    for(let frame=0;frame<total;frame++){
      const t=frame/fps;setTime(t);
      const c=(()=>{let sum=0;for(const item of clips){if(t>=sum&&t<sum+item.duration)return {...item,localTime:t-sum};sum+=item.duration;}return clips[clips.length-1];})();
      if(c?.kind==="video"){const v=videoRef.current;if(v){if(v.src!==c.url)v.src=c.url;const target=c.start+c.localTime;if(v.readyState>=2&&Math.abs(v.currentTime-target)>.12){v.currentTime=target;await new Promise(res=>{v.onseeked=res;setTimeout(res,100);});}if(v.readyState<2)await new Promise(res=>{v.onloadeddata=res;setTimeout(res,150);});}}
      else if(c?.kind==="image"){const img=imageRef.current;if(img&&img.src!==c.url){img.src=c.url;await new Promise(res=>{img.onload=res;setTimeout(res,100);});}}
      await new Promise(res=>setTimeout(res,step));
    }
    recorder.stop();const blob=await done;stream.getTracks().forEach(t=>t.stop());const url=URL.createObjectURL(blob);urlsRef.current.push(url);const a=document.createElement("a");a.href=url;a.download="nexora-edit.webm";a.click();setExporting(false);setAssistant("Экспорт завершён. Файл сохранён в формате WebM; звук из исходных файлов пока не сводится в экспорт.");
  }

  const visualClips=clips.filter(c=>c.kind!=="audio");
  return <section className="workspace editor-workspace">
    <div className="editor-head"><div><div className="eyebrow">NEXORA / LOCAL CREATIVE ENGINE</div><h2>AI Video Editor</h2><p className="muted">Многоклиповый монтаж прямо в браузере. Исходники остаются на твоём устройстве — платные API не нужны для базового монтажа.</p></div><span className="editor-local-badge">● LOCAL EDITING</span></div>
    <div className="editor-toolbar"><label className="editor-upload">＋ Импорт медиа<input type="file" accept="video/*,image/*,audio/*" multiple onChange={e=>{addFiles(e.target.files);e.target.value="";}}/></label><label className="fieldlabel editor-ratio">ФОРМАТ<select value={ratio} onChange={e=>{setRatio(e.target.value);const c=canvasRef.current;if(c){c.width=e.target.value==="9:16"?720:1280;c.height=e.target.value==="9:16"?1280:720;}}}><option value="9:16">Shorts · 9:16</option><option value="16:9">YouTube · 16:9</option><option value="1:1">Square · 1:1</option></select></label><button className="primary" disabled={exporting||!visualClips.length} onClick={exportVideo}>{exporting?"Рендерим…":"Экспортировать видео ↗"}</button></div>
    <div className="editor-stage"><div className="editor-preview"><canvas ref={canvasRef} width={720} height={1280}/><video ref={videoRef} muted playsInline style={{display:"none"}}/><img ref={imageRef} alt="" style={{display:"none"}}/></div><div className="editor-inspector"><div className="eyebrow">PREVIEW CONTROLS</div><div className="editor-playrow"><button onClick={()=>setPlaying(p=>!p)}>{playing?"Ⅱ Пауза":"▶ Воспроизвести"}</button><button onClick={()=>setTime(0)}>↺ В начало</button><span>{fmt(time)} / {fmt(duration)}</span></div><input className="editor-scrub" type="range" min="0" max={Math.max(duration,.1)} step=".05" value={Math.min(time,duration)} onChange={e=>setTime(Number(e.target.value))}/><div className="eyebrow">AI CAPTION ASSISTANT</div><textarea className="editor-caption" value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Текст поверх видео…"/><div className="editor-caption-actions"><button onClick={applyCaption} disabled={!chosen}>Применить к клипу</button><button onClick={makeCaption} disabled={!chosen||busy}>{busy?"Думаю…":"✦ AI подпись"}</button></div>{assistant&&<p className="editor-assistant-note">{assistant}</p>}{error&&<div className="errorbox">{error}</div>}</div></div>
    <div className="editor-timeline-head"><div><div className="eyebrow">MULTI-CLIP TIMELINE</div><b>{clips.length} медиа · {fmt(duration)}</b></div><div className="editor-tools"><button onClick={split} disabled={!active||active.kind==="audio"}>✂ Разделить по курсору</button><button onClick={()=>chosen&&remove(chosen.id)} disabled={!chosen}>Удалить</button></div></div>
    <div className="editor-track"><div className="editor-track-label">VIDEO / IMAGE</div><div className="editor-track-items">{visualClips.length?visualClips.map(c=><button key={c.id} className={selected===c.id?"editor-clip selected":"editor-clip"} style={{flexGrow:c.duration,flexBasis:Math.max(90,c.duration*34)}} onClick={()=>{setSelected(c.id);let start=0;for(const item of clips){if(item.id===c.id)break;start+=item.duration;}setTime(start);setCaption(c.caption||"");}}><b>{c.kind==="video"?"▣":"▧"} {c.name}</b><small>{fmt(c.duration)}</small><span>{c.caption||"Без надписи"}</span></button>):<div className="editor-empty-track">Импортируй видео или изображения</div>}</div></div>
    <div className="editor-track audio"><div className="editor-track-label">AUDIO</div><div className="editor-track-items">{clips.filter(c=>c.kind==="audio").map(c=><button key={c.id} className={selected===c.id?"editor-clip selected":"editor-clip"} onClick={()=>setSelected(c.id)}><b>♫ {c.name}</b><small>{fmt(c.duration)}</small></button>)}{!clips.some(c=>c.kind==="audio")&&<div className="editor-empty-track">Добавь аудио — звуковое сведение появится в следующем этапе</div>}</div></div>
    <div className="editor-clip-list">{clips.map((c,i)=><div key={c.id} className="editor-list-row"><span>{i+1}. {c.name}</span><span>{c.kind} · {fmt(c.duration)}</span><div><button onClick={()=>move(c.id,-1)} disabled={i===0}>↑</button><button onClick={()=>move(c.id,1)} disabled={i===clips.length-1}>↓</button><button onClick={()=>remove(c.id)}>×</button></div></div>)}</div>
    <p className="editor-footnote">Текущая версия: импорт, последовательный монтаж, разделение клипов, текстовые надписи, предпросмотр и экспорт WebM. Это первый рабочий модуль, а не полная замена Premiere/CapCut: аудиомикшер, MP4, ключевые кадры, переходы и автосубтитры будут добавляться отдельно.</p>
  </section>;
}
