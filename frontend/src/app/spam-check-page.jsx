import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ShieldCheck,Sparkles,Copy,Check,RotateCcw,AlertTriangle,Loader2,MailCheck,ClipboardPaste} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {request} from '../legacy/controllers';
import {cn} from '@/lib/utils';

// Spam checker: Gemini reviews a pasted email; three agent cursors apply its edits on the page.
const AGENTS={
  deliverability:{name:'Deliverability',color:'#e11d48',tint:'bg-rose-50 text-rose-800 decoration-rose-400'},
  tone:{name:'Tone',color:'#7c3aed',tint:'bg-violet-50 text-violet-800 decoration-violet-400'},
  clarity:{name:'Clarity',color:'#2563eb',tint:'bg-blue-50 text-blue-800 decoration-blue-400'},
};
const SEVERITY={high:'bg-rose-50 text-rose-700 border-rose-200',medium:'bg-amber-50 text-amber-800 border-amber-200',low:'bg-zinc-50 text-zinc-700 border-zinc-200'};
const SAMPLE=`Subject: FREE trial - ACT NOW!!!

Hi {{first_name}},

I hope this email finds you well!!! We are the #1 BEST platform for growing your business and we GUARANTEE 300% more leads in just 7 days, 100% risk-free.

Click here to claim your free offer: http://bit.ly/xyz123
Click here to book a demo: http://bit.ly/abc987

This is a limited time offer so act now before it's gone!

Thanks`;
const TYPE_MS=24,MOVE_MS=700,SELECT_MS=420;
const reduceMotion=()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

function RiskMeter({score}){
  const level=score>=60?['High risk','#e11d48']:score>=30?['Some risk','#d97706']:['Looks safe','#059669'];
  const r=34,c=2*Math.PI*r;
  return <div className="flex items-center gap-4">
    <span className="relative flex size-20 items-center justify-center"><svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90"><circle cx="40" cy="40" r={r} fill="none" stroke="#f1f1f4" strokeWidth="7"/><circle cx="40" cy="40" r={r} fill="none" stroke={level[1]} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${score/100*c} ${c}`} className="ring-draw"/></svg><span className="text-xl font-semibold tabular-nums">{score}</span></span>
    <span><span className="block text-sm font-semibold" style={{color:level[1]}}>{level[0]}</span><span className="block text-xs text-muted-foreground">Spam risk out of 100</span></span>
  </div>;
}

