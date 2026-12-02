import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Search,UserSearch,Target,BadgeCheck,PenLine,Globe,Workflow,User,Check,Loader2,Clock,AlertTriangle,ChevronRight,Sparkles,Mail,Database} from 'lucide-react';
import {cn} from '@/lib/utils';

// Original agent visualisations for research runs: a flame graph of one run, a fleet of runs with
// their sub-agents, and a live graph of agents and the tools they call. All take data props; the
// defaults are labelled example data.
const reduceMotion=()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmtTime=s=>s>=60?`${Math.floor(s/60)}m ${String(Math.round(s%60)).padStart(2,'0')}s`:`${Math.round(s)}s`;
const fmtCost=v=>`$${v.toFixed(2)}`;
const KIND={
  agent:{bar:'bg-violet-100 text-violet-900 hover:bg-violet-200',dot:'bg-violet-500'},
  llm:{bar:'bg-sky-100 text-sky-900 hover:bg-sky-200',dot:'bg-sky-500'},
  tool:{bar:'bg-amber-100 text-amber-900 hover:bg-amber-200',dot:'bg-amber-500'},
  you:{bar:'bg-zinc-200 text-zinc-800 hover:bg-zinc-300',dot:'bg-zinc-500'},
  failed:{bar:'bg-rose-100 text-rose-800 hover:bg-rose-200',dot:'bg-rose-500'},
};

// ─── Flame graph ────────────────────────────────────────────────────────────
export const EXAMPLE_RUN={name:'Research run',kind:'agent',start:0,dur:96,cost:0,children:[
  {name:'Finder',kind:'agent',start:1,dur:24,children:[
    {name:'brief → criteria',kind:'tool',start:1,dur:2,cost:0},
    {name:'treg.people.search',kind:'tool',start:4,dur:19,cost:0.30},
  ]},
  {name:'You · confirm list',kind:'you',start:26,dur:9},
  {name:'Qualifier',kind:'agent',start:36,dur:18,children:[
    {name:'gemini · fit score',kind:'llm',start:37,dur:8,cost:0.03},
    {name:'gemini · fit score',kind:'llm',start:46,dur:7,cost:0.03},
  ]},
  {name:'Enricher',kind:'agent',start:55,dur:22,children:[
    {name:'treg.email.find',kind:'tool',start:56,dur:6,cost:0.04},
    {name:'treg.email.find',kind:'tool',start:63,dur:5,cost:0.04},
    {name:'treg.email.find',kind:'failed',start:69,dur:3,cost:0,note:'No email found · not charged'},
    {name:'treg.email.find',kind:'tool',start:73,dur:4,cost:0.04},
  ]},
  {name:'Writer',kind:'agent',start:78,dur:18,children:[
    {name:'web context',kind:'tool',start:78,dur:7,cost:0.02,children:[{name:'gemini · summarise',kind:'llm',start:81,dur:4,cost:0.01}]},
    {name:'claude · draft',kind:'llm',start:86,dur:5,cost:0.01},
    {name:'claude · draft',kind:'llm',start:91,dur:5,cost:0.01},
  ]},
]};
const totalCost=n=>(n.cost||0)+(n.children||[]).reduce((s,c)=>s+totalCost(c),0);
// Lay a tree out by time (its own start/dur) or by cost (children packed left to right).
const layout=(node,metric,x0=0,depth=0,out=[],path=[])=>{
  const w=metric==='time'?node.dur:Math.max(totalCost(node),0.004);
  const x=metric==='time'?node.start:x0;
  const item={node,x,w,depth,path:[...path,node]};out.push(item);
  let cx=x;(node.children||[]).forEach(child=>{const c=layout(child,metric,cx,depth+1,out,item.path);cx+=c.w;});
  return item;
};

