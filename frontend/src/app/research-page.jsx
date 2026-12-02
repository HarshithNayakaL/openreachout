import React,{useEffect,useMemo,useState} from 'react';
import {MailCheck,Minus,Plus,ArrowUp,ArrowRight,FolderOpen,Users,Mail,Coins,UserSearch,Target,BadgeCheck,Sparkles,PenLine,ShieldCheck,Lock,Clock,MoreHorizontal,ListChecks,Wand2,CircleCheck,CircleDashed} from 'lucide-react';
import {BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer} from 'recharts';
import {Card,CardAction,CardContent,CardDescription,CardHeader,CardTitle} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Progress} from '@/components/ui/progress';
import {Spinner} from '@/components/ui/spinner';
import {ToggleGroup,ToggleGroupItem} from '@/components/ui/toggle-group';
import {Empty,EmptyContent,EmptyDescription,EmptyHeader,EmptyMedia,EmptyTitle} from '@/components/ui/empty';
import {Item,ItemActions,ItemContent,ItemDescription,ItemGroup,ItemMedia,ItemTitle} from '@/components/ui/item';
import {CountUp} from '../ui/count-up';
import {ThinkingLoader} from '../components/affect/thinking-loader';
import {request,stageRequirements,authorize} from '../legacy/controllers';
import {cn} from '@/lib/utils';
import {DitherSky,AgentFlow} from '../ui/showcase';
import {AgentFleet} from '../ui/agent-run';
import {AwaySummary} from '../ui/agent-work';
import {NewPill} from '../ui/new-pill';
import {listItems} from './list-status';
import {UserSearch as FinderIcon,PenLine as WriterIcon} from 'lucide-react';

const templates=[['SaaS founders','Find founders of B2B SaaS startups in India with teams of 10–50 people.'],['Agency owners','Find owners of independent marketing agencies in London serving B2B companies.'],['Sales leaders','Find heads of sales at software startups in the United States with teams of 20–100 people.']];
const money=value=>`$${((value||0)/1e6).toFixed(2)}`;
// Uses the visitor's own clock and time zone, so each person sees the greeting for their local time.
const greeting=(d=new Date())=>{const h=d.getHours();return h>=5&&h<12?'Good morning':h>=12&&h<17?'Good afternoon':h>=17&&h<22?'Good evening':'Good night';};
const useNow=()=>{const [now,setNow]=useState(()=>new Date());useEffect(()=>{const t=setInterval(()=>setNow(new Date()),60000);return()=>clearInterval(t);},[]);return now;};
const ago=value=>{if(!value)return '';const s=Date.now()/1000-value;if(s<3600)return `${Math.max(1,Math.round(s/60))} min ago`;if(s<86400)return `${Math.round(s/3600)} h ago`;return new Date(value*1000).toLocaleDateString(undefined,{month:'short',day:'numeric'});};
const tones={blue:'bg-blue-50 text-blue-600',orange:'bg-orange-50 text-orange-500',violet:'bg-violet-50 text-violet-600',green:'bg-emerald-50 text-emerald-600'};