function EditingDoc({text,edits,onDone}){
  const root=useRef(null),targets=useRef({});
  const reduce=reduceMotion();
  const [state,setState]=useState(()=>reduce?Object.fromEntries(edits.map((e,i)=>[i,{typed:e.replace,phase:'done'}])):{});
  const [cursors,setCursors]=useState({});
  const segments=useMemo(()=>{const out=[];let pos=0;[...edits.map((e,i)=>({...e,i}))].sort((a,b)=>a.at-b.at).forEach(e=>{if(e.at>pos)out.push(text.slice(pos,e.at));out.push(e);pos=e.at+e.find.length;});if(pos<text.length)out.push(text.slice(pos));return out;},[text,edits]);
  const point=(i,caret)=>{const el=targets.current[i+(caret?':c':'')]||targets.current[i],box=root.current;if(!el||!box)return null;const rects=[...el.getClientRects()];if(!rects.length)return null;const r=caret?rects[rects.length-1]:rects[0],b=box.getBoundingClientRect();return {x:(caret?r.right:r.left+4)-b.left,y:r.top-b.top+r.height*0.55};};
  useEffect(()=>{
    if(reduce){onDone?.();return;}
    let cancelled=false;const timers=[];const wait=ms=>new Promise(res=>timers.push(setTimeout(res,ms)));
    const set=(a,p)=>!cancelled&&setCursors(c=>({...c,[a]:{...c[a],...p}}));
    const move=(a,i,caret,extra={})=>{const p=point(i,caret);if(p)set(a,{...p,visible:true,...extra});};
    const run=async(agent,delay)=>{
      const mine=edits.map((e,i)=>({...e,i})).filter(e=>e.category===agent);if(!mine.length)return;
      await wait(delay);
      for(const e of mine){
        if(cancelled)return;
        move(agent,e.i,false,{status:'Reviewing',active:false});await wait(MOVE_MS);
        setState(s=>({...s,[e.i]:{typed:'',phase:'select'}}));move(agent,e.i,true,{status:e.reason.slice(0,48),active:true});await wait(SELECT_MS);
        for(let k=1;k<=e.replace.length;k++){if(cancelled)return;setState(s=>({...s,[e.i]:{typed:e.replace.slice(0,k),phase:'typing'}}));await wait(TYPE_MS);move(agent,e.i,true);}
        setState(s=>({...s,[e.i]:{typed:e.replace,phase:'done'}}));set(agent,{status:'Fixed',active:false});await wait(350);
      }
      set(agent,{status:'Done'});await wait(700);set(agent,{visible:false});
    };
    Promise.all([run('deliverability',200),run('tone',700),run('clarity',1200)]).then(()=>!cancelled&&onDone?.());
    return()=>{cancelled=true;timers.forEach(clearTimeout);};
  },[]);
  const ref=k=>el=>{targets.current[k]=el;};
  return <div ref={root} className="relative overflow-hidden p-5 text-[15px] leading-7 whitespace-pre-wrap sm:p-6">
    {segments.map((seg,n)=>{
      if(typeof seg==='string')return <React.Fragment key={n}>{seg}</React.Fragment>;
      const st=state[seg.i],agent=AGENTS[seg.category];
      if(!st)return <span key={n} ref={ref(seg.i)}>{seg.find}</span>;
      if(st.phase==='select')return <span key={n} ref={ref(seg.i)} className="rounded-[3px]" style={{background:`${agent.color}22`,boxShadow:`inset 0 -2px ${agent.color}`}}><span ref={ref(seg.i+':c')}>{seg.find}</span></span>;
      return <span key={n} ref={ref(seg.i)} title={seg.reason}><span className="text-muted-foreground line-through decoration-1">{seg.find}</span>{(seg.replace||st.phase!=='done')&&<>{' '}<span className={cn('rounded-[3px] px-0.5 underline decoration-2 underline-offset-2',agent.tint)}><span ref={ref(seg.i+':c')}>{st.typed}</span>{st.phase==='typing'&&<span className="ml-px inline-block h-[1.05em] w-[1.5px] translate-y-[2px] align-baseline" style={{background:agent.color}}/>}</span></>}</span>;
    })}
    {Object.entries(cursors).map(([key,c])=>c.x!=null&&<div key={key} aria-hidden="true" className={cn('pointer-events-none absolute top-0 left-0 z-10 ease-[cubic-bezier(.22,1,.36,1)]',c.visible?'opacity-100':'opacity-0')} style={{transform:`translate(${c.x}px,${c.y}px)`,transitionProperty:'transform,opacity',transitionDuration:c.active?'110ms,300ms':`${MOVE_MS}ms,400ms`}}>
      <svg width="18" height="20" viewBox="0 0 18 20" className="-translate-x-[2px] -translate-y-[2px] drop-shadow-sm"><path d="M1.5 1.5 L16 9.2 L9.6 10.9 L6.6 17.8 Z" fill={AGENTS[key].color} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round"/></svg>
      <div className="mt-0.5 ml-3 w-max max-w-56 rounded-lg px-2 py-1 text-[11px] leading-4 whitespace-normal text-white shadow-md" style={{background:AGENTS[key].color}}><div className="font-medium">{AGENTS[key].name}</div>{c.status&&<div className="truncate text-white/90">{c.status}</div>}</div>
    </div>)}
  </div>;
}

