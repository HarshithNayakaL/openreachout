import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Check,X,Loader2,Clock,AlertTriangle,UserSearch,Target,BadgeCheck,Globe,PenLine,Coins,ShieldCheck,ChevronDown,Activity,CircleDashed,ArrowRight,Square,RotateCcw} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Label} from '@/components/ui/label';
import {Switch} from '@/components/ui/switch';
import {Checkbox} from '@/components/ui/checkbox';
import {cn} from '@/lib/utils';

// Real-data views for the review → research → results flow: the approval card that starts paid
// research, the live progress view, and the last-run panel with a call timeline and cost breakdown.
const money=v=>`$${((v||0)/1e6).toFixed(v>0&&v<10000?4:2)}`;
const PROVIDERS={
  treg:{label:'Treg',Icon:UserSearch,color:'bg-violet-500'},
  gemini_decisions:{label:'Gemini fit scoring',Icon:Target,color:'bg-sky-500'},
  antigravity:{label:'Company research agent',Icon:Globe,color:'bg-teal-500'},
  openai:{label:'OpenAI',Icon:PenLine,color:'bg-emerald-500'},
  gemini:{label:'Gemini',Icon:PenLine,color:'bg-blue-500'},
  claude:{label:'Claude',Icon:PenLine,color:'bg-orange-500'},
  compatible:{label:'Compatible model',Icon:PenLine,color:'bg-zinc-500'},
};
const provider=id=>PROVIDERS[id]||{label:id,Icon:Activity,color:'bg-zinc-400'};
const stepLabel=(r)=>{const s=r.step||'';
  if(r.provider==='treg')return s.includes('email')||s.startsWith('enrich')?'Email lookup':'People search';
  if(r.provider==='gemini_decisions')return 'Fit scoring';
  if(r.provider==='antigravity')return 'Company context';
  return s.startsWith('draft')?'Draft':s||'Call';};
const KIND={research:'Research',enrich:'Email enrichment',context:'Company context',drafts:'Drafting'};
const callState=state=>state==='completed'||state==='succeeded'||state==='done'?'done':state==='running'?'running':state==='canceled'?'canceled':['failed','error','uncertain'].includes(state)?'failed':state;
const StateIcon=({s,className})=>s==='done'?<Check className={cn('size-3.5 text-emerald-600',className)}/>:s==='running'?<Loader2 className={cn('size-3.5 animate-spin text-blue-600',className)}/>:s==='failed'?<AlertTriangle className={cn('size-3.5 text-rose-600',className)}/>:s==='canceled'?<X className={cn('size-3.5 text-muted-foreground',className)}/>:<CircleDashed className={cn('size-3.5 text-muted-foreground',className)}/>;
const elapsed=s=>s<60?`${Math.max(0,Math.round(s))}s`:`${Math.floor(s/60)}m ${String(Math.round(s%60)).padStart(2,'0')}s`;