export function AgentFlameGraph({run=EXAMPLE_RUN,title='Founders · India',example=true,className=''}){
  const [metric,setMetric]=useState('time');
  const [focus,setFocus]=useState(null);
  const [query,setQuery]=useState('');
  const [now,setNow]=useState(()=>reduceMotion()?run.dur:0);
  const items=useMemo(()=>{const out=[];layout(run,metric,0,0,out);return out;},[run,metric]);
  const root=items[0];
  const f=items.find(i=>i.node===focus)||root;
  const live=metric==='time'&&now<run.dur;
  useEffect(()=>{
    if(reduceMotion())return;let frame,start;
    const tick=t=>{start??=t;const s=((t-start)/1000)*12;setNow(Math.min(run.dur,s));if(s<run.dur+30)frame=requestAnimationFrame(tick);else{start=t;setNow(0);frame=requestAnimationFrame(tick);}};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[run]);
  const depth=Math.max(...items.map(i=>i.depth))+1;
  const matches=query.trim()?items.filter(i=>i.node.name.toLowerCase().includes(query.trim().toLowerCase())):[];
  const matchCost=matches.reduce((s,i)=>s+(i.node.cost||0),0);
  const ticks=metric==='time'?[0,0.25,0.5,0.75,1].map(t=>f.x+t*f.w):[];
  const shownNow=metric==='time'?now:Infinity;
  return <div className={cn('overflow-hidden rounded-2xl border bg-card text-left',className)}>
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
      <div className="min-w-0"><div className="flex items-center gap-2 text-sm font-medium">{title}{live?<span className="flex items-center gap-1 rounded-full bg-blue-50 px-1.5 text-[11px] text-blue-700"><span className="size-1.5 animate-pulse rounded-full bg-blue-500"/>Live</span>:<span className="rounded-full bg-emerald-50 px-1.5 text-[11px] text-emerald-700">Done</span>}{example&&<span className="rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground">Example</span>}</div>
        <p className="text-xs text-muted-foreground tabular-nums">{fmtTime(Math.min(now,run.dur))} · {fmtCost(totalCost(run))} · {items.filter(i=>!i.node.children).length} calls</p></div>
      <div className="ml-auto flex rounded-lg bg-muted p-0.5 text-xs" role="tablist" aria-label="Block width">
        {[['time','Time'],['cost','Cost']].map(([id,label])=><button key={id} role="tab" aria-selected={metric===id} onClick={()=>{setMetric(id);setFocus(null);}} className={cn('h-7 rounded-md px-3 font-medium transition-colors',metric===id?'bg-background shadow-sm':'text-muted-foreground hover:text-foreground')}>{label}</button>)}
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2 px-4 pt-3 text-xs">
      <nav className="flex min-w-0 items-center gap-1" aria-label="Zoom path">{f.path.map((n,i)=><React.Fragment key={i}>{i>0&&<ChevronRight className="size-3 text-muted-foreground"/>}<button onClick={()=>setFocus(n===run?null:n)} className={cn('truncate rounded px-1 py-0.5 hover:bg-muted',i===f.path.length-1?'font-medium':'text-muted-foreground')}>{n.name}</button></React.Fragment>)}
        {f===root&&<span className="pl-1 text-muted-foreground">Click a block to zoom in</span>}</nav>
      <label className="ml-auto flex h-7 w-44 items-center gap-1.5 rounded-md bg-muted px-2 text-muted-foreground"><Search className="size-3.5"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a call" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" aria-label="Find a call"/></label>
    </div>
    {matches.length>0&&<p className="px-4 pt-2 text-xs text-muted-foreground"><b className="font-medium text-foreground">{matches.length}</b> matching calls · {fmtCost(matchCost)} of {fmtCost(totalCost(run))}</p>}
    <div className="px-4 pt-2 pb-4">
      {metric==='time'&&<div className="relative h-5 text-[10px] text-muted-foreground tabular-nums">{ticks.map((t,i)=><span key={i} className={cn('absolute top-0 whitespace-nowrap',i===4?'-translate-x-full':i>0&&'-translate-x-1/2')} style={{left:`${(t-f.x)/f.w*100}%`}}>{fmtTime(t)}</span>)}</div>}
      <div className="relative" style={{height:depth*26}}>
        {metric==='time'&&ticks.slice(1,4).map((t,i)=><span key={i} className="absolute inset-y-0 w-px bg-border/70" style={{left:`${(t-f.x)/f.w*100}%`}}/>)}
        {items.map((item,i)=>{
          const {node}=item;if(metric==='time'&&node.start>shownNow)return null;
          const end=Math.min(item.x+item.w,metric==='time'?Math.max(shownNow,item.x):Infinity);
          const left=(item.x-f.x)/f.w,width=(end-item.x)/f.w;
          if(left+width<=0||left>=1||item.depth<f.path.length-1&&!f.path.includes(node))return null;
          const k=KIND[node.kind],dim=matches.length&&!matches.includes(item);
          const running=metric==='time'&&shownNow<item.x+item.w;
          const label=`${node.name} · ${fmtTime(node.dur)}${totalCost(node)?` · ${fmtCost(totalCost(node))}`:''}${node.note?` · ${node.note}`:''}`;
          return <button key={i} title={label} aria-label={label} onClick={()=>node.children&&setFocus(node===f.node?(f.path[f.path.length-2]===run?null:f.path[f.path.length-2]):node)}
            className={cn('absolute flex h-6 items-center gap-1 overflow-hidden rounded-[5px] px-1.5 text-[11px] whitespace-nowrap duration-300',live?'transition-opacity':'transition-[left,width,opacity]',k.bar,dim&&'opacity-30',running&&'bg-[linear-gradient(90deg,transparent,#ffffff80)]',!node.children&&'cursor-default')}
            style={{left:`calc(${Math.max(0,left)*100}% + 1px)`,width:`calc(${Math.min(width,1-Math.max(0,left))*100}% - 2px)`,top:item.depth*26}}>
            <span className={cn('size-1.5 shrink-0 rounded-full',k.dot)}/>{width*100>6&&<span className="truncate">{node.name}</span>}{width*100>18&&<span className="ml-auto pl-2 tabular-nums opacity-70">{metric==='time'?fmtTime(node.dur):fmtCost(totalCost(node))}</span>}
          </button>;
        })}
        {live&&<span className="absolute -top-1 bottom-0 w-px bg-blue-500" style={{left:`${(now-f.x)/f.w*100}%`}}><span className="absolute -top-0.5 -left-[3px] size-[7px] rounded-full bg-blue-500"/></span>}
      </div>
      <div className="mt-4 grid gap-2 border-t pt-4">
        <p className="text-xs font-medium">Where the money went</p>
        {run.children.map(c=>{const v=totalCost(c),max=Math.max(...run.children.map(totalCost));return <div key={c.name} className="grid grid-cols-[88px_minmax(0,1fr)_44px] items-center gap-2 text-xs"><span className="truncate text-muted-foreground">{c.name}</span><span className="h-1.5 rounded-full bg-muted"><span className={cn('block h-full rounded-full',c.kind==='you'?'bg-zinc-300':'bg-violet-500')} style={{width:`${max?v/max*100:0}%`}}/></span><span className="text-right tabular-nums">{fmtCost(v)}</span></div>;})}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">{[['agent','Agent'],['tool','Provider call'],['llm','Model call'],['you','Waiting on you'],['failed','No result']].map(([k,l])=><span key={k} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-sm',KIND[k].dot)}/>{l}</span>)}</div>
    </div>
  </div>;
}

// ─── Fleet ──────────────────────────────────────────────────────────────────
const STATUS={
  running:{label:'Running',cls:'bg-blue-50 text-blue-700',Icon:Loader2,spin:true},
  done:{label:'Done',cls:'bg-emerald-50 text-emerald-700',Icon:Check},
  needs:{label:'Needs you',cls:'bg-amber-50 text-amber-700',Icon:Clock},
  failed:{label:'Stopped',cls:'bg-rose-50 text-rose-700',Icon:AlertTriangle},
  queued:{label:'Queued',cls:'bg-muted text-muted-foreground',Icon:Clock},
};
const Status=({s})=>{const v=STATUS[s];return <span className={cn('flex h-5 shrink-0 items-center gap-1 rounded-full px-1.5 text-[11px] font-medium',v.cls)}><v.Icon className={cn('size-3',v.spin&&'animate-spin')}/>{v.label}</span>;};
export const EXAMPLE_FLEET=[
  {id:'a',name:'Founders · India',goal:'Find 25 B2B SaaS founders, 10–50 people',status:'running',cost:0.42,mins:6,subs:[
    {name:'Finder',Icon:UserSearch,task:'Treg people search',status:'done',cost:0.30,count:'24 leads'},
    {name:'Qualifier',Icon:Target,task:'Gemini fit scoring',status:'done',cost:0.06,count:'18 strong fits'},
    {name:'Enricher',Icon:BadgeCheck,task:'Email lookup for shortlist',status:'running',cost:0.06,count:'7 of 18'},
    {name:'Writer',Icon:PenLine,task:'Draft 18 introductions',status:'needs',cost:0,count:'Waiting for approval',parent:2},
  ]},
  {id:'b',name:'Agency owners · UK',goal:'12 agency owners who post about hiring',status:'needs',cost:0.21,mins:12,subs:[
    {name:'Finder',Icon:UserSearch,task:'Treg people search',status:'done',cost:0.18,count:'12 leads'},
    {name:'Enricher',Icon:BadgeCheck,task:'Email lookup',status:'needs',cost:0,count:'Confirm $0.48 ceiling'},
  ]},
  {id:'c',name:'Sales leaders · US',goal:'VPs of Sales at Series A companies',status:'done',cost:0.88,mins:31,subs:[
    {name:'Finder',Icon:UserSearch,task:'Treg people search',status:'done',cost:0.40,count:'40 leads'},
    {name:'Qualifier',Icon:Target,task:'Gemini fit scoring',status:'done',cost:0.12,count:'22 strong fits'},
    {name:'Enricher',Icon:BadgeCheck,task:'Email lookup',status:'done',cost:0.24,count:'20 found'},
    {name:'Writer',Icon:PenLine,task:'Drafts with Claude',status:'done',cost:0.12,count:'20 drafts'},
  ]},
  {id:'d',name:'CTOs · Germany',goal:'Engineering leaders at 50–200 people',status:'failed',cost:0.05,mins:2,subs:[
    {name:'Finder',Icon:UserSearch,task:'Treg people search',status:'failed',cost:0.05,count:'Ceiling reached'},
  ]},
];
export function AgentFleet({runs=EXAMPLE_FLEET,example=true,onOpen,className=''}){
  const [open,setOpen]=useState(runs[0]?.id);
  const [tick,setTick]=useState(0);
  useEffect(()=>{if(reduceMotion())return;const t=setInterval(()=>setTick(v=>v+1),1000);return()=>clearInterval(t);},[]);
  const run=runs.find(r=>r.id===open);
  const counts=runs.reduce((a,r)=>({subs:a.subs+r.subs.length,running:a.running+r.subs.filter(s=>s.status==='running').length,needs:a.needs+r.subs.filter(s=>s.status==='needs').length,cost:a.cost+r.cost}),{subs:0,running:0,needs:0,cost:0});
  const live=s=>s==='running'?tick*0.001:0;
  return <div className={cn('@container/fleet rounded-2xl border bg-card p-4 text-left',className)}>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 pb-3 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5 text-sm font-medium text-foreground"><Workflow className="size-4 text-violet-600"/>Research fleet</span>
      {example&&<span className="rounded-full bg-muted px-1.5 text-[11px]">Example</span>}
      <span className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums"><span><b className="font-medium text-foreground">{runs.length}</b> runs · {counts.subs} agents</span>
      <span><b className="font-medium text-foreground">{counts.running}</b> running</span>
      <span><b className="font-medium text-amber-700">{counts.needs}</b> need you</span>
      <span className="font-medium text-foreground">{fmtCost(counts.cost+live('running'))}</span></span>
    </div>
    <div className="grid grid-cols-1 gap-4 @2xl/fleet:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-2">{runs.map(r=>{const active=r.id===open;const needs=r.subs.filter(s=>s.status==='needs').length;
        return <button key={r.id} onClick={()=>{setOpen(r.id);onOpen?.(r);}} aria-expanded={active} className={cn('rounded-xl border p-3 text-left transition-all',active?'border-violet-300 bg-background shadow-[0_0_0_3px_#ede9fe]':'bg-background/60 hover:bg-background hover:shadow-sm',!active&&open&&'opacity-75')}>
          <div className="flex items-center gap-2"><span className="flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-600"><Sparkles className="size-3.5"/></span><span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span><Status s={r.status}/></div>
          <p className="mt-1.5 truncate text-xs text-muted-foreground">{r.goal}</p>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums"><span>{needs?`${needs} needs you`:`${r.subs.filter(s=>s.status==='done').length}/${r.subs.length} agents done`}</span><span className="ml-auto font-medium text-foreground">{fmtCost(r.cost+(r.status==='running'?live('running'):0))}</span><span>· {r.mins+(r.status==='running'?Math.floor(tick/60):0)}m</span></div>
        </button>;})}</div>
      {run&&<div key={run.id} className="animate-in fade-in slide-in-from-left-2 relative flex flex-col gap-2 self-start duration-300">
        {run.subs.map((s,i)=>{const nested=s.parent!=null;return <div key={i} className={cn('relative',nested&&'ml-8')}>
          <span aria-hidden="true" className={cn('absolute top-1/2 h-px bg-violet-200',nested?'-left-4 w-4':'-left-4 hidden w-4 @2xl/fleet:block')}/>
          {nested&&<span aria-hidden="true" className="absolute -top-2 -left-4 h-[calc(50%+8px)] w-px bg-violet-200"/>}
          <div className="rounded-xl border bg-background p-3">
            <div className="flex items-center gap-2"><span className="flex size-7 items-center justify-center rounded-lg bg-muted"><s.Icon className="size-3.5"/></span><span className="flex-1 text-sm font-medium">{s.name}</span><Status s={s.status}/></div>
            <p className="mt-1.5 text-xs text-muted-foreground">{s.task}</p>
            <div className="mt-1.5 flex items-center text-[11px] text-muted-foreground tabular-nums"><span className="font-medium text-foreground">{fmtCost(s.cost+live(s.status))}</span><span className="ml-auto">{s.count}</span>{s.status==='needs'&&<span className="ml-2 rounded-md border bg-card px-2 py-0.5 font-medium text-foreground">Review</span>}</div>
          </div>
        </div>;})}
        <span aria-hidden="true" className="absolute top-6 bottom-6 -left-4 hidden w-px bg-violet-200 @2xl/fleet:block"/>
      </div>}
    </div>
  </div>;
}

// ─── Graph ──────────────────────────────────────────────────────────────────
const NODES={
  you:{x:120,y:70,label:'You',kind:'you',Icon:User},
  orch:{x:400,y:220,label:'Orchestrator',sub:'Rust rules',kind:'agent',Icon:Workflow,big:true},
  finder:{x:260,y:140,label:'Finder',sub:'Search',kind:'agent',Icon:UserSearch},
  qual:{x:540,y:140,label:'Qualifier',sub:'Gemini',kind:'agent',Icon:Target},
  enrich:{x:260,y:300,label:'Enricher',sub:'Lookup',kind:'agent',Icon:BadgeCheck},
  writer:{x:540,y:300,label:'Writer',sub:'Your model',kind:'agent',Icon:PenLine},
  treg:{x:90,y:220,label:'Treg search',kind:'tool',Icon:Search},
  email:{x:120,y:380,label:'Email finder',kind:'tool',Icon:Mail},
  gemini:{x:680,y:70,label:'Gemini',kind:'tool',Icon:Sparkles},
  web:{x:710,y:220,label:'Web context',kind:'tool',Icon:Globe},
  db:{x:400,y:400,label:'Saved receipts',kind:'tool',Icon:Database},
  llm:{x:680,y:380,label:'Draft model',kind:'tool',Icon:Sparkles},
};
const EDGES=[['orch','finder'],['orch','qual'],['orch','enrich'],['orch','writer'],['you','finder'],['finder','treg'],['enrich','email'],['qual','gemini'],['writer','web'],['writer','llm'],['orch','db'],['you','orch']];
// Portrait positions for narrow cards: same graph, stacked so it fits a phone without scrolling.
const PORTRAIT={you:[55,60],treg:[200,60],gemini:[345,60],finder:[80,195],qual:[320,195],orch:[200,320],enrich:[80,445],writer:[320,445],email:[55,580],db:[155,580],web:[250,580],llm:[345,580]};
const edgePath=([a,b],nodes,tall)=>{const p=nodes[a],q=nodes[b];return tall?`M${p.x} ${p.y} C${p.x} ${(p.y+q.y)/2} ${q.x} ${(p.y+q.y)/2} ${q.x} ${q.y}`:`M${p.x} ${p.y} C${(p.x+q.x)/2} ${p.y} ${(p.x+q.x)/2} ${q.y} ${q.x} ${q.y}`;};
export function AgentGraph({example=true,className=''}){
  const refs=useRef({}),box=useRef(null);
  const [tall,setTall]=useState(false);
  useEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(()=>setTall(el.clientWidth<520));ro.observe(el);return()=>ro.disconnect();},[]);
  const nodes=tall?Object.fromEntries(Object.entries(NODES).map(([k,n])=>[k,{...n,x:PORTRAIT[k][0],y:PORTRAIT[k][1]}])):NODES;
  const [pulses,setPulses]=useState([]);
  const [needs,setNeeds]=useState(null);
  const [calls,setCalls]=useState(0);
  useEffect(()=>{
    if(reduceMotion())return;let frame,id=0,last=0,list=[];
    const loop=t=>{
      if(t-last>420){last=t;const e=Math.floor(Math.random()*EDGES.length),back=Math.random()<0.45;
        const failed=Math.random()<0.06;list.push({id:id++,e,back,t0:t,failed});setCalls(c=>c+1);}
      list=list.filter(p=>t-p.t0<1100);
      setPulses(list.map(p=>{const el=refs.current[p.e];if(!el)return null;const len=el.getTotalLength(),k=(t-p.t0)/1100;const pt=el.getPointAtLength((p.back?1-k:k)*len);return {...p,x:pt.x,y:pt.y,k};}).filter(Boolean));
      frame=requestAnimationFrame(loop);
    };
    frame=requestAnimationFrame(loop);
    const amber=setInterval(()=>setNeeds(n=>n?null:['enrich','writer','finder'][Math.floor(Math.random()*3)]),3200);
    return()=>{cancelAnimationFrame(frame);clearInterval(amber);};
  },[]);
  const busy=new Set(pulses.flatMap(p=>EDGES[p.e]));
  return <div className={cn('flex flex-col rounded-2xl border bg-card text-left',className)}>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-3 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5 text-sm font-medium text-foreground"><Workflow className="size-4 text-violet-600"/>Agent graph</span>
      {example&&<span className="rounded-full bg-muted px-1.5 text-[11px]">Example</span>}
      <span className="ml-auto"><b className="font-medium text-foreground">5</b> agents</span><span><b className="font-medium text-foreground">6</b> tools</span><span className="tabular-nums"><b className="font-medium text-foreground">{calls}</b> calls</span>
    </div>
    <div ref={box} className="flex flex-1 items-center"><svg viewBox={tall?"0 10 400 640":"20 20 760 440"} className="block w-full" role="img" aria-label="Example: agents and the providers they call, with a pulse for each call and answer">
      <defs><radialGradient id="ag-glow"><stop offset="0" stopColor="#8b5cf6" stopOpacity=".22"/><stop offset="1" stopColor="#8b5cf6" stopOpacity="0"/></radialGradient></defs>
      <circle cx={nodes.orch.x} cy={nodes.orch.y} r="130" fill="url(#ag-glow)"/>
      {EDGES.map((e,i)=><path key={i} ref={el=>refs.current[i]=el} d={edgePath(e,nodes,tall)} fill="none" stroke={busy.has(e[0])&&busy.has(e[1])?'#c4b5fd':'#e4e4e7'} strokeWidth="1.5" strokeDasharray={e[0]==='you'?'4 4':undefined}/>)}
      {pulses.map(p=><circle key={p.id} cx={p.x} cy={p.y} r="3.5" fill={p.failed?'#f43f5e':p.back?'#10b981':'#7c3aed'} opacity={Math.sin(p.k*Math.PI)}/>)}
      {Object.entries(nodes).map(([id,n])=>{const s=n.big?58:n.kind==='agent'?48:40,amber=needs===id;
        return <g key={id} transform={`translate(${n.x},${n.y})`}>
          {amber&&<circle r={s/2+9} fill="#fef3c7"><animate attributeName="r" values={`${s/2+5};${s/2+11};${s/2+5}`} dur="1.4s" repeatCount="indefinite"/></circle>}
          <rect x={-s/2} y={-s/2} width={s} height={s} rx={n.kind==='tool'?10:12} fill={n.kind==='you'?'#18181b':'#fff'} stroke={amber?'#f59e0b':n.kind==='agent'?'#ddd6fe':'#e4e4e7'} strokeWidth={amber?2:1.2}/>
          <foreignObject x={-11} y={-11} width="22" height="22"><n.Icon className={cn('size-[22px]',n.kind==='you'?'text-white':n.kind==='agent'?'text-violet-600':'text-zinc-600')}/></foreignObject>
          <text y={s/2+18} textAnchor="middle" className="fill-foreground text-[14px] font-medium">{tall&&{db:"Receipts",email:"Email",web:"Web"}[id]||n.label}</text>
          {n.sub&&<text y={s/2+34} textAnchor="middle" className="fill-muted-foreground text-[12px]">{amber?'Needs you':n.sub}</text>}
        </g>;})}
    </svg></div>
    <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 border-t px-4 py-2.5 text-[11px] text-muted-foreground">{[['#7c3aed','Call'],['#10b981','Answer'],['#f59e0b','Needs you'],['#f43f5e','Failed']].map(([c,l])=><span key={l} className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{background:c}}/>{l}</span>)}</div>
  </div>;
}