export function ResearchPage({data,navigate,refresh}){
  const now=useNow();
  const [brief,setBrief]=useState(()=>history.state?.landingBrief||''),[count,setCount]=useState('10'),[custom,setCustom]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{history.replaceState({},'',location.href);},[]);
  const settings=data.settings||{},auth=data.access.authenticated,lists=data.lists||[];
  const budget=settings.budget_micro||0,spent=settings.spent_micro||0,reserved=settings.reserved_micro||0,free=Math.max(0,budget-spent-reserved);
  const provider=(settings.ai_providers||[]).find(item=>item.id===settings.ai_provider);
  const submit=async event=>{
    event?.preventDefault();if(busy)return;
    if(brief.trim().length<10){setError('Describe your audience in at least 10 characters.');return;}
    setBusy(true);setError('');
    try{const result=await request('/requirements/preview',{requirements:brief,desired_count:Math.min(50,Math.max(1,Number(count)||10))});stageRequirements({...result,request_id:crypto.randomUUID()});navigate('/app/review');}catch(problem){setError(problem.message);}finally{setBusy(false);}
  };
  const workload=useMemo(()=>{
    const review=lists.filter(list=>list.state==='review'),researching=lists.filter(list=>['running','researching','queued'].includes(list.state)),ready=lists.filter(list=>list.state==='ready'&&list.draft_count<list.count),drafted=lists.filter(list=>list.count>0&&list.draft_count>=list.count);
    return [['Needs review',review,'#f97316'],['Researching',researching,'#2563eb'],['Ready to draft',ready,'#7c3aed'],['Drafted',drafted,'#16a34a']];
  },[lists]);
  const chart=lists.slice(0,6).map(list=>({name:list.name.length>18?list.name.slice(0,17)+'…':list.name,Leads:list.count,Drafts:list.draft_count}));
  const pipeline=[[UserSearch,'Find',settings.treg_configured],[Target,'Score',settings.decisions_configured],[BadgeCheck,'Enrich',settings.treg_configured],[Sparkles,'Context',settings.agent_configured],[PenLine,'Draft',provider?.configured]];
  const leadsWithEmail=lists.reduce((sum,list)=>sum+(list.count||0),0);
  const crewData={
    finder:{Icon:UserSearch,title:'Finder',task:settings.mode==='demo'?'Demo records':settings.treg_configured?'Treg people search':'Add TREG_TOKEN to search',state:busy?'Running':lists.length?'Done':settings.treg_configured?'Ready':settings.mode==='demo'?'Ready':'Not set',meta:`${lists.length} lists · ${settings.saved_leads||0} leads kept`},
    qualifier:{Icon:Target,title:'Qualifier',task:'Gemini Decision 1 fit scoring',state:settings.decisions_configured?(settings.qualification_policy?.enabled?'Ready':'Off'):'Not set',meta:settings.qualification_policy?.enabled?`Min. fit ${settings.qualification_policy.min_fit_score}`:'Optional step'},
    enricher:{Icon:BadgeCheck,title:'Enricher',task:'Email lookup for your shortlist',state:settings.treg_configured?'Ready':'Not set',meta:`${money(spent)} spent so far`},
    writer:{Icon:PenLine,title:'Writer',task:`Drafts with ${provider?.name||'your AI provider'}`,state:(settings.saved_drafts||0)>0?'Done':provider?.configured||settings.mode==='demo'?'Ready':'Not set',meta:`${settings.saved_drafts||0} drafts saved`},
  };
  const fleet=lists.slice(0,6).map(list=>{
    const st=list.state==='review'?'needs':['running','researching','queued'].includes(list.state)?'running':list.state==='failed'||list.state==='interrupted'?'failed':'done';
    const drafted=list.count>0&&list.draft_count>=list.count;
    return {id:String(list.id),name:list.name,goal:`${list.count} leads · ${list.draft_count} drafts`,status:st==='done'&&!drafted?'needs':st,cost:(list.spent_micro||0)/1e6,mins:0,subs:[
      {name:'Finder',Icon:FinderIcon,task:'Treg people search',status:st==='running'?'running':st==='failed'?'failed':'done',cost:(list.spent_micro||0)/1e6,count:`${list.count} leads`},
      {name:'Writer',Icon:WriterIcon,task:'Draft introductions',status:drafted?'done':st==='running'?'queued':'needs',cost:0,count:`${list.draft_count} of ${list.count}`},
    ]};
  });
  const unlock=async()=>{try{await authorize();refresh();}catch{}};

  return <div data-dash className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
    <div className="flex min-w-0 flex-col gap-6">
      <section className="relative overflow-hidden rounded-2xl px-5 pt-6 pb-5 sm:px-7">
      <DitherSky cell={5}/>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white/40"/>
      <div className="relative flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 text-white">
        <div><p className="text-sm text-white font-medium on-dither">{now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</p><h1 className="mt-1 text-4xl font-semibold tracking-tight text-white">{greeting(now)}</h1><p className="mt-1 text-sm text-white font-medium on-dither">{auth?`${lists.length} lists · ${settings.saved_drafts||0} drafts ready · ${money(free)} research budget left`:'Describe an audience to get started. Saved work unlocks with the owner password.'}</p></div>
        <div className="flex items-center gap-2"><span className="flex items-center gap-1.5 text-sm text-white font-medium on-dither"><Clock className="size-4"/>Updated just now</span><Badge variant="outline" className={settings.mode==='demo'?'border-amber-200 bg-amber-50 text-amber-700':'border-emerald-200 bg-emerald-50 text-emerald-700'}><span className={cn('size-1.5 rounded-full',settings.mode==='demo'?'bg-amber-500':'bg-emerald-500')}/>{settings.mode==='demo'?'Demo':'Live'}</Badge></div>
      </div>

      <form onSubmit={submit} className="rounded-2xl border border-white/60 bg-card p-2 shadow-[0_20px_50px_-24px_#1e3a8a99]">
        <label htmlFor="audience-brief" className="sr-only">Who do you want to reach?</label>
        <textarea id="audience-brief" value={brief} onChange={event=>{setBrief(event.target.value);setError('');}} onKeyDown={event=>{if(event.key==='Enter'&&(event.metaKey||event.ctrlKey))submit();}} rows={3} maxLength={4000} placeholder="Who do you want to reach? e.g. Founders of B2B SaaS startups in India with 10–50 people" className="w-full resize-none bg-transparent px-3 pt-2 text-base outline-none sm:h-16 placeholder:text-muted-foreground/70" aria-invalid={!!error}/>
        <div className="flex flex-wrap items-center gap-2 px-1 pb-1">
          {templates.map(([title,text])=><Button key={title} type="button" variant="outline" size="sm" className="rounded-full" onClick={()=>{setBrief(text);setError('');}}><Wand2/>{title}</Button>)}
          <div className="ml-auto flex items-center gap-2"><span className="hidden text-xs text-muted-foreground sm:inline">Leads</span><ToggleGroup value={[custom?'custom':count]} onValueChange={value=>{if(!value[0])return;if(value[0]==='custom'){setCustom(true);}else{setCustom(false);setCount(value[0]);}}} variant="outline" size="sm" spacing={0} aria-label="Leads to find">{['5','10','25','50'].map(value=><ToggleGroupItem key={value} value={value} className="px-2.5">{value}</ToggleGroupItem>)}<ToggleGroupItem value="custom" className="px-2.5">Custom</ToggleGroupItem></ToggleGroup>
            {custom&&<div className="animate-in fade-in zoom-in-95 flex h-7 items-center rounded-lg border bg-background duration-150" role="group" aria-label="Custom lead count">
              <button type="button" onClick={()=>setCount(c=>String(Math.max(1,Number(c)-1)))} disabled={Number(count)<=1} className="flex size-7 items-center justify-center rounded-l-lg text-muted-foreground hover:bg-muted disabled:opacity-40" aria-label="Fewer leads"><Minus className="size-3.5"/></button>
              <input value={count} inputMode="numeric" onChange={e=>{const v=e.target.value.replace(/\D/g,'');setCount(v===''?'':String(Math.min(50,Number(v))));}} onBlur={()=>setCount(c=>String(Math.min(50,Math.max(1,Number(c)||1))))} aria-label="Number of leads, 1 to 50" className="h-full w-9 border-x bg-transparent text-center text-sm tabular-nums outline-none"/>
              <button type="button" onClick={()=>setCount(c=>String(Math.min(50,Number(c)+1)))} disabled={Number(count)>=50} className="flex size-7 items-center justify-center rounded-r-lg text-muted-foreground hover:bg-muted disabled:opacity-40" aria-label="More leads"><Plus className="size-3.5"/></button>
            </div>}
            <Button type="submit" size="icon-lg" className="rounded-full bg-violet-600 text-white hover:bg-violet-700" disabled={busy} aria-label="Review requirements">{busy?<Spinner/>:<ArrowUp/>}</Button></div>
        </div>
        {(busy||error)&&<div className="border-t px-3 pt-2 pb-1 text-sm">{busy?<ThinkingLoader variant="plain" size="sm" phases={['Reading your brief','Finding roles','Finding locations','Building criteria']} interval={450}/>:<span className="text-destructive">{error}</span>}</div>}
      </form>
      </div>
      </section>

      <a href="/app/spam-check" onClick={event=>{event.preventDefault();navigate('/app/spam-check');}} className="group relative flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden rounded-2xl border border-violet-200 bg-[linear-gradient(110deg,#faf5ff,#ffffff_55%,#fdf4ff)] p-4 shadow-[0_6px_20px_-12px_rgb(124_58_237/.35)] transition-shadow hover:shadow-[0_12px_30px_-14px_rgb(124_58_237/.45)] sm:px-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white"><MailCheck className="size-5"/></span>
        <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 text-sm font-semibold">Spam checker<NewPill/></span><span className="mt-0.5 block text-sm text-muted-foreground">Paste any email. Gemini scores the spam risk and agents rewrite what would land it in spam.</span></span>
        <span className="flex items-center gap-1 text-sm font-medium text-violet-700">Check an email<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5"/></span>
      </a>
      <section className="flex flex-col gap-3"><div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><h2 className="text-base font-semibold">Overview</h2><span className="text-xs text-muted-foreground">Free to review · password before paid research</span></div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard icon={FolderOpen} tone="blue" label="Saved lists" value={lists.length} note={`${lists.filter(list=>list.mode==='live').length} live · ${lists.filter(list=>list.mode==='demo').length} demo`} auth={auth}/>
          <StatCard icon={Users} tone="orange" label="Leads kept" value={settings.saved_leads??0} note="Across saved lists" auth={auth}/>
          <StatCard icon={Mail} tone="violet" label="Drafts ready" value={settings.saved_drafts??0} note="Edit, then send yourself" auth={auth}/>
          <StatCard icon={Coins} tone="green" label="Budget left" value={free/1e6} prefix="$" decimals note={`of ${money(budget)} ceiling`} auth={auth}/>
        </div>
      </section>

      <section className="flex flex-col gap-3"><div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><h2 className="text-base font-semibold">Workload</h2><span className="flex items-center gap-1.5 text-xs text-muted-foreground"><ListChecks className="size-3.5"/>{lists.length} lists</span></div>
        <div className="grid grid-cols-1 overflow-hidden rounded-xl border bg-card sm:grid-cols-2 xl:grid-cols-4">{workload.map(([label,items,color],index)=><button key={label} type="button" onClick={()=>items[0]&&navigate('/app/lists/'+items[0].id)} className={cn('flex min-w-0 items-center gap-3 p-4 text-left transition-colors hover:bg-muted/40',index>0&&'border-t sm:border-t-0 sm:border-l',index===2&&'sm:border-l-0 sm:border-t xl:border-t-0 xl:border-l')}>
          <Ring value={lists.length?items.length/lists.length:0} color={color} label={items.length}/>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{label}</span><span className="block truncate text-xs text-muted-foreground">{items.length?`${items.length} list${items.length===1?'':'s'}`:'Nothing here'}</span></span>
        </button>)}</div>
      </section>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b py-4"><CardTitle>Research crew</CardTitle><CardDescription>Each agent is one step you approve. Status comes from your setup and saved lists.</CardDescription><CardAction><Button variant="outline" size="sm" onClick={()=>navigate('/app/settings')}>Configure</Button></CardAction></CardHeader>
        <CardContent className="bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] [background-size:16px_16px] py-8"><AgentFlow label="Research crew status" data={crewData} footer={<><span className="flex items-center gap-1.5"><Coins className="size-3.5"/>{money(spent+reserved)} of {money(budget)}</span><span className="hidden h-3 w-px bg-border sm:block"/><span className="flex items-center gap-1.5"><Users className="size-3.5"/>{settings.saved_leads||0} leads</span><span className="hidden h-3 w-px bg-border sm:block"/><span className="flex items-center gap-1.5"><Mail className="size-3.5"/>{settings.saved_drafts||0} drafts</span></>}/></CardContent>
      </Card>
      <AwaySummary items={listItems(lists)} onOpen={item=>navigate(`/app/lists/${item.id}`)}/>
      {fleet.length>0&&<AgentFleet runs={fleet} example={false}/>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Card className="gap-4">
          <CardHeader><CardTitle>Research budget</CardTitle><CardDescription>Treg spending against your ceiling</CardDescription><CardAction><Badge variant="outline"><Clock/>Lifetime</Badge></CardAction></CardHeader>
          <CardContent className="flex flex-col gap-5">
            <p className="flex items-baseline gap-2"><span className="text-4xl font-semibold tracking-tight tabular-nums">{money(budget)}</span><span className="text-sm text-muted-foreground">ceiling</span></p>
            <div className="grid grid-cols-3 gap-2 text-sm">{[['Spent',spent,'bg-blue-600'],['Reserved',reserved,'bg-orange-500'],['Available',free,'bg-muted-foreground/30']].map(([label,value,color])=><div key={label}><p className="font-semibold tabular-nums">{budget?Math.round(value/budget*100):0}% <span className="text-xs font-normal text-muted-foreground">{money(value)}</span></p><p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn('size-2 rounded-full',color)}/>{label}</p></div>)}</div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">{budget>0&&<><span className="bg-blue-600" style={{width:`${spent/budget*100}%`}}/><span className="bg-orange-500" style={{width:`${reserved/budget*100}%`}}/></>}</div>
            <p className="text-xs text-muted-foreground">AI drafting is billed separately by your provider{provider?` (${provider.name})`:''}.</p>
          </CardContent>
        </Card>
        <Card className="gap-2">
          <CardHeader><CardTitle>Leads and drafts by list</CardTitle><CardDescription>How far each audience has progressed</CardDescription><CardAction><Button variant="outline" size="sm" onClick={()=>navigate('/app/lists')}>All lists</Button></CardAction></CardHeader>
          <CardContent>{auth&&chart.length?<div className="h-56"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} barGap={6} margin={{top:8,right:4,left:-24,bottom:0}}>
            <CartesianGrid vertical={false} stroke="#eee" strokeDasharray="3 4"/><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{fontSize:11,fill:'#737373'}}/><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{fontSize:11,fill:'#737373'}}/>
            <Tooltip cursor={{fill:'#f5f5f5'}} contentStyle={{borderRadius:10,border:'1px solid #e5e5e5',fontSize:12}}/>
            <Bar dataKey="Leads" fill="#2563eb" radius={[6,6,0,0]} maxBarSize={36}/><Bar dataKey="Drafts" fill="#f59e0b" radius={[6,6,0,0]} maxBarSize={36}/>
          </BarChart></ResponsiveContainer></div>:<Empty className="h-56"><EmptyHeader><EmptyDescription>{auth?'Charts appear after your first list.':'Unlock to see your lists.'}</EmptyDescription></EmptyHeader></Empty>}</CardContent>
        </Card>
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-4"><CardTitle>Recent activity</CardTitle><CardAction><Button variant="ghost" size="sm" onClick={()=>navigate('/app/lists')}>View all<ArrowRight/></Button></CardAction></CardHeader>
        <CardContent className="px-0">{!auth?<Empty className="py-10"><EmptyHeader><EmptyMedia variant="icon"><Lock/></EmptyMedia><EmptyTitle>Saved work is private</EmptyTitle><EmptyDescription>Enter the owner password to see your lists and drafts.</EmptyDescription></EmptyHeader><EmptyContent><Button variant="outline" onClick={unlock}>Unlock</Button></EmptyContent></Empty>
          :lists.length?<ul className="divide-y">{lists.slice(0,6).flatMap(list=>[list.draft_count>0&&{list,key:list.id+'d',text:<>Generated <b className="font-medium">{list.draft_count} drafts</b> for <b className="font-medium">{list.name}</b></>,pill:['Drafted','bg-violet-50 text-violet-700'],icon:PenLine},{list,key:list.id+'r',text:<>Researched <b className="font-medium">{list.count} leads</b> for <b className="font-medium">{list.name}</b></>,pill:list.mode==='demo'?['Demo','bg-amber-50 text-amber-700']:list.state==='ready'?['Ready','bg-emerald-50 text-emerald-700']:['Review','bg-blue-50 text-blue-700'],icon:UserSearch}]).filter(Boolean).slice(0,6).map(({list,key,text,pill,icon:Icon})=><li key={key} className="flex items-center gap-3 px-5 py-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted"><Icon className="size-4 text-muted-foreground"/></span>
            <span className="min-w-0 flex-1"><span className="line-clamp-2 block text-sm leading-5">{text}</span><span className="text-xs text-muted-foreground">{ago(list.created_at)} · {list.mode==='demo'?'Labelled demo':'Live research'}</span></span>
            <span className={cn('hidden items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium sm:inline-flex',pill[1])}><span className="size-1.5 rounded-full bg-current"/>{pill[0]}</span>
            <Button variant="ghost" size="icon-sm" aria-label={`Open ${list.name}`} onClick={()=>navigate('/app/lists/'+list.id)}><MoreHorizontal/></Button>
          </li>)}</ul>
          :<Empty className="py-10"><EmptyHeader><EmptyMedia variant="icon"><FolderOpen/></EmptyMedia><EmptyTitle>No research yet</EmptyTitle><EmptyDescription>Describe an audience above to create your first list.</EmptyDescription></EmptyHeader></Empty>}</CardContent>
      </Card>
    </div>

    <aside className="flex flex-col gap-4">
      <Card className="gap-0 overflow-hidden py-0">
        <div aria-hidden="true" className="h-20 bg-[linear-gradient(120deg,#ddd6fe,#fbcfe8_45%,#fef3c7_75%,#cffafe)]"/>
        <CardContent className="relative z-10 -mt-7 flex flex-col gap-4 pb-5">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_0_0_4px_var(--card),0_6px_16px_-6px_#0005]"><UserSearch className="size-6"/></span>
          <div><p className="text-lg font-semibold">Research pipeline</p><p className="text-sm text-muted-foreground">{pipeline.filter(step=>step[2]).length} of {pipeline.length} steps connected</p></div>
          <ItemGroup className="gap-1">{pipeline.map(([Icon,label,ok])=><Item key={label} size="sm" className="rounded-lg bg-muted/50 px-3 py-2"><ItemMedia><Icon className="size-4"/></ItemMedia><ItemContent><ItemTitle className="text-sm">{label}</ItemTitle></ItemContent><ItemActions>{ok?<CircleCheck className="size-4 text-emerald-600"/>:<CircleDashed className="size-4 text-muted-foreground"/>}</ItemActions></Item>)}</ItemGroup>
          <Button variant="outline" onClick={()=>navigate('/app/settings')}>Configure connections</Button>
        </CardContent>
      </Card>
      <Card className="gap-3"><CardHeader><CardTitle>Next up</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">
        {[[ListChecks,'Review a brief','Free · no lookup until you confirm','text-blue-600 bg-blue-50',()=>document.getElementById('audience-brief')?.focus()],[Mail,'Edit your drafts',`${settings.saved_drafts||0} drafts waiting`,'text-orange-500 bg-orange-50',()=>navigate('/app/drafts')],[ShieldCheck,'Check your ceiling',`${money(free)} available`,'text-emerald-600 bg-emerald-50',()=>navigate('/app/settings')]].map(([Icon,title,text,tone,action])=><button key={title} type="button" onClick={action} className="flex items-center gap-3 rounded-lg text-left hover:bg-muted/40"><span className={cn('flex size-9 items-center justify-center rounded-lg border',tone)}><Icon className="size-4"/></span><span><span className="block text-sm font-medium">{title}</span><span className="block text-xs text-muted-foreground">{text}</span></span></button>)}
      </CardContent></Card>
      <Card className="relative gap-3 overflow-hidden bg-[radial-gradient(circle_at_90%_0%,#ede9fe,transparent_55%),radial-gradient(circle_at_100%_100%,#fce7f3,transparent_50%)]">
        <CardHeader><span className="mb-2 flex size-9 items-center justify-center rounded-lg border bg-card"><Sparkles className="size-4"/></span><CardTitle>Your outreach, summarized</CardTitle><CardDescription>{auth?`${settings.saved_leads||0} leads kept and ${settings.saved_drafts||0} drafts ready. Review them before you send from your inbox.`:'Unlock to see a summary of your saved work.'}</CardDescription></CardHeader>
        <CardContent className="flex gap-2"><Button onClick={()=>auth?navigate('/app/drafts'):unlock()}><Sparkles/>{auth?'Open drafts':'Unlock'}</Button><Button variant="outline" onClick={()=>navigate('/app/lists')}>Lists</Button></CardContent>
      </Card>
    </aside>
  </div>;
}