export function SpamCheckPage(){
  const [text,setText]=useState(''),[report,setReport]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[animDone,setAnimDone]=useState(false),[view,setView]=useState('edits'),[copied,setCopied]=useState(false);
  const check=async()=>{if(busy)return;if(text.trim().length<20){setError('Paste an email of at least 20 characters.');return;}
    setBusy(true);setError('');setReport(null);setAnimDone(false);setView('edits');
    try{const r=await request('/spam-check',{text:text.replace(/\r\n/g,'\n').trim()});setReport({...r,source:text.replace(/\r\n/g,'\n').trim()});}catch(e){setError(e.message);}finally{setBusy(false);}};
  const reset=()=>{setReport(null);setAnimDone(false);setError('');};
  const copy=async()=>{try{await navigator.clipboard.writeText(report.improved);setCopied(true);setTimeout(()=>setCopied(false),1500);}catch{setError('Copy is blocked here. Select the text and copy it instead.');}};
  const counts=report?Object.fromEntries(Object.keys(AGENTS).map(k=>[k,report.edits.filter(e=>e.category===k).length])):{};

  return <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
    <section className="dash-rise flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card lg:max-h-[calc(100svh-16.5rem)]">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-5">
        <MailCheck className="size-4 text-violet-600"/><span className="text-sm font-medium">{report?'Reviewed email':'Your email'}</span>
        {report&&<span className="flex -space-x-1.5">{Object.entries(AGENTS).map(([k,a])=><span key={k} title={a.name} className="flex size-6 items-center justify-center rounded-full border-2 border-card text-[10px] font-semibold text-white" style={{background:a.color}}>{a.name[0]}</span>)}</span>}
        <div className="ml-auto flex items-center gap-2">
          {report&&animDone&&<div className="flex h-8 rounded-lg bg-muted p-0.5 text-xs" role="tablist" aria-label="View">{[['edits','Edits'],['clean','Clean copy']].map(([v,l])=><button key={v} role="tab" aria-selected={view===v} onClick={()=>setView(v)} className={cn('h-7 rounded-md px-3 font-medium',view===v?'bg-background shadow-sm':'text-muted-foreground hover:text-foreground')}>{l}</button>)}</div>}
          {report?<Button variant="outline" size="sm" onClick={reset}><RotateCcw/>New email</Button>:<Button variant="outline" size="sm" onClick={()=>{setText(SAMPLE);setError('');}}><ClipboardPaste/>Try a sample</Button>}
        </div>
      </div>
      {!report?<>
        <label htmlFor="spam-text" className="sr-only">Paste your email</label>
        <textarea id="spam-text" value={text} onChange={e=>{setText(e.target.value);setError('');}} onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))check();}} maxLength={8000} rows={14} disabled={busy} placeholder={'Paste your email or template here, subject line included.\n\nSubject: Quick idea for {{company}}\n\nHi {{first_name}}, …'} className="block min-h-72 w-full resize-y bg-transparent p-5 text-[15px] leading-7 outline-none placeholder:text-muted-foreground/80 sm:p-6"/>
        <div className="flex flex-wrap items-center gap-3 border-t px-4 py-3 sm:px-5">
          <span className="text-xs text-muted-foreground tabular-nums">{text.length.toLocaleString()} / 8,000</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">· Ctrl + Enter to check</span>
          <Button className="ml-auto bg-violet-600 text-white hover:bg-violet-700" onClick={check} disabled={busy}>{busy?<Loader2 className="animate-spin"/>:<ShieldCheck/>}{busy?'Checking…':'Check for spam'}</Button>
        </div>
      </>:view==='clean'&&animDone?<div className="min-h-0 flex-1 overflow-y-auto p-5 text-[15px] leading-7 whitespace-pre-wrap sm:p-6">{report.improved}</div>
      :report.edits.length?<div className="min-h-0 flex-1 overflow-y-auto"><EditingDoc key={report.source} text={report.source} edits={report.edits} onDone={()=>setAnimDone(true)}/></div>
      :<div className="min-h-0 flex-1 overflow-y-auto p-5 text-[15px] leading-7 whitespace-pre-wrap sm:p-6">{report.source}</div>}
      {error&&<p className="mx-4 mb-4 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:mx-5" role="alert"><AlertTriangle className="mt-0.5 size-4 shrink-0"/>{error}</p>}
    </section>

    <aside className="dash-rise flex flex-col overflow-hidden rounded-2xl border bg-card lg:sticky lg:top-4 lg:max-h-[calc(100svh-16.5rem)]" style={{animationDelay:'80ms'}}>
      <section className="shrink-0 p-5">
        {report?<><RiskMeter score={report.score}/><p className="mt-4 text-sm leading-6">{report.verdict}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">{Object.entries(AGENTS).map(([k,a])=><div key={k} className="rounded-lg bg-muted/60 px-2.5 py-2"><span className="block text-lg leading-6 font-semibold tabular-nums">{counts[k]}</span><span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="size-1.5 rounded-full" style={{background:a.color}}/>{a.name}</span></div>)}</div>
          <Button className="mt-4 w-full" onClick={copy} disabled={!report.improved}>{copied?<Check/>:<Copy/>}{copied?'Copied':'Copy improved email'}</Button>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">Checked with {report.model}{report.fallback?' (fallback)':''}</p></>
        :busy?<div className="flex items-center gap-3 py-2"><span className="flex size-10 items-center justify-center rounded-xl bg-violet-50"><Sparkles className="size-5 animate-pulse text-violet-600"/></span><span><span className="block text-sm font-medium">Gemini is reviewing</span><span className="block text-xs text-muted-foreground">Trigger words, links, claims, tone</span></span></div>
        :<><p className="text-sm font-semibold">What gets checked</p><ul className="mt-3 flex flex-col gap-2.5 text-sm">{[['deliverability','Spam words, caps, links, “Re:” tricks'],['tone','Hype, unverifiable claims, pushy urgency'],['clarity','Length, one clear ask, placeholders, grammar']].map(([k,t])=><li key={k} className="flex gap-2.5"><span className="mt-1.5 size-2 shrink-0 rounded-full" style={{background:AGENTS[k].color}}/><span><b className="font-medium">{AGENTS[k].name}</b><span className="block text-muted-foreground">{t}</span></span></li>)}</ul><p className="mt-4 text-xs text-muted-foreground">Your email is sent to Gemini for review and is not saved.</p></>}
      </section>
      {report?.issues?.length>0&&<section className="flex min-h-0 flex-1 flex-col border-t">
        <p className="flex items-center justify-between px-5 pt-4 pb-2 text-sm font-semibold">Issues found<span className="text-xs font-normal text-muted-foreground tabular-nums">{report.issues.length}</span></p>
        <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">{report.issues.map((i,n)=><li key={n} className="flex gap-3 rounded-lg px-2 py-2.5 hover:bg-muted/50">
          <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{background:AGENTS[i.category].color}}/>
          <span className="min-w-0 text-sm leading-5"><span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn('rounded border px-1 py-px text-[10px] font-semibold tracking-wide uppercase',SEVERITY[i.severity])}>{i.severity}</span>{AGENTS[i.category].name}</span><span className="mt-1 block">{i.message}</span></span>
        </li>)}</ul>
      </section>}
    </aside>
  </div>;
}
