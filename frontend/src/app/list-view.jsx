import React,{useMemo,useState} from 'react';
import {Search,Download,FolderCheck,FolderPlus,PencilLine,Trash2,Globe,ChevronDown,ArrowRight,ArrowUpRight,Mail,AlertTriangle,RotateCcw,Users,BadgeCheck,Sparkles,Loader2,ExternalLink} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {cn} from '@/lib/utils';
import {RunPanel} from './run-views';

// The list page: who was found, the evidence behind each lead, and the next step.
const LABELS={provider_supplied:'From provider',awaiting_approval:'Awaiting approval',not_requested:'Not looked up',found:'Found',not_found:'Not found',enriched:'Found',cached:'Cached',blocked:'Blocked by fit rules',failed:'Lookup failed',evaluated:'Scored',skipped:'Skipped'};
const human=v=>LABELS[v]||String(v||'').replace(/_/g,' ').replace(/^\w/,c=>c.toUpperCase());
const initials=name=>name.split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
const TINTS=['bg-violet-50 text-violet-700','bg-sky-50 text-sky-700','bg-amber-50 text-amber-700','bg-emerald-50 text-emerald-700','bg-rose-50 text-rose-700'];
const host=url=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};

function Stat({icon:Icon,value,label,i}){
  return <div className="dash-rise flex items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 transition-shadow hover:shadow-sm" style={{animationDelay:`${i*60}ms`}}>
    <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-muted sm:flex"><Icon className="size-4 text-muted-foreground"/></span>
    <span><span className="block text-xl font-semibold tabular-nums">{value}</span><span className="block text-xs text-muted-foreground">{label}</span></span>
  </div>;
}

function EmailCell({lead}){
  if(!lead.email)return <span className="text-sm text-muted-foreground">No email yet</span>;
  const verified=lead.verification==='provider-reported verified';
  return <span className="flex min-w-0 flex-col gap-1"><span className="truncate text-sm">{lead.email}</span>
    <span className={cn('w-fit rounded-full px-1.5 text-[11px] font-medium',verified?'bg-emerald-50 text-emerald-700':'bg-muted text-muted-foreground')}>{verified?'Verified by provider':'Unverified'}</span></span>;
}
function Fit({q}){
  if(q?.state!=='evaluated')return <span className="text-sm text-muted-foreground">—</span>;
  const s=Number(q.fit_score);
  return <span className={cn('inline-flex h-6 items-center rounded-full px-2 text-xs font-medium tabular-nums',s>=2.5?'bg-emerald-50 text-emerald-700':s>=1.5?'bg-amber-50 text-amber-700':'bg-rose-50 text-rose-700')}>{s.toFixed(1)} / 3</span>;
}