function StatCard({icon:Icon,tone,label,value,note,prefix='',decimals=false,auth}){
  return <Card className="relative gap-3 overflow-hidden bg-[radial-gradient(#e5e5e5_1px,transparent_1px)] [background-size:10px_10px] [background-position:right_top]">
    <div className="absolute inset-0 bg-gradient-to-r from-card via-card/95 to-card/60"/>
    <CardHeader className="relative"><CardDescription className="text-sm">{label}</CardDescription><CardAction><span className={cn('flex size-8 items-center justify-center rounded-lg',tones[tone])}><Icon className="size-4"/></span></CardAction></CardHeader>
    <CardContent className="relative"><p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{auth?<CountUp value={value} decimals={decimals?2:0} prefix={prefix}/>:'—'}</p><p className="mt-1 text-xs text-muted-foreground">{auth?note:'Unlock to view'}</p></CardContent>
  </Card>;
}
function Ring({value,color,label}){const r=15,c=2*Math.PI*r;return <span className="relative flex size-10 items-center justify-center"><svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90"><circle cx="18" cy="18" r={r} fill="none" stroke="#e5e5e5" strokeWidth="3"/><circle cx="18" cy="18" r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${value*c} ${c}`} opacity={value?1:0} className="ring-draw" style={{"--ring":`${value*c}`}}/></svg><span className="text-sm font-semibold tabular-nums">{label}</span></span>;}