// ─── Call timeline + cost breakdown ─────────────────────────────────────────
function CallTimeline({receipts}){
  if(!receipts.length)return <p className="py-6 text-center text-sm text-muted-foreground">No provider calls were made for this run.</p>;
  const t0=receipts[0].created_at,span=Math.max(1,receipts[receipts.length-1].created_at-t0);
  return <ol className="flex flex-col">{receipts.map((r,i)=>{const p=provider(r.provider),s=callState(r.state),at=r.created_at-t0;
    return <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_72px] items-center gap-4 border-b py-2.5 last:border-b-0">
      <span className="flex min-w-0 items-center gap-2.5"><StateIcon s={s}/><span className="min-w-0"><span className="block truncate text-sm">{stepLabel(r)}</span><span className="block truncate text-xs text-muted-foreground">{p.label}{r.input_tokens+r.output_tokens>0&&` · ${(r.input_tokens+r.output_tokens).toLocaleString()} tokens`}</span></span></span>
      <span className="relative h-1.5 rounded-full bg-muted" aria-hidden="true"><span className={cn('absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card',s==='failed'?'bg-rose-500':p.color)} style={{left:`${receipts.length===1?50:at/span*100}%`}}/></span>
      <span className="text-right text-sm tabular-nums">{r.cost_known?money(r.cost_micro):<span className="text-muted-foreground">—</span>}<span className="block text-[11px] text-muted-foreground">+{elapsed(at)}</span></span>
    </li>;})}</ol>;
}
function CostBreakdown({receipts}){
  const groups=Object.values(receipts.reduce((acc,r)=>{const k=r.provider;acc[k]??={provider:k,cost:0,calls:0,unknown:0};acc[k].cost+=r.cost_micro||0;acc[k].calls++;if(!r.cost_known)acc[k].unknown++;return acc;},{})).sort((a,b)=>b.cost-a.cost);
  const total=groups.reduce((s,g)=>s+g.cost,0);
  if(!groups.length)return null;
  return <div className="flex flex-col gap-3">
    <div className="flex h-2 overflow-hidden rounded-full bg-muted">{groups.map(g=><span key={g.provider} className={provider(g.provider).color} style={{width:`${total?g.cost/total*100:100/groups.length}%`}}/>)}</div>
    <ul className="flex flex-col gap-2">{groups.map(g=>{const p=provider(g.provider);return <li key={g.provider} className="flex items-center gap-2.5 text-sm"><span className={cn('size-2 rounded-full',p.color)}/><span className="min-w-0 flex-1 truncate">{p.label}</span><span className="text-xs text-muted-foreground tabular-nums">{g.calls} call{g.calls===1?'':'s'}</span><span className="w-16 text-right tabular-nums">{money(g.cost)}</span></li>;})}</ul>
    {groups.some(g=>g.unknown)&&<p className="text-xs text-muted-foreground">Some providers didn’t report a price. Those calls show as —.</p>}
  </div>;
}