function Details({lead,live,onContext}){
  const q=lead.qualification||{};
  return <div className="grid gap-6 px-4 pt-1 pb-5 pl-[4.25rem] md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
    <div><p className="text-xs font-medium text-muted-foreground">Why this lead</p><p className="mt-1.5 max-w-prose text-sm leading-6">{lead.reason||'No match context was supplied.'}</p>
      {q.state==='evaluated'&&<p className="mt-3 text-sm text-muted-foreground">Gemini: {Math.round(q.match_probability*100)}% match · fit {q.fit_score}/3 · {Math.round(q.confidence*100)}% confidence · <span className={q.approved?'text-emerald-700':'text-amber-700'}>{q.approved?'meets your thresholds':'below your thresholds'}</span>{q.reason&&<span className="mt-1 block">{q.reason}</span>}</p>}
    </div>
    <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
      <dt className="text-muted-foreground">Email lookup</dt><dd>{human(lead.enrichment_status||'not_requested')}{lead.cache_hit&&<span className="text-muted-foreground"> · cached</span>}</dd>
      <dt className="text-muted-foreground">Sources</dt><dd className="flex flex-wrap gap-x-3 gap-y-1">{lead.sources?.length?lead.sources.slice(0,3).map((s,i)=><a key={i} href={s} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-violet-700 hover:underline">{host(s)||`Source ${i+1}`}<ArrowUpRight className="size-3"/></a>):<span className="text-muted-foreground">None supplied</span>}</dd>
      {live&&<><dt className="text-muted-foreground">Company</dt><dd><button onClick={()=>onContext(lead.id)} className="inline-flex items-center gap-1 text-violet-700 hover:underline"><Globe className="size-3.5"/>Review research notes</button></dd></>}
    </dl>
  </div>;
}

export function ListView({request,data,h}){
  const l=data.list,live=l.mode==='live';
  const [leads,setLeads]=useState(data.leads);
  const [term,setTerm]=useState(''),[filter,setFilter]=useState('all'),[sort,setSort]=useState('provider'),[open,setOpen]=useState(null),[busy,setBusy]=useState(false);
  const shown=useMemo(()=>{const t=term.toLowerCase();const out=leads.filter(x=>(filter==='all'||filter==='email'&&x.email||filter==='missing'&&!x.email)&&[x.name,x.company,x.title,x.email].some(v=>(v||'').toLowerCase().includes(t)));
    if(sort==='fit')out.sort((a,b)=>(b.qualification?.fit_score??-1)-(a.qualification?.fit_score??-1));return out;},[leads,term,filter,sort]);
  const selected=leads.filter(x=>x.selected).length,allShown=shown.length>0&&shown.every(x=>x.selected);
  const select=async(ids,value)=>{setBusy(true);try{for(const id of ids){const x=leads.find(y=>y.id===id);await request('/leads/'+id,{...x,selected:value},'PUT');setLeads(ls=>ls.map(y=>y.id===id?{...y,selected:value}:y));}}catch(e){h.notify(e.message,true);}finally{setBusy(false);}};
  const op=data.operation,attention=op&&['attention','interrupted'].includes(op.state);
  const withEmail=leads.filter(x=>x.email).length;

  return <div className="flex flex-col gap-6">
    <div className="dash-rise flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h1 className="truncate text-2xl font-semibold tracking-tight">{l.name}</h1><span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium',live?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700')}>{live?'Treg results':'Demo data'}</span></div>
        <p className="mt-1 text-sm text-muted-foreground">Keep the right people, check the evidence, then draft.</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={h.rename}><PencilLine/>Rename</Button><Button variant="outline" size="sm" onClick={h.exportCsv}><Download/>Export CSV</Button>
        <Button size="sm" variant={l.saved?'outline':'default'} onClick={h.save} disabled={l.saved}>{l.saved?<FolderCheck/>:<FolderPlus/>}{l.saved?'Saved':'Save list'}</Button></div>
    </div>

    {attention&&<div className="dash-rise flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle className="size-4"/><span className="flex-1">{op.error||'The last run stopped before it finished.'}</span><Button size="sm" variant="outline" onClick={()=>h.resume(op)}><RotateCcw/>Resume</Button></div>}

    <div className="grid grid-cols-3 gap-3">
      <Stat i={0} icon={Users} value={leads.length} label={`of ${l.desired_count} requested`}/>
      <Stat i={1} icon={Mail} value={withEmail} label="with an email"/>
      <Stat i={2} icon={PencilLine} value={data.drafts.length} label="drafts saved"/>
    </div>

    {l.warning&&<p className="dash-rise rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">{l.warning}</p>}
    {data.operation_id&&<div className="dash-rise empty:hidden"><RunPanel request={request} opId={data.operation_id}/></div>}

    <section className="dash-rise overflow-hidden rounded-2xl border bg-card" style={{animationDelay:'120ms'}}>
      <div className="flex flex-wrap items-center gap-3 border-b p-3">
        <label className="relative min-w-48 flex-1"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"/><Input value={term} onChange={e=>setTerm(e.target.value)} placeholder="Search name, company or role" className="pl-9" aria-label="Search leads"/></label>
        <div className="flex rounded-lg bg-muted p-0.5 text-xs" role="tablist" aria-label="Email filter">{[['all','All'],['email','With email'],['missing','No email']].map(([v,t])=><button key={v} role="tab" aria-selected={filter===v} onClick={()=>setFilter(v)} className={cn('h-7 rounded-md px-3 font-medium transition-all',filter===v?'bg-background shadow-sm':'text-muted-foreground hover:text-foreground')}>{t}</button>)}</div>
        <select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Sort leads" className="h-8 rounded-lg border bg-background px-2 text-xs"><option value="provider">Provider order</option><option value="fit">Best fit first</option></select>
      </div>

      {shown.length?<div className="overflow-x-auto"><table className="w-full md:min-w-[760px] text-left">
        <thead><tr className="border-b text-xs text-muted-foreground"><th className="w-10 py-2.5 pl-4 sm:w-12"><input type="checkbox" checked={allShown} disabled={busy} onChange={e=>select(shown.map(x=>x.id),e.target.checked)} aria-label="Select all shown leads" className="size-4 accent-violet-600"/></th><th className="py-2.5 font-medium">Person</th><th className="hidden py-2.5 font-medium md:table-cell">Company</th><th className="py-2.5 font-medium">Email</th><th className="hidden py-2.5 font-medium sm:table-cell">Fit</th><th className="w-28 py-2.5"/></tr></thead>
        <tbody>{shown.map((x,i)=>{const isOpen=open===x.id;return <React.Fragment key={x.id}>
          <tr className={cn('dash-rise group border-b transition-colors last:border-b-0 hover:bg-muted/40',isOpen&&'bg-muted/40')} style={{animationDelay:`${Math.min(i,10)*35}ms`}}>
            <td className="py-3 pl-4"><input type="checkbox" checked={!!x.selected} disabled={busy} onChange={e=>select([x.id],e.target.checked)} aria-label={`Select ${x.name}`} className="size-4 accent-violet-600"/></td>
            <td className="py-3 pr-4"><button onClick={()=>setOpen(isOpen?null:x.id)} aria-expanded={isOpen} className="flex min-w-0 items-center gap-3 text-left">
              <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',TINTS[i%TINTS.length])}>{initials(x.name)}</span>
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{x.name}</span><span className="block truncate text-xs text-muted-foreground">{x.title||'Role not provided'}</span></span></button></td>
            <td className="hidden max-w-48 py-3 pr-4 md:table-cell"><span className="block truncate text-sm">{x.company||'—'}</span>{x.website&&<a href={x.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground">{host(x.website)}<ExternalLink className="size-3"/></a>}</td>
            <td className="max-w-[9.5rem] py-3 pr-4 sm:max-w-60"><EmailCell lead={x}/></td>
            <td className="hidden py-3 pr-4 sm:table-cell"><Fit q={x.qualification}/></td>
            <td className="py-3 pr-3"><span className="flex items-center justify-end gap-0.5">
              <span className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <Button variant="ghost" size="icon-sm" onClick={()=>h.edit(x)} aria-label={`Edit ${x.name}`}><PencilLine/></Button>
                <Button variant="ghost" size="icon-sm" onClick={()=>h.remove(x)} aria-label={`Remove ${x.name}`}><Trash2/></Button></span>
              <Button variant="ghost" size="icon-sm" onClick={()=>setOpen(isOpen?null:x.id)} aria-label={isOpen?'Hide details':'Show details'}><ChevronDown className={cn('transition-transform duration-200',isOpen&&'rotate-180')}/></Button></span></td>
          </tr>
          {isOpen&&<tr className="border-b bg-muted/40"><td colSpan={6} className="animate-in fade-in slide-in-from-top-1 duration-200"><Details lead={x} live={live} onContext={h.context}/></td></tr>}
        </React.Fragment>;})}</tbody></table></div>
      :<div className="flex flex-col items-center gap-2 px-6 py-16 text-center"><Users className="size-6 text-muted-foreground"/><p className="font-medium">{leads.length?'No leads match':'No matching leads were returned'}</p><p className="max-w-sm text-sm text-muted-foreground">{leads.length?'Try a different search or filter.':'Try a more specific brief. No contacts are ever invented.'}</p>{!leads.length&&<Button variant="outline" size="sm" className="mt-2" onClick={()=>h.go('/app')}>Start another search</Button>}</div>}

      <div className="flex flex-wrap items-center gap-3 border-t px-4 py-3 text-xs text-muted-foreground"><span>Showing {shown.length} of {leads.length}</span><span className="h-3 w-px bg-border"/><span className="tabular-nums">{selected} selected</span>{busy&&<Loader2 className="size-3.5 animate-spin"/>}<span className="ml-auto">Verification is reported by the provider.</span></div>
    </section>

    <div className="dash-rise flex flex-wrap items-center gap-2" style={{animationDelay:'180ms'}}>
      {live&&<><Button variant="outline" onClick={()=>h.action('enrich')} disabled={!selected}><BadgeCheck/>Find emails for {selected||'selected'}</Button><Button variant="outline" onClick={()=>h.action('context')} disabled={!selected}><Sparkles/>Research companies</Button></>}
      <Button className="ml-auto bg-violet-600 text-white hover:bg-violet-700" onClick={()=>h.go('/app/lists/'+l.id+'/drafts')}>Prepare email drafts<ArrowRight/></Button>
    </div>
  </div>;
}
