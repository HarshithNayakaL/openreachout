import React,{useEffect,useState} from 'react';
import {Sparkles,ChevronDown,Loader2,Check,AlertTriangle,ArrowRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Label} from '@/components/ui/label';
import {Dropdown} from '../ui/dropdown';
import {request} from '../legacy/controllers';
import {cn} from '@/lib/utils';

// Brief + generate for one list's selected leads. Paired with the drafts inbox below it.
const F=({id,label,hint,children,className})=><div className={cn('flex min-w-0 flex-col gap-1.5',className)}><Label htmlFor={id}>{label}</Label>{children}{hint&&<p className="text-xs text-muted-foreground">{hint}</p>}</div>;
export function DraftComposer({listId,defaultBrief={},providerName,onGenerated,navigate}){
  const [list,setList]=useState(null),[open,setOpen]=useState(false),[brief,setBrief]=useState(null),[job,setJob]=useState(null),[error,setError]=useState('');
  const load=async()=>{const d=await request('/lists/'+listId);setList(d);setBrief(b=>b||{product:'',value_proposition:'',tone:'Professional',cta:'',sender:'',...defaultBrief,...(d.drafts[0]?.brief||{})});return d;};
  useEffect(()=>{load().catch(e=>setError(e.message));},[listId]);
  if(!list||!brief)return null;
  const selected=list.leads.filter(x=>x.selected),pending=selected.filter(x=>!list.drafts.some(d=>d.lead_id===x.id));
  const demo=list.list.mode==='demo';
  const set=k=>e=>{setBrief(b=>({...b,[k]:typeof e==='string'?e:e.target.value}));setError('');};
  const missing=!brief.product?.trim()?'Add your product or service.':!brief.value_proposition?.trim()?'Add your value proposition.':!brief.cta?.trim()?'Add a call to action.':'';
  const generate=async()=>{if(missing){setOpen(true);setError(missing);return;}setError('');setJob({state:'queued',progress:0,total:pending.length});
    try{const {operation_id}=await request('/drafts',{list_id:listId,brief});
      for(;;){const op=await request('/operations/'+operation_id);setJob(op);if(op.state==='completed')break;if(['canceled','attention','interrupted'].includes(op.state)){setError(op.error||'Drafting stopped.');return;}await new Promise(r=>setTimeout(r,900));}
      await load();onGenerated?.();setTimeout(()=>setJob(null),1200);}catch(e){setError(e.message);setJob(null);}};
  const running=job&&job.state!=='completed';
  const pct=job?.total?Math.round(job.progress/job.total*100):job?.state==='completed'?100:6;
  return <section className="dash-rise rounded-xl border bg-card">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600"><Sparkles className="size-4"/></span>
      <div className="min-w-0 flex-1"><p className="text-sm font-medium">{pending.length?`${pending.length} selected lead${pending.length===1?'':'s'} without a draft`:selected.length?'Every selected lead has a draft':'No leads selected'}</p>
        <p className="text-xs text-muted-foreground">{demo?'Template drafts in demo mode':`Written with ${providerName||'your AI provider'}`} · {selected.length} selected of {list.leads.length}</p></div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={()=>setOpen(o=>!o)} aria-expanded={open}>Your offer<ChevronDown className={cn('transition-transform duration-200',open&&'rotate-180')}/></Button>
        {pending.length?<Button size="sm" className="flex-1 bg-violet-600 text-white hover:bg-violet-700 sm:flex-none" disabled={running} onClick={generate}>{running?<Loader2 className="animate-spin"/>:<Sparkles/>}Generate {pending.length}</Button>
        :<Button size="sm" variant="outline" className="flex-1 sm:flex-none" onClick={()=>navigate('/app/lists/'+listId)}>Select leads<ArrowRight/></Button>}
      </div>
    </div>
    {job&&<div className="px-4 pb-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span className="flex items-center gap-1.5">{job.state==='completed'?<Check className="size-3.5 text-emerald-600"/>:<Loader2 className="size-3.5 animate-spin"/>}{job.state==='completed'?'Drafts ready':'Writing drafts'}</span><span className="tabular-nums">{job.progress||0} of {job.total||pending.length}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-violet-600 transition-[width] duration-500" style={{width:`${pct}%`}}/></div></div>}
    {error&&<p className="mx-4 mb-4 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert"><AlertTriangle className="mt-0.5 size-4 shrink-0"/>{error}</p>}
    {open&&<div className="animate-in fade-in slide-in-from-top-1 grid grid-cols-1 gap-4 border-t p-4 duration-200 md:grid-cols-2">
      <F id="d-product" label="Product or service"><Input id="d-product" value={brief.product||''} onChange={set('product')}/></F>
      <F id="d-sender" label="Your name / sign-off"><Input id="d-sender" value={brief.sender||''} onChange={set('sender')}/></F>
      <F id="d-value" label="Value proposition" hint="What you actually offer. No unsupported claims." className="md:col-span-2"><Textarea id="d-value" rows={3} value={brief.value_proposition||''} onChange={set('value_proposition')}/></F>
      <F id="d-tone" label="Tone"><Dropdown id="d-tone" className="w-full" value={brief.tone||'Professional'} onChange={set('tone')} options={['Professional','Friendly','Direct','Warm','Concise']}/></F>
      <F id="d-cta" label="Call to action"><Input id="d-cta" value={brief.cta||''} placeholder="Would a 15-minute call be useful?" onChange={set('cta')}/></F>
    </div>}
  </section>;
}
