import React,{useEffect,useRef,useState} from 'react';
import {Check,X,Loader2,Clock,AlertTriangle,Search,GripVertical,Plus,Play,Coins,ShieldCheck,UserSearch,Target,BadgeCheck,PenLine,Globe,ChevronDown,Sparkles,Mail,Square} from 'lucide-react';
import {cn} from '@/lib/utils';
import {Checkbox} from '@/components/ui/checkbox';

// Original agent-work components for openreachout. Inspired by the patterns in Affect UI's agent
// catalogue; written from scratch. Defaults are labelled example data.
const reduce=()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const useTicker=(ms,active=true)=>{const [n,setN]=useState(0);useEffect(()=>{if(!active||reduce())return;const t=setInterval(()=>setN(v=>v+1),ms);return()=>clearInterval(t);},[ms,active]);return n;};
const Tag=({children,className})=><span className={cn('rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground',className)}>{children}</span>;

// ─── Research in progress: sources on the left, the lead list forming on the right ───
const SOURCES=[['Treg people search','treg.io'],['Company sites','northwind.example'],['Team pages','ledgerline.example'],['Funding news','brightpath.example'],['Hiring posts','fieldnote.example'],['Press pages','forma.example']];
const FOUND=[['Aarav Mehta','Co-founder · Northwind Cloud',2.8],['Sara Iyer','CEO · Ledgerline',2.6],['Nisha Rao','Co-founder · Brightpath',2.7],['Dev Kapoor','Founder · Fieldnote',2.1],['Priya Shah','CTO · Forma Software',2.4]];
export function ResearchProgress({className=''}){
  const total=SOURCES.length+FOUND.length+2;
  const tick=useTicker(900);const step=reduce()?total:tick%(total+4);
  const read=Math.min(SOURCES.length,step),leads=Math.max(0,Math.min(FOUND.length,step-2));
  const done=leads===FOUND.length;
  const listRef=useRef(null),srcRef=useRef(null);const [line,setLine]=useState(null);
  useEffect(()=>{const list=listRef.current,src=srcRef.current;if(!list||!src||done||!leads){setLine(null);return;}
    const box=list.closest('[data-rp]').getBoundingClientRect(),a=src.children[Math.min(read,SOURCES.length)-1]?.getBoundingClientRect(),b=list.children[leads-1]?.getBoundingClientRect();
    if(a&&b)setLine({x1:a.right-box.left,y1:a.top+a.height/2-box.top,x2:b.left-box.left,y2:b.top+b.height/2-box.top});},[step]);
  return <div data-rp className={cn('relative overflow-hidden rounded-2xl border bg-card text-left',className)}>
    <div className="flex items-center gap-2 border-b px-4 py-3 text-sm"><Search className="size-4 text-violet-600"/><span className="font-medium">Finder</span><Tag>Example</Tag>
      <span className="ml-auto text-xs text-muted-foreground tabular-nums">0:{String(10+step*3).padStart(2,'0')}</span>
      <span className={cn('flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium',done&&'text-muted-foreground')}>{done?<><Check className="size-3.5 text-emerald-600"/>Done</>:<><Square className="size-3 fill-current"/>Stop</>}</span></div>
    <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div><div className="mb-2 flex items-center text-xs text-muted-foreground">Sources{!done&&<span className="ml-auto rounded-full bg-blue-50 px-1.5 text-[11px] text-blue-700">Reading</span>}</div>
        <ul ref={srcRef} className="flex flex-col gap-0.5">{SOURCES.map(([name,host],i)=><li key={name} className={cn('flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors',i===read-1&&!done&&'bg-blue-50/70',i>=read&&'opacity-45')}>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted"><Globe className="size-3.5 text-muted-foreground"/></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{name}</span><span className="block truncate text-[11px] text-muted-foreground">{host}</span></span>
          {i<read-1||done?<Check className="size-3.5 text-emerald-600"/>:i===read-1?<Loader2 className="size-3.5 animate-spin text-blue-600"/>:null}</li>)}</ul></div>
      <div><div className="mb-2 flex items-center text-xs text-muted-foreground">Leads<span className="ml-auto tabular-nums">{leads} / {FOUND.length}</span></div>
        <ul ref={listRef} className="flex flex-col gap-1.5">{FOUND.map(([name,role,fit],i)=>{const shown=i<leads;return <li key={name} className={cn('flex h-12 items-center gap-3 rounded-xl border px-3 transition-all duration-500',shown?'bg-background opacity-100':'translate-y-1 border-dashed opacity-50')}>
          {shown?<><span className="flex size-7 items-center justify-center rounded-full bg-violet-50 text-[11px] font-semibold text-violet-700">{name.split(' ').map(w=>w[0]).join('')}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{name}</span><span className="block truncate text-[11px] text-muted-foreground">{role}</span></span><span className={cn('rounded-full px-1.5 text-[11px] font-medium tabular-nums',fit>=2.5?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700')}>{fit.toFixed(1)}</span></>
          :<span className="text-[11px] text-muted-foreground">Waiting for sources</span>}</li>;})}</ul></div>
    </div>
    {line&&<svg className="pointer-events-none absolute inset-0 hidden size-full sm:block" aria-hidden="true"><path d={`M${line.x1} ${line.y1} C${(line.x1+line.x2)/2} ${line.y1} ${(line.x1+line.x2)/2} ${line.y2} ${line.x2} ${line.y2}`} fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeDasharray="3 3"/><circle cx={line.x2} cy={line.y2} r="3" fill="#3b82f6"/></svg>}
    <div className="flex items-center gap-4 border-t px-4 py-2.5 text-xs text-muted-foreground tabular-nums"><span>Sources <b className="font-medium text-foreground">{read}</b>/{SOURCES.length}</span><span>Spent <b className="font-medium text-foreground">${(leads*0.0125).toFixed(2)}</b> of $0.30</span><span className="ml-auto">{done?'Ready for your review':'Searching'}</span></div>
  </div>;
}

// ─── Fan-out grid: one job split across many lookups ───
export function FanOutGrid({total=96,className=''}){
  const [cells,setCells]=useState(()=>Array(total).fill(reduce()?'done':'idle'));
  useEffect(()=>{if(reduce())return;const t=setInterval(()=>setCells(prev=>{
    if(prev.every(c=>c==='done'||c==='miss'))return Array(total).fill('idle');
    const next=[...prev];
    next.forEach((c,i)=>{if(c==='running'&&Math.random()<0.45)next[i]=Math.random()<0.08?'retry':Math.random()<0.1?'miss':'done';else if(c==='retry'&&Math.random()<0.5)next[i]='done';});
    let running=next.filter(c=>c==='running'||c==='retry').length;
    for(let i=0;i<next.length&&running<10;i++)if(next[i]==='idle'){next[i]='running';running++;}
    return next;}),320);return()=>clearInterval(t);},[total]);
  const count=k=>cells.filter(c=>c===k).length;
  const done=count('done'),miss=count('miss'),charged=done*0.04;
  const color={idle:'bg-muted',running:'bg-blue-300 animate-pulse',retry:'bg-amber-300',done:'bg-emerald-400',miss:'bg-zinc-300'};
  return <div className={cn('rounded-2xl border bg-card p-4 text-left',className)}>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"><BadgeCheck className="size-4 text-violet-600"/><span className="font-medium">Enricher</span><span className="hidden text-muted-foreground sm:inline">Email lookup for {total} leads</span><Tag>Example</Tag>
      <span className="ml-auto text-xs tabular-nums"><b className="font-medium">{done+miss}</b><span className="text-muted-foreground"> / {total}</span></span><span className="text-xs font-medium tabular-nums">${charged.toFixed(2)}</span></div>
    <div className="mt-3 grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1 rounded-xl bg-muted/40 p-2 sm:grid-cols-[repeat(24,minmax(0,1fr))]" role="img" aria-label={`${done} emails found, ${miss} not found, ${total-done-miss} left`}>
      {cells.map((c,i)=><span key={i} className={cn('aspect-square rounded-[3px] transition-colors duration-300',color[c])}/>)}</div>
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
      {[['done','Found',done],['running','Looking up',count('running')],['retry','Retrying',count('retry')],['miss','Not found · not charged',miss]].map(([k,l,n])=><span key={k} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-sm',color[k].split(' ')[0])}/><b className="font-medium text-foreground">{n}</b> {l}</span>)}
    </div>
  </div>;
}

// ─── Approval card: a paid step waits for a yes ───
export function ApprovalCard({className=''}){
  const [state,setState]=useState('pending');const [left,setLeft]=useState(60);const [hover,setHover]=useState(false);const [always,setAlways]=useState(false);
  useEffect(()=>{if(state!=='pending'||hover||reduce())return;const t=setInterval(()=>setLeft(v=>{if(v<=1){setState('expired');return 0;}return v-1;}),1000);return()=>clearInterval(t);},[state,hover]);
  const reset=()=>{setState('pending');setLeft(60);};
  if(state!=='pending')return <div className={cn('flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-sm',className)}>
    <span className={cn('flex size-7 items-center justify-center rounded-full',state==='approved'?'bg-emerald-50 text-emerald-600':'bg-muted text-muted-foreground')}>{state==='approved'?<Check className="size-4"/>:state==='denied'?<X className="size-4"/>:<Clock className="size-4"/>}</span>
    <span className="flex-1">{state==='approved'?'Search approved · up to $0.30':state==='denied'?'Search cancelled · nothing charged':'Request expired · nothing charged'}</span>
    <button onClick={reset} className="h-7 rounded-lg border px-2.5 text-xs font-medium hover:bg-muted">Replay</button></div>;
  return <div className={cn('overflow-hidden rounded-2xl border bg-card text-left',className)} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocus={()=>setHover(true)} onBlur={()=>setHover(false)}>
    <div className="flex items-start gap-3 p-4">
      <span className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><UserSearch className="size-4"/></span>
      <div className="min-w-0 flex-1"><p className="text-sm font-medium">Run a paid people search</p><p className="text-xs text-muted-foreground">Founders · B2B SaaS · India · 25 leads</p></div>
      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">Spends money</span>
    </div>
    <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-y-2 border-y px-4 py-3 text-xs">
      <dt className="text-muted-foreground">Provider</dt><dd>Treg people search</dd>
      <dt className="text-muted-foreground">Ceiling</dt><dd className="font-medium tabular-nums">$0.30 <span className="font-normal text-muted-foreground">· $0.70 left after</span></dd>
      <dt className="text-muted-foreground">Criteria</dt><dd className="flex flex-wrap gap-1">{['Founder, Co-founder','India','11–50 people','SaaS'].map(c=><span key={c} className="rounded-md bg-muted px-1.5 py-0.5">{c}</span>)}</dd>
    </dl>
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <label className="flex items-center gap-2 text-xs text-muted-foreground"><Checkbox checked={always} onCheckedChange={v=>setAlways(!!v)} disabled/>Always allow <span className="text-[11px]">(paid steps always ask)</span></label>
      <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">{hover?'Paused':`Expires in ${left}s`}</span>
      <button onClick={()=>setState('denied')} className="h-8 rounded-lg px-3 text-xs font-medium hover:bg-muted">Deny</button>
      <button onClick={()=>setState('approved')} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground">Approve $0.30</button>
    </div>
    <div className="h-0.5 bg-muted"><div className="h-full bg-violet-500 transition-[width] duration-1000 ease-linear" style={{width:`${left/60*100}%`}}/></div>
  </div>;
}

// ─── Inline diff: accept or reject each edit in a draft ───
const DIFF=['Hi Aarav, I saw Northwind ',{from:'recently expanded',to:'opened a Pune office'},'. We help ',{from:'companies',to:'B2B teams of 20–50'},' keep outbound personal. ',{from:'Let me know if you want to chat.',to:'Would a 15-minute call next week help?'}];
export function InlineDiff({className=''}){
  const edits=DIFF.map((p,i)=>typeof p==='string'?null:i).filter(i=>i!=null);
  const [state,setState]=useState({});const [focus,setFocus]=useState(edits[0]);
  const pending=edits.filter(i=>!state[i]);
  const decide=(i,v)=>{setState(s=>({...s,[i]:v}));const next=edits.find(j=>j!==i&&!state[j]);setFocus(next);};
  useEffect(()=>{const onKey=e=>{if(focus==null||!pending.includes(focus)||!e.target.closest?.('[data-diff]'))return;if(e.key==='y'){e.preventDefault();decide(focus,'accept');}if(e.key==='n'){e.preventDefault();decide(focus,'reject');}};addEventListener('keydown',onKey);return()=>removeEventListener('keydown',onKey);});
  return <div data-diff tabIndex={0} className={cn('rounded-2xl border bg-card text-left outline-none focus-visible:ring-2 focus-visible:ring-violet-300',className)}>
    <div className="flex items-center gap-2 px-4 pt-3 text-xs text-muted-foreground"><Sparkles className="size-3.5 text-violet-600"/>Writer suggested · Make it specific<Tag className="ml-auto">Example</Tag></div>
    <p className="px-4 py-3 text-[15px] leading-8">{DIFF.map((p,i)=>{
      if(typeof p==='string')return <React.Fragment key={i}>{p}</React.Fragment>;
      const s=state[i];if(s==='accept')return <span key={i} className="rounded bg-emerald-50/70">{p.to}</span>;if(s==='reject')return <span key={i}>{p.from}</span>;
      const active=focus===i;
      return <span key={i} className="relative">
        <button onClick={()=>setFocus(i)} className={cn('rounded px-0.5 text-left',active&&'ring-2 ring-violet-200')}><span className="bg-rose-50 text-rose-700 line-through decoration-rose-300">{p.from}</span> <span className="bg-emerald-50 text-emerald-800">{p.to}</span></button>
      </span>;})}</p>
    <div className="flex flex-wrap items-center gap-2 border-t px-4 py-2.5 text-xs"><span className="rounded-md bg-muted px-1.5 font-medium tabular-nums">{pending.length}</span><span className="text-muted-foreground">{pending.length?'left':'All reviewed'}</span>{pending.includes(focus)&&<span className="flex gap-1"><button onClick={()=>decide(focus,'accept')} className="flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2 font-medium text-white"><Check className="size-3.5"/>Accept<kbd className="rounded bg-white/20 px-1 text-[10px]">Y</kbd></button><button onClick={()=>decide(focus,'reject')} className="flex h-7 items-center gap-1 rounded-lg border px-2 font-medium hover:bg-muted"><X className="size-3.5"/>Reject<kbd className="rounded bg-muted px-1 text-[10px]">N</kbd></button></span>}
      <span className="ml-auto flex gap-1.5">{pending.length?<><button onClick={()=>setState(s=>Object.fromEntries(edits.map(i=>[i,s[i]||'reject'])))} className="h-7 rounded-lg border px-2.5 font-medium hover:bg-muted">Reject all</button><button onClick={()=>setState(s=>Object.fromEntries(edits.map(i=>[i,s[i]||'accept'])))} className="h-7 rounded-lg bg-primary px-2.5 font-medium text-primary-foreground">Accept all</button></>
        :<button onClick={()=>{setState({});setFocus(edits[0]);}} className="h-7 rounded-lg border px-2.5 font-medium hover:bg-muted">Reset</button>}</span></div>
  </div>;
}

// ─── Plan: review and reorder steps before anything runs ───
const PLAN=[{id:'find',Icon:UserSearch,title:'Find 25 founders',detail:'Founders · India · 11–50 people',tool:'treg.people.search',cost:0.30},{id:'score',Icon:Target,title:'Score fit',detail:'Keep 2.5 and above',tool:'gemini.decide',cost:0.06},{id:'enrich',Icon:BadgeCheck,title:'Find business emails',detail:'Only for the shortlist',tool:'treg.email.find',cost:0.72},{id:'draft',Icon:PenLine,title:'Draft introductions',detail:'Your tone, your model',tool:'claude.draft',cost:0.18}];
export function AgentPlan({className=''}){
  const [steps,setSteps]=useState(PLAN);const [drag,setDrag]=useState(null);const [run,setRun]=useState(-1);const [edit,setEdit]=useState(null);
  useEffect(()=>{if(run<0||run>=steps.length)return;const t=setTimeout(()=>setRun(r=>r+1),1400);return()=>clearTimeout(t);},[run,steps.length]);
  const total=steps.reduce((s,x)=>s+x.cost,0);const running=run>=0;
  const move=(from,to)=>{if(from===to)return;setSteps(s=>{const n=[...s];const [x]=n.splice(from,1);n.splice(to,0,x);return n;});};
  return <div className={cn('rounded-2xl border bg-card text-left',className)}>
    <div className="px-4 pt-3"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Sparkles className="size-3.5"/>Plan · {steps.length} steps<Tag>Example</Tag><span className="ml-auto flex items-center gap-1 tabular-nums"><Coins className="size-3.5"/>up to ${total.toFixed(2)}</span></div>
      <p className="mt-1 text-sm font-medium">Reach 25 SaaS founders in India</p></div>
    <ol className="flex flex-col gap-1 p-2">{steps.map((s,i)=>{const state=!running?'idle':i<run?'done':i===run?'running':'queued';
      return <li key={s.id} draggable={!running} onDragStart={()=>setDrag(i)} onDragOver={e=>{e.preventDefault();if(drag!=null&&drag!==i){move(drag,i);setDrag(i);}}} onDragEnd={()=>setDrag(null)}
        className={cn('group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors',drag===i?'bg-violet-50':'hover:bg-muted/60',state==='queued'&&'opacity-50')}>
        <span className="w-4 text-center text-[11px] text-muted-foreground tabular-nums">{state==='done'?<Check className="size-3.5 text-emerald-600"/>:state==='running'?<Loader2 className="size-3.5 animate-spin text-blue-600"/>:i+1}</span>
        <s.Icon className="size-4 text-muted-foreground"/>
        <span className="min-w-0 flex-1">{edit===s.id?<input autoFocus defaultValue={s.title} onBlur={e=>{const v=e.target.value.trim();setSteps(x=>x.map(y=>y.id===s.id?{...y,title:v||y.title}:y));setEdit(null);}} onKeyDown={e=>e.key==='Enter'&&e.currentTarget.blur()} className="w-full rounded bg-background px-1 text-sm outline-none ring-1 ring-violet-300"/>
          :<span onDoubleClick={()=>!running&&setEdit(s.id)} className="block truncate text-sm">{s.title}</span>}
          <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground"><span className="truncate">{s.detail}</span><code className="hidden shrink-0 rounded bg-muted px-1 font-mono text-[10px] sm:inline">{s.tool}</code></span></span>
        <span className="text-xs tabular-nums text-muted-foreground">${s.cost.toFixed(2)}</span>
        {!running&&<><button onClick={()=>setSteps(x=>x.filter(y=>y.id!==s.id))} aria-label={`Remove ${s.title}`} className="rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100"><X className="size-3.5"/></button><GripVertical className="size-4 cursor-grab text-muted-foreground/60"/></>}
      </li>;})}</ol>
    <div className="flex items-center gap-2 border-t px-4 py-2.5 text-xs text-muted-foreground">
      {running?<span className="min-w-0 truncate">{run>=steps.length?'Plan finished. Every paid step asked first.':`Running step ${run+1} of ${steps.length}`}</span>:<span className="hidden sm:inline">Drag to reorder · double-click to rename</span>}
      <span className="ml-auto flex gap-1.5">{running?<button onClick={()=>{setRun(-1);setSteps(PLAN);}} className="h-7 rounded-lg border px-2.5 font-medium text-foreground hover:bg-muted">Reset</button>
        :<><button onClick={()=>setSteps(PLAN)} className="h-7 rounded-lg px-2.5 font-medium text-foreground hover:bg-muted">Reset</button><button disabled={!steps.length} onClick={()=>setRun(0)} className="flex h-7 items-center gap-1 rounded-lg bg-primary px-2.5 font-medium whitespace-nowrap text-primary-foreground disabled:opacity-40">Run plan<Play className="size-3 fill-current"/></button></>}</span>
    </div>
  </div>;
}

// ─── Running now: header pill with background work (real data) ───
export function RunningNow({items=[],onOpen}){
  const [open,setOpen]=useState(false);const ref=useRef(null);
  useEffect(()=>{if(!open)return;const close=e=>{if(!ref.current?.contains(e.target))setOpen(false);};const esc=e=>e.key==='Escape'&&setOpen(false);addEventListener('pointerdown',close);addEventListener('keydown',esc);return()=>{removeEventListener('pointerdown',close);removeEventListener('keydown',esc);};},[open]);
  const running=items.filter(i=>i.status==='running').length,needs=items.filter(i=>i.status==='needs').length;
  if(!items.length)return null;
  return <div ref={ref} className="relative">
    <button onClick={()=>setOpen(o=>!o)} aria-expanded={open} className="flex h-8 items-center gap-2 rounded-full border bg-background px-3 text-xs font-medium hover:bg-muted">
      {running>0&&<span className="flex items-center gap-1"><Loader2 className="size-3 animate-spin text-blue-600"/>{running} running</span>}
      {running>0&&needs>0&&<span className="h-3 w-px bg-border"/>}
      {needs>0&&<span className="flex items-center gap-1 text-amber-700"><span className="size-1.5 rounded-full bg-amber-500"/>{needs} need{needs===1?'s':''} you</span>}
      {!running&&!needs&&<span className="flex items-center gap-1 text-muted-foreground"><Check className="size-3 text-emerald-600"/>All done</span>}
      <ChevronDown className={cn('size-3 text-muted-foreground transition-transform',open&&'rotate-180')}/>
    </button>
    {open&&<div className="animate-in fade-in zoom-in-95 absolute right-0 z-50 mt-2 w-80 rounded-xl border bg-popover p-1 text-sm shadow-lg">
      <p className="px-2 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Your lists · {items.length}</p>
      {items.map(item=><button key={item.id} onClick={()=>{setOpen(false);onOpen?.(item);}} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-muted">
        {item.status==='running'?<Loader2 className="size-4 shrink-0 animate-spin text-blue-600"/>:item.status==='needs'?<Clock className="size-4 shrink-0 text-amber-600"/>:item.status==='failed'?<AlertTriangle className="size-4 shrink-0 text-rose-600"/>:<Check className="size-4 shrink-0 text-emerald-600"/>}
        <span className="min-w-0 flex-1"><span className="block truncate text-sm">{item.name}</span><span className="block truncate text-xs text-muted-foreground">{item.detail}</span></span>
        {item.status==='needs'&&<span className="rounded-full bg-amber-50 px-1.5 text-[11px] font-medium text-amber-700">Needs you</span>}
      </button>)}
    </div>}
  </div>;
}

// ─── While you were away: what needs you, what failed, what's done (real data) ───
export function AwaySummary({items=[],onOpen,className=''}){
  const [all,setAll]=useState(false);const [dismissed,setDismissed]=useState(false);
  if(!items.length||dismissed)return null;
  const order={needs:0,failed:1,done:2,running:3};const sorted=[...items].sort((a,b)=>order[a.status]-order[b.status]);const shown=all?sorted:sorted.slice(0,4);
  const n=k=>items.filter(i=>i.status===k).length;
  const icon={needs:<Clock className="size-4 text-amber-600"/>,failed:<AlertTriangle className="size-4 text-rose-600"/>,done:<Check className="size-4 text-emerald-600"/>,running:<Loader2 className="size-4 animate-spin text-blue-600"/>};
  const action={needs:'Review',failed:'Open',done:'Open',running:'Watch'};
  return <div className={cn('rounded-2xl border bg-card text-left',className)}>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3 text-xs"><span className="text-sm font-medium">Since you last looked</span>
      <span className="ml-auto flex items-center gap-1"><span className="size-1.5 rounded-full bg-amber-500"/>{n('needs')} need you</span>{n('failed')>0&&<span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-rose-500"/>{n('failed')} stopped</span>}<span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-emerald-500"/>{n('done')} done</span></div>
    <ul>{shown.map(item=><li key={item.id} className="flex items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
      {icon[item.status]}<span className="min-w-0 flex-1"><span className="block truncate text-sm">{item.name}</span><span className="block truncate text-xs text-muted-foreground">{item.detail}</span></span>
      <button onClick={()=>onOpen?.(item)} className="h-7 rounded-lg border px-2.5 text-xs font-medium hover:bg-muted">{action[item.status]}</button></li>)}</ul>
    <div className="flex items-center border-t px-4 py-2 text-xs text-muted-foreground">{items.length>4?<button onClick={()=>setAll(v=>!v)} className="flex items-center gap-1 hover:text-foreground">{all?'Show less':`Show ${items.length-4} more`}<ChevronDown className={cn('size-3',all&&'rotate-180')}/></button>:<span/>}
      <button onClick={()=>setDismissed(true)} className="ml-auto flex items-center gap-1 hover:text-foreground"><Check className="size-3"/>Got it</button></div>
  </div>;
}