// ─── Last run panel on the list page ────────────────────────────────────────
export function RunPanel({request,opId}){
  const [op,setOp]=useState(null),[open,setOpen]=useState(false),[error,setError]=useState('');
  useEffect(()=>{let live=true;request('/operations/'+opId).then(v=>live&&setOp(v)).catch(e=>live&&setError(e.message));return()=>{live=false;};},[opId]);
  if(error)return null;
  if(!op)return <div className="h-16 animate-pulse rounded-2xl border bg-muted/40"/>;
  if(op.mode==='demo'&&!(op.receipts||[]).length)return null;
  const r=op.receipts||[],dur=r.length>1?r[r.length-1].created_at-r[0].created_at:0;
  const failed=r.filter(x=>callState(x.state)==='failed').length;
  return <section className="rounded-2xl border bg-card">
    <button onClick={()=>setOpen(o=>!o)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 text-left">
      <span className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><Activity className="size-4"/></span>
        <span><span className="block text-sm font-medium">Last run · {KIND[op.kind]||op.kind}</span><span className="block text-xs text-muted-foreground">{op.mode==='demo'?'Demo run · no provider calls':`${r.length} provider call${r.length===1?'':'s'}${dur?` over ${elapsed(dur)}`:''}`}</span></span></span>
      <span className="ml-auto flex items-center gap-6 text-sm tabular-nums">
        <span><span className="block text-xs text-muted-foreground">Spent</span>{money(op.cost_micro)}</span>
        {op.reserved_micro>0&&<span className="hidden sm:block"><span className="block text-xs text-muted-foreground">Ceiling</span>{money(op.reserved_micro)}</span>}
        <span><span className="block text-xs text-muted-foreground">Failed</span>{failed}</span>
        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform',open&&'rotate-180')}/>
      </span>
    </button>
    {open&&<div className="grid grid-cols-1 gap-8 border-t px-5 py-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div><h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Call timeline</h3><CallTimeline receipts={r}/></div>
      <div><h3 className="mb-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Where the money went</h3>{r.length?<CostBreakdown receipts={r}/>:<p className="text-sm text-muted-foreground">Nothing was charged.</p>}</div>
    </div>}
  </section>;
}

// ─── Live progress ──────────────────────────────────────────────────────────
const STEPS={
  research:[['Budget reserved',UserSearch],['Searching Treg',UserSearch],['Scoring fit',Target],['Saving leads',Check]],
  enrich:[['Budget reserved',Coins],['Looking up emails',BadgeCheck],['Saving results',Check]],
  context:[['Starting agent',Globe],['Researching companies',Globe],['Saving notes for review',Check]],
  drafts:[['Reading leads',PenLine],['Writing drafts',PenLine],['Saving drafts',Check]],
};
export function ProgressView({request,opId,lid,kind,onDone,onOpenList,notify}){
  const [job,setJob]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[,setTick]=useState(0),[restart,setRestart]=useState(0);
  const started=useRef(Date.now());
  useEffect(()=>{let live=true,timer;
    const poll=async()=>{try{const v=await request('/operations/'+opId);if(!live)return;setJob(v);setError('');
      if(v.state==='completed'){onDone?.();return;}
      if(['canceled','attention','interrupted'].includes(v.state))return;
      timer=setTimeout(poll,900);}catch(e){if(live)setError(e.message);}};
    poll();const t=setInterval(()=>setTick(x=>x+1),1000);return()=>{live=false;clearTimeout(timer);clearInterval(t);};},[opId,restart]);
  const receipts=job?.receipts||[];
  const steps=STEPS[kind]||STEPS.research;
  const hasScoring=receipts.some(r=>r.provider==='gemini_decisions');
  const shown=kind==='research'&&!hasScoring&&job?.state==='completed'?steps.filter(s=>s[0]!=='Scoring fit'):steps;
  const pct=job?.total?Math.round(job.progress/job.total*100):job?.state==='completed'?100:receipts.length?50:8;
  const current=job?.state==='completed'?shown.length:receipts.some(r=>r.provider==='gemini_decisions')?2:receipts.length?1:job?0:0;
  const stopped=['canceled','attention','interrupted'].includes(job?.state);
  const act=async(path,message)=>{setBusy(true);try{await request(path,{});message&&notify?.(message);setRestart(x=>x+1);}catch(e){setError(e.message);}finally{setBusy(false);}};
  return <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm text-muted-foreground">{job?.mode==='demo'?'Demo run':'Live run'}</p><h1 className="text-2xl font-semibold tracking-tight">{({research:'Finding your leads',enrich:'Looking up emails',context:'Researching companies',drafts:'Writing your drafts'})[kind]||'Working'}</h1></div>
      <span className="text-sm text-muted-foreground tabular-nums"><Clock className="mr-1 inline size-4 -translate-y-px"/>{elapsed((Date.now()-started.current)/1000)}</span>
    </div>
    <section className="rounded-2xl border bg-card">
      <div className="px-5 pt-5">
        <div className="flex items-center justify-between text-sm"><span className="font-medium">{job?`${job.progress} of ${job.total||'?'} steps`:'Starting…'}</span><span className="tabular-nums text-muted-foreground">{money(job?.cost_micro)}{job?.reserved_micro>0&&` of ${money(job.reserved_micro)}`}</span></div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full transition-[width] duration-700',stopped?'bg-amber-500':'bg-violet-600')} style={{width:`${pct}%`}}/></div>
      </div>
      <ol className="grid grid-cols-1 gap-4 px-5 py-6 sm:grid-cols-4">{shown.map(([label],i)=>{const s=job?.state==='completed'||i<current?'done':stopped&&i===current?'failed':i===current?'running':'queued';
        return <li key={label} className="flex items-center gap-2.5 text-sm"><span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full border',s==='done'&&'border-emerald-200 bg-emerald-50',s==='running'&&'border-blue-200 bg-blue-50',s==='failed'&&'border-amber-200 bg-amber-50')}><StateIcon s={s==='failed'?'failed':s}/></span><span className={cn(s==='queued'&&'text-muted-foreground')}>{label}</span></li>;})}</ol>
      {(error||stopped)&&<div className="mx-5 mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0"/><span>{error||job?.error||'This run stopped.'}</span></div>}
      <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
        <span className="text-xs text-muted-foreground">Cancelling stops new paid calls. Calls already in flight may still finish.</span>
        <span className="ml-auto flex gap-2">
          {stopped?<><Button variant="outline" size="sm" onClick={onOpenList}>Review saved results</Button>{job?.state!=='canceled'&&<Button size="sm" disabled={busy} onClick={()=>act('/operations/'+opId+'/resume')}><RotateCcw/>Resume</Button>}</>
          :<Button variant="outline" size="sm" disabled={busy||!job} onClick={()=>act('/operations/'+opId+'/cancel','Cancellation requested.')}><Square className="fill-current"/>Cancel</Button>}
        </span>
      </div>
    </section>
    <section className="rounded-2xl border bg-card px-5 py-4">
      <div className="mb-1 flex items-center justify-between"><h2 className="text-sm font-medium">Provider calls</h2><span className="text-xs text-muted-foreground">Updates every second</span></div>
      {receipts.length?<CallTimeline receipts={receipts}/>:<p className="py-6 text-center text-sm text-muted-foreground">{job?.mode==='demo'?'Demo runs use fictional records. No provider is called.':'Waiting for the first call…'}</p>}
    </section>
  </div>;
}

// ─── Review + approve ───────────────────────────────────────────────────────
const Field=({id,label,children,hint})=><div className="flex flex-col gap-1.5"><Label htmlFor={id}>{label}</Label>{children}{hint&&<p className="text-xs text-muted-foreground">{hint}</p>}</div>;
export function ReviewView({request,data,config,onStarted,onBack}){
  const l=data.list,c=l.criteria||{};
  const [form,setForm]=useState({industry:c.industry||'',geography:c.geography||'',company_type:c.company_type||'',roles:c.roles||'',additional:c.additional||'',desired_count:String(l.desired_count||10),max_cost:'0.25'});
  const policy=config.qualification_policy||{};
  const [q,setQ]=useState({enabled:!!policy.enabled,min_match_probability:policy.min_match_probability??0.8,min_fit_score:policy.min_fit_score??2,min_confidence:policy.min_confidence??0.7});
  const [confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const set=k=>e=>{setForm(f=>({...f,[k]:e.target.value}));setError('');};
  const mode=l.id?l.mode:config.mode||l.mode,demo=mode==='demo',blocked=mode==='live'&&!config.treg_configured;
  const cap=Math.round(Number(form.max_cost)*1e6)||0;
  const left=config.preview?null:Math.max(0,config.budget_micro-config.spent_micro-config.reserved_micro);
  const count=Number(form.desired_count);
  const invalid=!form.additional.trim()?'Add the full brief.':!(count>=1&&count<=50)?'Ask for 1 to 50 leads.':!demo&&!(cap>=10000&&cap<=10e6)?'Set a ceiling between $0.01 and $10.':left!=null&&!demo&&cap>left?'The ceiling is more than your remaining budget.':'';
  const chips=[form.roles,form.geography,form.industry,form.company_type].filter(Boolean);
  const submit=async e=>{e.preventDefault();if(busy||invalid||!confirmed)return;setBusy(true);setError('');
    try{let listId=l.id;if(!listId){const saved=await request('/requirements',{requirements:l.requirements,desired_count:l.desired_count,request_id:data.request_id});listId=saved.id;}
      const result=await request('/lists/'+listId+'/research',{criteria:{industry:form.industry,geography:form.geography,company_type:form.company_type,roles:form.roles,additional:form.additional},desired_count:count,max_cost_micro:cap,confirmed:true,qualification:q});
      onStarted(listId,result.operation_id);}catch(err){setError(err.message);setBusy(false);}};
  return <form onSubmit={submit} className="grid grid-cols-1 mx-auto w-full max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
    <div className="flex min-w-0 flex-col gap-6">
      <div><p className="text-sm text-muted-foreground">Step 1 of 3</p><h1 className="text-2xl font-semibold tracking-tight">Check the criteria</h1><p className="mt-1 text-sm text-muted-foreground">These were read from your wording. Fix anything before you approve the search.</p></div>
      <section className="rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Your brief</p><Button type="button" variant="outline" size="sm" onClick={onBack}>Edit brief</Button></div>
        <p className="mt-2 text-sm leading-6">{l.requirements}</p>
      </section>
      <section className="flex flex-col gap-5 rounded-2xl border bg-card p-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field id="r-roles" label="Target roles"><Input id="r-roles" value={form.roles} onChange={set('roles')}/></Field>
          <Field id="r-geo" label="Geography"><Input id="r-geo" value={form.geography} onChange={set('geography')}/></Field>
          <Field id="r-ind" label="Industry"><Input id="r-ind" value={form.industry} onChange={set('industry')}/></Field>
          <Field id="r-type" label="Company type"><Input id="r-type" value={form.company_type} onChange={set('company_type')}/></Field>
        </div>
        <Field id="r-add" label="Full brief and extra criteria" hint="The whole brief goes to Treg. Filters are best-effort, so check the evidence on every result."><Textarea id="r-add" rows={4} value={form.additional} onChange={set('additional')} required/></Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field id="r-count" label="Leads to find" hint="1 to 50. You may get fewer; nothing is invented."><Input id="r-count" type="number" min="1" max="50" value={form.desired_count} onChange={set('desired_count')} required/></Field>
          <Field id="r-cap" label="Spending ceiling (USD)" hint="Covers this search only. Email lookups are approved separately."><Input id="r-cap" type="number" min="0.01" max="10" step="0.01" value={form.max_cost} onChange={set('max_cost')} disabled={demo} required/></Field>
        </div>
      </section>
      <section className="rounded-2xl border bg-card p-5">
        <div className="flex items-start gap-4"><div className="flex-1"><Label htmlFor="r-q">Score fit with Gemini first</Label><p className="mt-1 text-xs text-muted-foreground">Rates each lead before you pay to find emails. Needs GEMINI_API_KEY. A score doesn’t verify an email.</p></div><Switch id="r-q" checked={q.enabled} onCheckedChange={v=>setQ(x=>({...x,enabled:v}))}/></div>
        {q.enabled&&<div className="grid grid-cols-1 mt-5 gap-5 sm:grid-cols-3">
          {[['min_match_probability','Match probability',0,1,0.05],['min_fit_score','Fit score (0–3)',0,3,0.5],['min_confidence','Confidence',0,1,0.05]].map(([k,label,min,max,step])=><Field key={k} id={'q-'+k} label={`Minimum ${label.toLowerCase()}`}><Input id={'q-'+k} type="number" min={min} max={max} step={step} value={q[k]} onChange={e=>setQ(x=>({...x,[k]:Number(e.target.value)}))}/></Field>)}
        </div>}
      </section>
    </div>
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <section className="overflow-hidden rounded-2xl border bg-card shadow-[0_20px_50px_-30px_#0003]">
        <div className="flex items-start gap-3 p-5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><UserSearch className="size-5"/></span>
          <div className="min-w-0 flex-1"><p className="font-medium">{demo?'Run demo research':'Run a paid people search'}</p><p className="truncate text-sm text-muted-foreground">{chips.join(' · ')||'Criteria from your brief'} · {count||0} leads</p></div>
          <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',demo?'bg-muted text-muted-foreground':'bg-amber-50 text-amber-700')}>{demo?'Free':'Spends money'}</span>
        </div>
        <dl className="grid grid-cols-[104px_minmax(0,1fr)] gap-x-3 gap-y-3 border-y px-5 py-4 text-sm">
          <dt className="text-muted-foreground">Provider</dt><dd>{demo?'Demo records':'Treg people search'}</dd>
          <dt className="text-muted-foreground">Ceiling</dt><dd className="font-medium tabular-nums">{demo?'$0.00':money(cap)}</dd>
          <dt className="text-muted-foreground">Budget after</dt><dd className="tabular-nums">{left==null?'Checked after password':demo?money(left):money(Math.max(0,left-cap))}</dd>
          {data.quote?.estimated_micro!=null&&!demo&&<><dt className="text-muted-foreground">Estimate</dt><dd className="tabular-nums">{money(data.quote.estimated_micro)}</dd></>}
          {q.enabled&&<><dt className="text-muted-foreground">Fit scoring</dt><dd>Gemini, billed by Google</dd></>}
        </dl>
        <div className="flex flex-col gap-4 p-5">
          <p className="text-xs leading-5 text-muted-foreground">{demo?'Demo research returns up to six fictional records. They don’t match your brief.':'Nothing runs until you approve. Calls stop at the ceiling, and unclear paid calls are never retried automatically.'}</p>
          <label className="flex items-start gap-2.5 text-sm leading-5"><Checkbox checked={confirmed} onCheckedChange={v=>setConfirmed(!!v)} className="mt-0.5"/>I confirm these criteria{demo?'':' and approve spending up to this ceiling'}.</label>
          {(error||(confirmed&&invalid))&&<p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert"><AlertTriangle className="mt-0.5 size-4 shrink-0"/>{error||invalid}</p>}
          {blocked?<Button type="button" onClick={()=>location.assign('/app/settings')}>Connect Treg first<ArrowRight/></Button>
          :<Button type="submit" size="lg" disabled={busy||!confirmed||!!invalid} className="w-full bg-violet-600 text-white hover:bg-violet-700">{busy?<Loader2 className="animate-spin"/>:<ShieldCheck/>}{demo?'Run demo research':`Approve ${money(cap)} and search`}</Button>}
        </div>
      </section>
    </aside>
  </form>;
}
