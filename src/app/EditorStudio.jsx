"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const uid=()=>`nx-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
const fmt=(n)=>{const s=Math.max(0,Number(n)||0);return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const parseSrt=(raw)=>{
  const blocks=raw.replace(/\r/g,"").trim().split(/\n\s*\n/);
  return blocks.map((block)=>{const lines=block.split("\n");const ti=lines.findIndex(x=>x.includes("-->"));if(ti<0)return null;const [a,b]=lines[ti].split("-->").map(x=>x.trim().split(/[ ,]/)[0]);const sec=(v)=>{const m=v.match(/(\d+):(\d+):(\d+)[,.](\d+)/);return m?Number(m[1])*3600+Number(m[2])*60+Number(m[3])+Number("0."+m[4]):0;};return {id:uid(),start:sec(a),end:sec(b),text:lines.slice(ti+1).join(" ").replace(/<[^>]+>/g,"").trim()};}).filter(x=>x&&x.text&&x.end>x.start);
};
const toSrtTime=(n)=>{const ms=Math.round(n*1000),h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),r=ms%1000;return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")},${String(r).padStart(3,"0")}`;};

export default function EditorStudio(){
  const [clips,setClips]=useState([]);
  const [selected,setSelected]=useState("");
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [ratio,setRatio]=useState("9:16");
  const [captionText,setCaptionText]=useState("");
  const [subStart,setSubStart]=useState("0");
  const [subEnd,setSubEnd]=useState("3");
  const [subtitles,setSubtitles]=useState([]);
  const [busy,setBusy]=useState(false);
  const [assistant,setAssistant]=useState("");
  const [error,setError]=useState("");
  const [exporting,setExporting]=useState(false);
  const [musicVolume,setMusicVolume]=useState(0.22);
  const [voiceVolume,setVoiceVolume]=useState(1);
  const [muted,setMuted]=useState(false);
  const [subtitleFile,setSubtitleFile]=useState("");
  const videoRef=useRef(null),imageRef=useRef(null),canvasRef=useRef(null),rafRef=useRef(0),urlsRef=useRef([]);
  const audioCtxRef=useRef(null);
  const audioPreviewRef=useRef([]);

  useEffect(()=>()=>{urlsRef.current.forEach(URL.revokeObjectURL);cancelAnimationFrame(rafRef.current);if(audioCtxRef.current)audioCtxRef.current.close().catch(()=>{});},[]);
  async function importCreatorProject(){
    try{
      const projects=JSON.parse(localStorage.getItem("nx-native-creator-projects")||"[]");
      const handoff=JSON.parse(localStorage.getItem("nx-native-creator-handoff")||"null");
      const project=projects.find(p=>p.name===handoff?.name)||projects[0];
      if(!project?.scenes?.length){setAssistant("Не найден сохранённый проект Creator Studio. Сначала передай проект из Creator.");return;}
      const visual=[];let cursor=0;const newSubs=[];
      for(let i=0;i<project.scenes.length;i++){
        const s=project.scenes[i],canvas=document.createElement("canvas");canvas.width=720;canvas.height=1280;
        const ctx=canvas.getContext("2d");const grad=ctx.createLinearGradient(0,0,720,1280);grad.addColorStop(0,"#07111f");grad.addColorStop(1,"#12345a");ctx.fillStyle=grad;ctx.fillRect(0,0,720,1280);
        ctx.fillStyle="#70ddeb";ctx.font="bold 24px Arial";ctx.fillText("NEXORA / SCENE "+String(i+1).padStart(2,"0"),64,170);
        ctx.fillStyle="#fff";ctx.font="bold 58px Arial";wrapText(ctx,s.headline||"",360,540,580,72,false);
        ctx.fillStyle="#d5e3f6";ctx.font="32px Arial";wrapText(ctx,s.body||"",360,820,560,44,false);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
        if(blob){const file=new File([blob],`scene-${i+1}.png`,{type:"image/png"}),url=URL.createObjectURL(file);urlsRef.current.push(url);visual.push({id:uid(),name:file.name,file,url,kind:"image",duration:Number(s.duration)||4,start:0,caption:s.headline||"",volume:0,muted:false,locked:false,role:"visual"});}
        if(s.body)newSubs.push({id:uid(),start:cursor,end:cursor+(Number(s.duration)||4),text:s.body,hidden:false});
        cursor+=Number(s.duration)||4;
      }
      for(const item of project.assets||[]){if(!item.data)continue;const response=await fetch(item.data),blob=await response.blob(),file=new File([blob],item.name||"creator-image.png",{type:item.type||blob.type||"image/png"}),url=URL.createObjectURL(file);urlsRef.current.push(url);visual.push({id:uid(),name:file.name,file,url,kind:"image",duration:4,start:0,caption:"",volume:0,muted:false,locked:false,role:"visual",trimStart:0,trimEnd:0});}
      const audioClips=[];
      for(const item of project.audio||[]){if(!item.data)continue;const response=await fetch(item.data),blob=await response.blob(),file=new File([blob],item.name||"audio", {type:item.type||blob.type||"audio/mpeg"}),url=URL.createObjectURL(file);urlsRef.current.push(url);audioClips.push({id:uid(),name:file.name,file,url,kind:"audio",duration:4,start:0,caption:"",volume:1,muted:false,locked:false,role:"voice",trimStart:0,trimEnd:4});}
      setClips([...visual,...audioClips]);setSelected(visual[0]?.id||audioClips[0]?.id||"");setSubtitles(newSubs);setRatio(project.format==="16:9"?"16:9":project.format==="1:1"?"1:1":"9:16");setTime(0);
      setAssistant(`Импортировано из Creator Studio: ${visual.length} сцен, ${audioClips.length} аудиофайлов и ${newSubs.length} текстовых субтитров. Изображения сцен — монтажные карточки с текстом; добавь свои визуальные материалы поверх них.`);
      localStorage.removeItem("nx-native-creator-handoff");
    }catch(err){setError(err.message||"Не удалось импортировать проект Creator Studio.");}
  }
  useEffect(()=>{if(typeof window!=="undefined"&&localStorage.getItem("nx-native-creator-handoff"))importCreatorProject();},[]);

  const visualClips=useMemo(()=>clips.filter(c=>c.kind!=="audio"),[clips]);
  const duration=useMemo(()=>visualClips.reduce((n,c)=>n+c.duration,0),[visualClips]);
  const active=useMemo(()=>{let cursor=0;for(const c of visualClips){if(time>=cursor&&time<cursor+c.duration)return {...c,offset:cursor,localTime:time-cursor};cursor+=c.duration;}return visualClips.length?{...visualClips.at(-1),offset:duration-visualClips.at(-1).duration,localTime:visualClips.at(-1).duration}:null;},[visualClips,time,duration]);
  const chosen=clips.find(c=>c.id===selected)||active;
  const visibleSubtitle=subtitles.find(s=>time>=s.start&&time<s.end&&!s.hidden);

  useEffect(()=>{if(!playing){audioPreviewRef.current.forEach(a=>a.pause());return;}
    audioPreviewRef.current.forEach(a=>a.pause());audioPreviewRef.current=[];
    clips.filter(x=>x.kind==="audio"&&!x.muted).forEach(c=>{
      const a=new Audio(c.url);a.preload="auto";a.volume=clamp(c.volume*(c.role==="music"?musicVolume:voiceVolume),0,1);
      a.dataset.clipId=c.id;a.dataset.start=String(c.start||0);a.dataset.trimStart=String(c.trimStart||0);a.dataset.trimEnd=String(c.trimEnd||c.duration);
      audioPreviewRef.current.push(a);
    });
    return()=>audioPreviewRef.current.forEach(a=>{a.pause();a.src="";});
  },[playing,clips,musicVolume,voiceVolume]);
  useEffect(()=>{
    audioPreviewRef.current.forEach(a=>{
      const start=Number(a.dataset.start)||0,trimStart=Number(a.dataset.trimStart)||0,trimEnd=Number(a.dataset.trimEnd)||0;
      const local=time-start,expected=trimStart+Math.max(0,local);
      if(!playing||local<0||expected>=trimEnd){a.pause();return;}
      if(Math.abs(a.currentTime-expected)>.18)a.currentTime=expected;
      if(a.paused)a.play().catch(()=>{});
    });
  },[time,playing]);

  useEffect(()=>{const el=videoRef.current;if(!el||!active||active.kind!=="video")return;const seek=()=>{const target=active.start+active.localTime;if(Math.abs(el.currentTime-target)>.35)el.currentTime=Math.min(target,Math.max(0,el.duration||target));};if(el.src!==active.url)el.src=active.url;if(el.readyState>=1)seek();else el.onloadedmetadata=seek;el.muted=true;if(playing)el.play().catch(()=>setPlaying(false));else el.pause();},[active?.id,active?.localTime,active?.kind,playing]);

  useEffect(()=>{if(!playing)return;let last=performance.now();const tick=(now)=>{const dt=Math.min(.1,(now-last)/1000);last=now;setTime(t=>{const next=t+dt;if(next>=duration){setPlaying(false);return duration;}return next;});rafRef.current=requestAnimationFrame(tick);};rafRef.current=requestAnimationFrame(tick);return()=>cancelAnimationFrame(rafRef.current);},[playing,duration]);

  useEffect(()=>{const canvas=canvasRef.current,ctx=canvas?.getContext("2d");if(!ctx)return;const w=canvas.width,h=canvas.height;ctx.fillStyle="#080d17";ctx.fillRect(0,0,w,h);if(active?.kind==="video"&&videoRef.current?.readyState>=2)drawCover(ctx,videoRef.current,w,h);else if(active?.kind==="image"&&imageRef.current?.complete)drawCover(ctx,imageRef.current,w,h);else{ctx.fillStyle="#172943";ctx.fillRect(30,30,w-60,h-60);ctx.fillStyle="#d9e8ff";ctx.textAlign="center";ctx.font="bold 44px sans-serif";ctx.fillText("NEXORA",w/2,h/2-18);ctx.font="24px sans-serif";ctx.fillStyle="#8fa9ca";ctx.fillText("Добавь видео или изображение",w/2,h/2+35);}const text=visibleSubtitle?.text||active?.caption||"";if(text){ctx.textAlign="center";ctx.font="bold 42px sans-serif";ctx.lineWidth=8;ctx.strokeStyle="rgba(0,0,0,.88)";wrapText(ctx,text,w/2,h*.79,w-90,54,true);ctx.fillStyle="#fff";wrapText(ctx,text,w/2,h*.79,w-90,54,false);}},[active?.id,active?.localTime,active?.caption,visibleSubtitle?.text,ratio]);

  function drawCover(ctx,media,w,h){const mw=media.videoWidth||media.naturalWidth||w,mh=media.videoHeight||media.naturalHeight||h;if(!mw||!mh)return;const scale=Math.max(w/mw,h/mh),sw=w/scale,sh=h/scale;ctx.drawImage(media,(mw-sw)/2,(mh-sh)/2,sw,sh,0,0,w,h);}
  function wrapText(ctx,text,x,y,maxWidth,lineHeight,stroke){const words=text.split(/\s+/);let line="",lines=[];for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>maxWidth&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);const start=y-(lines.length-1)*lineHeight/2;lines.forEach((l,i)=>stroke?ctx.strokeText(l,x,start+i*lineHeight):ctx.fillText(l,x,start+i*lineHeight));}

  function addFiles(files){const incoming=Array.from(files||[]).filter(f=>f.type.startsWith("video/")||f.type.startsWith("image/")||f.type.startsWith("audio/"));const created=incoming.map(file=>{const url=URL.createObjectURL(file);urlsRef.current.push(url);const kind=file.type.startsWith("video/")?"video":file.type.startsWith("image/")?"image":"audio";return{id:uid(),name:file.name,file,url,kind,duration:4,start:0,trimStart:0,trimEnd:0,caption:"",volume:kind==="audio"?1:0.8,muted:false,locked:false,role:kind==="audio"?"music":"visual"};});setClips(p=>[...p,...created]);const first=created.find(c=>c.kind!=="audio")||created[0];if(first)setSelected(first.id);incoming.forEach(file=>{if(file.type.startsWith("video/")||file.type.startsWith("audio/")){const u=URL.createObjectURL(file),el=document.createElement(file.type.startsWith("video/")?"video":"audio");el.preload="metadata";el.src=u;el.onloadedmetadata=()=>{const d=Number.isFinite(el.duration)?clamp(el.duration,.5,300):4;setClips(p=>p.map(c=>c.file===file?{...c,duration:d,trimEnd:c.kind==="audio"?d:(c.trimEnd||d)}:c));URL.revokeObjectURL(u);};}});}
  function update(id,patch){setClips(p=>p.map(c=>c.id===id&&!c.locked?{...c,...patch}:c));}
  function remove(id){setClips(p=>p.filter(c=>c.id!==id));if(selected===id)setSelected("");}
  function move(id,dir){setClips(p=>{const i=p.findIndex(c=>c.id===id),j=i+dir;if(i<0||j<0||j>=p.length||p[i].locked||p[j].locked)return p;const a=[...p];[a[i],a[j]]=[a[j],a[i]];return a;});}
  function split(){if(!active||active.kind==="audio"||active.locked)return;const c=clips.find(x=>x.id===active.id),local=time-active.offset;if(!c||local<.35||c.duration-local<.35)return;const left={...c,id:uid(),duration:local},right={...c,id:uid(),start:c.start+local,duration:c.duration-local,caption:""};setClips(p=>{const i=p.findIndex(x=>x.id===c.id);return[...p.slice(0,i),left,right,...p.slice(i+1)];});setSelected(right.id);}

  function addSubtitle(){const text=captionText.trim(),start=Number(subStart),end=Number(subEnd);if(!text||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start){setError("Проверь текст и таймкоды субтитра.");return;}setSubtitles(p=>[...p,{id:uid(),start,end,text,hidden:false}].sort((a,b)=>a.start-b.start));setCaptionText("");setError("");}
  function importSrt(file){const reader=new FileReader();reader.onload=()=>{const parsed=parseSrt(String(reader.result||""));if(!parsed.length){setError("Не удалось распознать SRT. Проверь формат файла.");return;}setSubtitles(parsed);setAssistant(`Импортировано субтитров: ${parsed.length}.`);};reader.readAsText(file);}
  function exportSrt(){const body=subtitles.map((s,i)=>`${i+1}\n${toSrtTime(s.start)} --> ${toSrtTime(s.end)}\n${s.text}`).join("\n\n");const blob=new Blob([body],{type:"text/plain;charset=utf-8"});downloadBlob(blob,"nexora-subtitles.srt");}
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob);urlsRef.current.push(url);const a=document.createElement("a");a.href=url;a.download=name;a.click();}

  async function makeCaption(){if(!chosen)return;setBusy(true);setError("");try{const r=await fetch("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"general",prompt:`Write a short accurate subtitle/caption, maximum 8 words, for a clip named: ${chosen.name}. Return only the text.`})});const d=await r.json();if(!r.ok)throw new Error(d.error||"AI-помощник недоступен");setCaptionText(String(d.text||"").trim().replace(/^["'«]|["'»]$/g,""));setAssistant("AI предложил текст. Это не распознавание речи — проверь надпись самостоятельно.");}catch(e){setError(e.message);}finally{setBusy(false);}}

  async function decodeAudioTracks(ctx){const tracks=clips.filter(c=>c.kind==="audio"&&!c.muted&&c.volume>0);const decoded=[];for(const c of tracks){try{const buffer=await ctx.decodeAudioData(await c.file.arrayBuffer());decoded.push({clip:c,buffer});}catch{throw new Error(`Не удалось прочитать аудио: ${c.name}`);}}return decoded;}

  async function exportVideo(){if(!visualClips.length){setError("Добавь хотя бы одно видео или изображение.");return;}const canvas=canvasRef.current;if(!canvas?.captureStream||!window.MediaRecorder){setError("Этот браузер не поддерживает экспорт видео. Попробуй актуальный Chrome.");return;}setExporting(true);setPlaying(false);setError("");let ctx,stream,recorder;try{
      const AudioCtx=window.AudioContext||window.webkitAudioContext;ctx=new AudioCtx();await ctx.resume();const decoded=await decodeAudioTracks(ctx);const audioDest=ctx.createMediaStreamDestination();decoded.forEach(({clip,buffer})=>{const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;gain.gain.value=clip.volume*(clip.role==="music"?musicVolume:voiceVolume);source.connect(gain).connect(audioDest);const trimStart=clamp(Number(clip.trimStart)||0,0,buffer.duration),trimEnd=clamp(Number(clip.trimEnd)||buffer.duration,trimStart,buffer.duration),when=ctx.currentTime+Math.max(0,clip.start);if(trimEnd>trimStart)source.start(when,trimStart,trimEnd-trimStart);});
      stream=canvas.captureStream(30);audioDest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));if(!mime)throw new Error("Браузер не поддерживает экспорт WebM.");recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8_000_000,audioBitsPerSecond:192_000});const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};const done=new Promise(resolve=>{recorder.onstop=()=>resolve(new Blob(chunks,{type:mime}));});recorder.start(250);
      const fps=30,total=Math.ceil(duration*fps);for(let frame=0;frame<total;frame++){const t=frame/fps;setTime(t);const c=(()=>{let sum=0;for(const item of visualClips){if(t>=sum&&t<sum+item.duration)return{...item,localTime:t-sum};sum+=item.duration;}return visualClips.at(-1);})();if(c?.kind==="video"){const v=videoRef.current;if(v){if(v.src!==c.url)v.src=c.url;const target=c.start+c.localTime;if(v.readyState>=2&&Math.abs(v.currentTime-target)>.12){v.currentTime=target;await new Promise(res=>{v.onseeked=res;setTimeout(res,120);});}if(v.readyState<2)await new Promise(res=>{v.onloadeddata=res;setTimeout(res,180);});}}else if(c?.kind==="image"){const img=imageRef.current;if(img&&img.src!==c.url){img.src=c.url;await new Promise(res=>{img.onload=res;setTimeout(res,120);});}}await new Promise(res=>setTimeout(res,1000/fps));}
      recorder.stop();const blob=await done;downloadBlob(blob,"nexora-edit-with-audio.webm");setAssistant("Экспорт завершён: видео и добавленные аудиодорожки сведены в WebM. MP4 пока не поддерживается.");}
    catch(e){if(recorder?.state==="recording")recorder.stop();setError(e.message||"Не удалось экспортировать проект.");}
    finally{stream?.getTracks().forEach(t=>t.stop());if(ctx)await ctx.close().catch(()=>{});setExporting(false);}}

  const visualCount=visualClips.length,audioClips=clips.filter(c=>c.kind==="audio");
  return <section className="workspace editor-workspace">
    <div className="editor-head"><div><div className="eyebrow">NEXORA / LOCAL CREATIVE ENGINE</div><h2>AI Video Editor</h2><p className="muted">Монтаж, музыка, голос и субтитры в браузере. Файлы обрабатываются локально; внешние платные API для базового монтажа не нужны.</p></div><span className="editor-local-badge">● LOCAL EDITING</span></div>
    <div className="editor-toolbar"><button onClick={importCreatorProject}>Импортировать из Creator Studio ↙</button><label className="editor-upload">＋ Импорт медиа<input type="file" accept="video/*,image/*,audio/*" multiple onChange={e=>{addFiles(e.target.files);e.target.value="";}}/></label><label className="fieldlabel editor-ratio">ФОРМАТ<select value={ratio} onChange={e=>{setRatio(e.target.value);const c=canvasRef.current;if(c){const dims=e.target.value==="9:16"?[720,1280]:e.target.value==="1:1"?[1080,1080]:[1280,720];c.width=dims[0];c.height=dims[1];}}}><option value="9:16">Shorts · 9:16</option><option value="16:9">YouTube · 16:9</option><option value="1:1">Square · 1:1</option></select></label><button className="primary" disabled={exporting||!visualCount} onClick={exportVideo}>{exporting?"Рендерим…":"Экспортировать видео ↗"}</button></div>
    <div className="editor-stage"><div className="editor-preview"><canvas ref={canvasRef} width={720} height={1280}/><video ref={videoRef} muted playsInline style={{display:"none"}}/><img ref={imageRef} alt="" style={{display:"none"}}/></div><div className="editor-inspector"><div className="eyebrow">PREVIEW CONTROLS</div><div className="editor-playrow"><button onClick={()=>setPlaying(p=>!p)}>{playing?"Ⅱ Пауза":"▶ Воспроизвести"}</button><button onClick={()=>setTime(0)}>↺ В начало</button><span>{fmt(time)} / {fmt(duration)}</span></div><input className="editor-scrub" type="range" min="0" max={Math.max(duration,.1)} step=".05" value={Math.min(time,duration)} onChange={e=>setTime(Number(e.target.value))}/>
      <div className="eyebrow">SUBTITLE EDITOR</div><textarea className="editor-caption" value={captionText} onChange={e=>setCaptionText(e.target.value)} placeholder="Текст субтитра…"/><div className="editor-time-fields"><label>Начало, сек.<input type="number" min="0" step=".1" value={subStart} onChange={e=>setSubStart(e.target.value)}/></label><label>Конец, сек.<input type="number" min="0" step=".1" value={subEnd} onChange={e=>setSubEnd(e.target.value)}/></label></div><div className="editor-caption-actions"><button onClick={addSubtitle}>＋ Добавить субтитр</button><button onClick={makeCaption} disabled={!chosen||busy}>{busy?"Думаю…":"✦ AI текст"}</button></div><div className="editor-caption-actions"><label className="editor-upload small">Импорт SRT<input type="file" accept=".srt,text/plain" onChange={e=>{if(e.target.files?.[0])importSrt(e.target.files[0]);e.target.value="";}}/></label><button onClick={exportSrt} disabled={!subtitles.length}>Экспорт SRT</button></div>
      <div className="eyebrow audio-heading">AUDIO MIXER</div><label className="editor-range-label">Музыка <b>{Math.round(musicVolume*100)}%</b><input type="range" min="0" max="1" step=".01" value={musicVolume} onChange={e=>setMusicVolume(Number(e.target.value))}/></label><label className="editor-range-label">Голос / эффекты <b>{Math.round(voiceVolume*100)}%</b><input type="range" min="0" max="1" step=".01" value={voiceVolume} onChange={e=>setVoiceVolume(Number(e.target.value))}/></label>
      {assistant&&<p className="editor-assistant-note">{assistant}</p>}{error&&<div className="errorbox">{error}</div>}</div></div>
    <div className="editor-timeline-head"><div><div className="eyebrow">MULTI-TRACK TIMELINE</div><b>{visualCount} видео/изображений · {audioClips.length} аудио · {subtitles.length} субтитров · {fmt(duration)}</b></div><div className="editor-tools"><button onClick={split} disabled={!active||active.kind==="audio"||active.locked}>✂ Разделить по курсору</button><button onClick={()=>chosen&&remove(chosen.id)} disabled={!chosen||chosen.locked}>Удалить</button></div></div>
    <div className="editor-track"><div className="editor-track-label">VIDEO / IMAGE</div><div className="editor-track-items">{visualClips.length?visualClips.map(c=><div key={c.id} className={selected===c.id?"editor-clip selected":"editor-clip"} style={{flexGrow:c.duration,flexBasis:Math.max(90,c.duration*34)}}><button className="editor-clip-main" onClick={()=>{setSelected(c.id);let start=0;for(const item of visualClips){if(item.id===c.id)break;start+=item.duration;}setTime(start);}}><b>{c.kind==="video"?"▣":"▧"} {c.name}</b><small>{fmt(c.duration)}</small></button><div className="editor-clip-controls"><button title={c.locked?"Разблокировать":"Заблокировать"} onClick={()=>setClips(p=>p.map(x=>x.id===c.id?{...x,locked:!x.locked}:x))}>{c.locked?"🔒":"🔓"}</button><button title="Удалить" onClick={()=>remove(c.id)} disabled={c.locked}>×</button></div></div>):<div className="editor-empty-track">Импортируй видео или изображения</div>}</div></div>
    <div className="editor-track audio"><div className="editor-track-label">MUSIC / VOICE / SFX</div><div className="editor-track-items">{audioClips.length?audioClips.map(c=><div key={c.id} className={selected===c.id?"editor-clip selected":"editor-clip"}><button className="editor-clip-main" onClick={()=>setSelected(c.id)}><b>♫ {c.name}</b><small>{fmt(c.duration)} · {c.role==="music"?"Музыка":"Голос/эффект"}</small></button><div className="editor-audio-controls"><select aria-label="Тип аудио" value={c.role} onChange={e=>update(c.id,{role:e.target.value})}><option value="music">Музыка</option><option value="voice">Голос</option><option value="sfx">Эффект</option></select><label>Уровень <input type="range" min="0" max="1" step=".05" value={c.volume} onChange={e=>update(c.id,{volume:Number(e.target.value)})}/></label><label>Старт на таймлайне, сек. <input type="number" min="0" max="600" step=".1" value={c.start||0} onChange={e=>update(c.id,{start:Math.max(0,Number(e.target.value)||0)})}/></label><label>Обрезка начала, сек. <input type="number" min="0" max={c.duration} step=".1" value={c.trimStart||0} onChange={e=>update(c.id,{trimStart:clamp(Number(e.target.value)||0,0,Math.max(0,(c.trimEnd||c.duration)-.1))})}/></label><label>Обрезка конца, сек. <input type="number" min=".1" max={c.duration} step=".1" value={c.trimEnd||c.duration} onChange={e=>update(c.id,{trimEnd:clamp(Number(e.target.value)||c.duration,(c.trimStart||0)+.1,c.duration)})}/></label><button onClick={()=>update(c.id,{muted:!c.muted})}>{c.muted?"Включить":"Mute"}</button><button onClick={()=>setClips(p=>p.map(x=>x.id===c.id?{...x,locked:!x.locked}:x))}>{c.locked?"🔒":"🔓"}</button><button onClick={()=>remove(c.id)} disabled={c.locked}>×</button></div></div>):<div className="editor-empty-track">Импортируй MP3, WAV, M4A или другой поддерживаемый браузером аудиофайл</div>}</div></div>
    <div className="editor-track subtitles"><div className="editor-track-label">SUBTITLES</div><div className="editor-track-items">{subtitles.length?subtitles.map(s=><div key={s.id} className="editor-clip subtitle-clip"><button className="editor-clip-main" onClick={()=>{setTime(s.start);setCaptionText(s.text);setSubStart(String(s.start));setSubEnd(String(s.end));}}><b>{s.text}</b><small>{fmt(s.start)}–{fmt(s.end)}</small></button><button onClick={()=>setSubtitles(p=>p.map(x=>x.id===s.id?{...x,hidden:!x.hidden}:x))}>{s.hidden?"Показать":"Скрыть"}</button><button onClick={()=>setSubtitles(p=>p.filter(x=>x.id!==s.id))}>×</button></div>):<div className="editor-empty-track">Добавляй субтитры вручную или импортируй SRT</div>}</div></div>
    <div className="editor-clip-list">{clips.map((c,i)=><div key={c.id} className="editor-list-row"><span>{i+1}. {c.name}</span><span>{c.kind} · {fmt(c.duration)}</span><div><button onClick={()=>move(c.id,-1)} disabled={i===0||c.locked||clips[i-1]?.locked}>↑</button><button onClick={()=>move(c.id,1)} disabled={i===clips.length-1||c.locked||clips[i+1]?.locked}>↓</button><button onClick={()=>setClips(p=>p.map(x=>x.id===c.id?{...x,locked:!x.locked}:x))}>{c.locked?"🔒":"🔓"}</button><button onClick={()=>remove(c.id)} disabled={c.locked}>×</button></div></div>)}</div>
    <p className="editor-footnote">Creator Studio handoff: сцены передаются как монтажные карточки, текст сцен — в субтитры, аудиофайлы — в отдельные дорожки. Есть reorder, split, mute/lock, микширование дорожек в WebM и импорт/экспорт SRT. Автоматическое распознавание речи и MP4-экспорт пока не реализованы; AI-текстовый помощник не выдаётся за speech-to-text.</p>
  </section>;
}
