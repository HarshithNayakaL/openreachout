import React,{useState} from 'react';
import {MailCheck,FileSpreadsheet,ArrowRight,ArrowUp,Wand2,UserSearch,Target,BadgeCheck,PenLine,Send,ShieldCheck,Coins,FlaskConical,Building2,MapPin,Mail,Check,GitBranch,Sparkles,Lock,Users} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Avatar,AvatarFallback} from '@/components/ui/avatar';
import {Accordion,AccordionContent,AccordionItem,AccordionTrigger} from '@/components/ui/accordion';
import {Spinner} from '@/components/ui/spinner';
import {request} from '../legacy/controllers';
import {AgentThinking} from '../components/application/agent-thinking/agent-thinking';
import {ThinkingLoader} from '../components/affect/thinking-loader';
import {ModelOrbit} from '../components/affect/model-orbit';
import {AgentCursors} from '../ui/agent-cursors';
import {NewPill} from '../ui/new-pill';
import {AgentFlameGraph,AgentGraph,AgentFleet} from '../ui/agent-run';
import {AgentPlan,ApprovalCard,ResearchProgress,FanOutGrid,InlineDiff} from '../ui/agent-work';
import {ProductMark} from '../ui/brand';
import {DitherSky,HangingLeads,AgentFlow} from '../ui/showcase';
import {cn} from '@/lib/utils';
import '../components/application/boardui-agent.css';

const templates=[['SaaS founders','Founders of B2B SaaS startups in India with 10–50 people'],['Agency owners','Owners of independent marketing agencies in London serving B2B companies'],['Sales leaders','Heads of sales at US software startups with 20–100 people']];
const leads=[['Aarav Mehta','Co-founder','Northwind Cloud','Found'],['Sara Iyer','CEO','Ledgerline','Found'],['Dev Kapoor','Founder','Fieldnote','Searching'],['Nisha Rao','Co-founder','Brightpath','Found']];
const Kicker=({children})=><p className="kicker inline-flex items-center gap-3 text-[15px] font-semibold text-foreground"><span aria-hidden="true" className="kicker-num font-mono text-sm font-medium text-violet-700 tabular-nums"/><span aria-hidden="true" className="h-px w-10 bg-foreground/40"/>{children}</p>;
const Pill=({children,onClick,href})=>{const inner=<>{children}<span className="flex size-6 items-center justify-center rounded-full bg-white text-violet-700"><ArrowRight className="size-3.5"/></span></>;const cls='inline-flex h-12 items-center gap-3 rounded-full bg-violet-600 pl-6 pr-3 text-[15px] font-medium text-white shadow-[0_8px_24px_-8px_#7c3aed99] transition hover:bg-violet-700';return href?<a href={href} onClick={onClick} className={cls}>{inner}</a>:<button type="button" onClick={onClick} className={cls}>{inner}</button>;};


export function Homepage({navigate}){
  const [query,setQuery]=useState(''),[submitted,setSubmitted]=useState(''),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const start=(brief=query)=>navigate('/app',{landingBrief:brief});
  const appLink=event=>{event.preventDefault();start();};
  const interpret=async event=>{
    event?.preventDefault();const text=query.trim();if(busy)return;
    if(text.length<10){setError('Describe an audience in at least 10 characters.');return;}
    setBusy(true);setError('');setResult(null);setSubmitted(text);
    try{const data=await request('/requirements/preview',{requirements:text,desired_count:10});setResult(data.list.criteria);}catch(problem){setError(problem.message);}finally{setBusy(false);}
  };
  return <div className="min-h-screen bg-background font-sans text-foreground">
    <div className="overflow-hidden">
      <header className="sticky top-0 z-30 border-b bg-background/85 px-5 backdrop-blur"><div className="mx-auto flex h-16 max-w-6xl items-center gap-8">
        <a href="/" className="flex items-center gap-2 font-semibold tracking-tight"><span className="flex size-8 items-center justify-center rounded-lg bg-violet-600 text-white [&_svg]:size-4"><ProductMark/></span>openreachout</a>
        <nav className="hidden items-center gap-6 text-sm whitespace-nowrap text-muted-foreground lg:flex" aria-label="Website navigation">{[['Spam checker','#spam-checker'],['How it works','#how'],['Features','#features'],['Compare','#compare'],['FAQ','#faq']].map(([label,href])=><a key={href} href={href} className="hover:text-foreground">{label}</a>)}</nav>
        <div className="ml-auto flex items-center gap-2"><Button variant="ghost" render={<a href="https://github.com/HarshithNayakaL/openreachout" target="_blank" rel="noopener noreferrer"/>} className="hidden sm:inline-flex"><GitBranch/>GitHub</Button><Button className="h-9 rounded-full px-4" render={<a href="/app" onClick={appLink}/>}>Open the app</Button></div>
      </div></header>

      <main>
        <section className="relative mx-2 mt-2 overflow-hidden rounded-[18px] px-5 pt-20 pb-16 text-center sm:mx-3">
          <DitherSky/>
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#ffffff00_0%,#ffffff00_55%,#ffffffd9_100%)]"/>
          <div className="relative mx-auto max-w-4xl">
            <a href="/app/spam-check" onClick={event=>{event.preventDefault();navigate('/app/spam-check');}} className="mx-auto mb-3 flex w-fit"><NewPill className="beam-dark py-1 text-[13px]">New · Spam checker <ArrowRight className="size-3.5"/></NewPill></a>
            <div className="mx-auto mb-6 flex w-fit max-w-full items-center gap-2 rounded-full border border-white/40 bg-white/80 py-1 pr-3 pl-1 text-xs whitespace-nowrap shadow-xs backdrop-blur sm:text-sm"><span className="shrink-0 rounded-full bg-violet-600 px-2 py-0.5 text-xs font-medium text-white">Open source</span><span className="truncate">No mailbox access<span className="hidden sm:inline">. Runs on your machine</span>.</span></div>
            <p className="text-sm text-white font-medium on-dither">[ For founders and small B2B teams ]</p>
            <h1 className="mt-3 text-[clamp(2.4rem,5.4vw,4.4rem)] leading-[0.98] font-semibold tracking-[-0.05em] text-white [text-shadow:0_2px_30px_#1e3a8a55]">Find the right people.<br/><span className="text-white font-medium on-dither">Write the email they’ll read.</span></h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-white font-medium on-dither">Describe an audience, review real leads with their evidence, and draft personal introductions you send from your own inbox.</p>
            <form onSubmit={interpret} className="mx-auto mt-9 max-w-2xl text-left">
              <div className="rounded-2xl border bg-card p-2 shadow-[0_20px_50px_-24px_#4c1d9566] ring-1 ring-black/5">
                <label htmlFor="hero-brief" className="sr-only">Who do you want to reach?</label>
                <textarea id="hero-brief" value={query} onChange={event=>{setQuery(event.target.value);setError('');}} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();interpret();}}} rows={3} maxLength={4000} placeholder="Who do you want to reach? Try: Founders of B2B SaaS startups in India with 10–50 people" className="w-full resize-none bg-transparent px-3 pt-2 text-base outline-none placeholder:text-muted-foreground/70 sm:h-14"/>
                <div className="flex flex-wrap items-center gap-2 px-1 pb-1">{templates.map(([title,text])=><Button key={title} type="button" variant="outline" size="sm" className="rounded-full" onClick={()=>{setQuery(text);setError('');}}><Wand2/>{title}</Button>)}<Button type="submit" size="icon-lg" className="ml-auto rounded-full bg-violet-600 text-white hover:bg-violet-700" disabled={busy} aria-label="Interpret brief">{busy?<Spinner/>:<ArrowUp/>}</Button></div>
              </div>
              <div className="mx-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-b-2xl border border-t-0 bg-muted/60 px-4 py-2 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Check className="size-3.5 text-emerald-600"/>Free brief check, nothing is searched</span><span className="flex items-center gap-1.5"><Lock className="size-3.5"/>Password before paid research</span></div>
              <div aria-live="polite">{(busy||error||result)&&<div className="mt-4 rounded-xl border bg-card p-4 text-sm">
                {submitted&&<p className="mb-3 text-muted-foreground">“{submitted}”</p>}
                {busy&&<ThinkingLoader phases={['Reading your brief','Finding roles','Finding locations','Building criteria']} interval={450}/>}
                {error&&<p className="text-destructive">{error}</p>}
                {result&&!busy&&<><dl className="grid grid-cols-2 gap-2">{[['Roles',result.roles,UserSearch],['Industry',result.industry,Building2],['Location',result.geography,MapPin],['Company type',result.company_type,Target]].map(([label,value,Icon])=><div key={label} className="rounded-lg border bg-muted/30 px-3 py-2"><dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="size-3.5"/>{label}</dt><dd className={cn('mt-0.5 font-medium',!value&&'font-normal text-muted-foreground')}>{value||'Add during review'}</dd></div>)}</dl><Button className="mt-3" onClick={()=>start(submitted)}>Use this brief in the app<ArrowRight/></Button></>}
              </div>}</div>
            </form>
          </div>
        </section>

        <section className="px-2 pt-3 pb-6 sm:px-3"><div className="relative overflow-hidden rounded-[18px] bg-[linear-gradient(180deg,#8b7cf6,#6d5ef0_40%,#c7c2fb)] px-4 pt-16 pb-20 sm:px-10">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff40_1px,transparent_1px)] [background-size:12px_12px] [mask-image:linear-gradient(#000,transparent_80%)]"/>
          <p className="absolute top-4 right-5 rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-medium tracking-wide text-white uppercase">Example data</p>
          <div className="relative mx-auto mb-6 flex w-fit items-center gap-3 rounded-full bg-white/85 py-1.5 pr-1.5 pl-2 text-sm shadow-lg backdrop-blur"><Avatar className="size-7"><AvatarFallback className="bg-violet-100 text-xs text-violet-700">F</AvatarFallback></Avatar><span><b className="font-semibold">Finder</b> found 24 leads for Founders · India</span><span className="rounded-full bg-neutral-900 px-3 py-1 text-xs text-white">Review</span></div>
          <div className="grid grid-cols-1 relative items-end gap-5 lg:grid-cols-[1fr_1.35fr_1fr]">
            <div className="rounded-2xl bg-white/90 p-4 shadow-xl backdrop-blur lg:mb-10">
              <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 font-medium"><PenLine className="size-4 text-violet-600"/>Draft</span><span className="text-xs text-muted-foreground">2 of 24</span></div>
              <div className="mt-3 flex items-center gap-2.5"><Avatar className="size-9"><AvatarFallback>AM</AvatarFallback></Avatar><div><p className="text-sm font-medium">Aarav Mehta</p><p className="text-xs text-muted-foreground">Northwind Cloud</p></div><Badge variant="outline" className="ml-auto border-emerald-200 bg-emerald-50 text-emerald-700">Strong fit</Badge></div>
              <p className="mt-3 rounded-xl bg-muted/70 p-3 text-sm">Hi Aarav, saw Northwind opened a Pune office for mid-market teams. Would a 15-minute call be useful?</p>
              <div className="mt-3 flex items-center gap-2"><span className="flex rounded-full bg-muted p-0.5 text-xs"><span className="rounded-full bg-white px-2.5 py-1 shadow-xs">Warm</span><span className="px-2.5 py-1 text-muted-foreground">Direct</span></span><span className="ml-auto flex items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 text-xs text-white"><Send className="size-3"/>Open in Gmail</span></div>
            </div>
            <div className="rounded-2xl bg-white/95 p-5 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-sm font-medium"><Users className="size-4 text-violet-600"/>Founders · B2B SaaS · India</span><span className="flex rounded-full bg-muted p-0.5 text-xs"><span className="rounded-full bg-white px-2.5 py-1 shadow-xs">Leads</span><span className="px-2.5 py-1 text-muted-foreground">Drafts</span></span></div>
              <p className="mt-3 flex items-baseline gap-2"><span className="text-4xl font-semibold tracking-tight">24</span><span className="text-sm text-muted-foreground">leads · 18 emails found · $0.42 spent</span></p>
              <div className="mt-4 divide-y rounded-xl border">{leads.map(([name,role,company,state])=><div key={name} className="flex items-center gap-3 px-3 py-2.5 text-sm"><Avatar className="size-7"><AvatarFallback className="text-[10px]">{name.split(' ').map(part=>part[0]).join('')}</AvatarFallback></Avatar><span className="min-w-0 flex-1"><span className="block truncate font-medium">{name}</span><span className="block truncate text-xs text-muted-foreground">{role} · {company}</span></span>{state==='Found'?<Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700"><Check/>Email</Badge>:<Badge variant="outline"><Spinner className="size-3"/>Searching</Badge>}</div>)}</div>
            </div>
            <div className="rounded-2xl bg-white/90 p-4 shadow-xl backdrop-blur lg:mb-16">
              <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 font-medium"><Coins className="size-4 text-violet-600"/>Spending ceiling</span><span className="text-xs text-muted-foreground">This search</span></div>
              <p className="mt-2 text-3xl font-semibold tracking-tight">$0.42<span className="text-base font-normal text-muted-foreground"> / $1.00</span></p>
              <div className="mt-3 flex items-end gap-1.5">{[30,45,38,60,42,72,55,88].map((height,index)=><span key={index} className={cn('flex-1 rounded-t-md',index===7?'bg-neutral-900':'bg-violet-200')} style={{height:`${height*0.6}px`}}/>)}</div>
              <div className="mt-3 divide-y rounded-xl border text-sm">{[['People search','$0.30'],['Email lookups','$0.12']].map(([label,value])=><div key={label} className="flex justify-between px-3 py-2"><span>{label}</span><span className="font-medium tabular-nums">{value}</span></div>)}</div>
            </div>
          </div>
        </div></section>

        <section className="px-5 py-14"><div className="mx-auto max-w-5xl text-center"><p className="text-sm"><b className="font-semibold">Connects with</b> <span className="text-muted-foreground">the providers you already pay for</span></p>
          <div className="mx-auto mt-6 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">{[['Treg','treg'],['Gemini','gemini'],['OpenAI','openai'],['Claude','claude-ai-icon'],['Gmail','gmail'],['Outlook','microsoft-outlook'],['CSV',null]].map(([name,logo],i)=><div key={name} className={cn('flex h-24 flex-col items-center justify-center gap-2.5 rounded-2xl border bg-card shadow-[0_1px_2px_rgb(15_23_42/.04),0_6px_18px_-10px_rgb(15_23_42/.14)] transition-transform hover:-translate-y-0.5',i===6&&'col-span-2 sm:col-span-1')}>
            {logo?<img src={`/assets/landing/logos/${logo}.svg`} alt="" className={cn('size-7 object-contain',logo==='treg'&&'rounded-md',logo==='openai'&&'scale-125')} loading="lazy"/>:<FileSpreadsheet className="size-7 text-emerald-600" strokeWidth={1.6}/>}
            <span className="text-sm font-medium text-foreground">{name}</span></div>)}</div>
        </div></section>

        <section id="how" className="border-t px-5 py-20"><div className="mx-auto max-w-6xl">
          <div className="text-center"><Kicker>How it works</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">Every paid step waits for your yes</h2><p className="mx-auto mt-3 max-w-xl text-muted-foreground">Four agents, one job each. Nothing moves forward until you confirm the criteria and the cost.</p></div>
          <div className="grid grid-cols-1 mt-12 gap-4 md:grid-cols-2 lg:grid-cols-4">{[
            ['01','Find','Treg searches with strict filters and a spending ceiling you confirm.',UserSearch,<div className="flex h-14 items-center gap-2 rounded-xl bg-white px-3 text-xs shadow-sm"><UserSearch className="size-4 text-violet-600"/>Founders · India<span className="ml-auto rounded-md bg-violet-50 px-1.5 py-0.5 text-violet-700">24</span></div>],
            ['02','Score','Optional Gemini fit scoring before you pay to enrich.',Target,<div className="flex h-14 items-center gap-2 rounded-xl bg-white px-3 text-xs shadow-sm"><Target className="size-4 text-violet-600"/><span>Fit</span><div className="h-1.5 flex-1 rounded-full bg-muted"><div className="h-full w-[86%] rounded-full bg-violet-600"/></div><b className="tabular-nums">2.6 / 3</b></div>],
            ['03','Enrich','Find business emails only for the shortlist you choose.',BadgeCheck,<div className="flex h-14 items-center gap-2 rounded-xl bg-white px-3 text-xs shadow-sm"><Mail className="size-4 text-violet-600"/><span className="min-w-0 flex-1 truncate">sara@ledgerline.example</span><Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Found</Badge></div>],
            ['04','Draft','Your chosen model writes; you edit and send from your inbox.',PenLine,<div className="flex h-14 items-center gap-2 rounded-xl bg-white px-3 text-xs shadow-sm"><ThinkingLoader variant="plain" size="sm" loop phases={['Writing draft','Matching your tone','Checking facts']} interval={1600}/></div>],
          ].map(([step,title,text,Icon,demo])=><div key={step} className="flex flex-col rounded-3xl bg-muted/60 p-6"><div className="flex items-center justify-between"><span className="flex size-10 items-center justify-center rounded-xl bg-white shadow-sm"><Icon className="size-5"/></span><span className="text-sm text-muted-foreground">[ {step} ]</span></div><h3 className="mt-6 text-xl font-semibold tracking-tight">{title}</h3><p className="mt-1.5 text-sm text-muted-foreground">{text}</p><div className="mt-auto pt-6">{demo}</div></div>)}</div>
        </div></section>

        <section className="border-t bg-violet-50/60 px-5 py-20"><div className="mx-auto max-w-6xl">
          <div className="text-center"><Kicker>Meet your leads</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">People, not rows.<br/><span className="text-muted-foreground">Each lead keeps its evidence.</span></h2></div>
          <div className="mt-10"><HangingLeads/></div>
        </div></section>

        <section className="border-t bg-[radial-gradient(#e4e4e7_1px,transparent_1px)] [background-size:16px_16px] px-5 py-20"><div className="mx-auto max-w-6xl">
          <div className="text-center"><Kicker>Agent run</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">Watch the crew work.<br/><span className="text-muted-foreground">Approve every hand-off.</span></h2></div>
          <div className="mt-12"><AgentFlow/></div>
        </div></section>

        <section className="border-t bg-[linear-gradient(180deg,#f5f3ff_0%,#faf7ff_55%,#f3f0ff_100%)] px-5 py-20"><div className="mx-auto max-w-6xl">
          <div className="text-center"><Kicker>Agent workflow</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">Plan it. Approve it.<br/><span className="text-muted-foreground">Watch it happen.</span></h2><p className="mx-auto mt-3 max-w-xl text-muted-foreground">Edit the plan before anything runs, say yes to every paid step, then watch leads and emails arrive.</p></div>
          <ol className="relative mx-auto mt-16 flex max-w-5xl flex-col gap-16 sm:gap-20">
            <span aria-hidden="true" className="absolute top-2 bottom-2 left-4 w-px bg-gradient-to-b from-violet-300 via-violet-200 to-transparent lg:left-1/2"/>
            {[['Review the plan','Edit, reorder or remove steps before anything runs. You see the most each one can cost.',<AgentPlan/>],
              ['Approve the spend','Every paid step waits for your yes, with the provider, ceiling and criteria in plain view.',<ApprovalCard/>],
              ['Leads arrive with evidence','Sources are read first. Each lead keeps where it came from and how well it fits.',<ResearchProgress/>],
              ['Emails, found in parallel','Lookups run side by side. Misses are never charged.',<FanOutGrid/>],
              ['Accept edits one by one','Suggested changes show as edits. Keep what sounds like you.',<InlineDiff/>]].map(([title,text,demo],i)=><li key={title} className="relative grid grid-cols-1 gap-6 pl-12 lg:grid-cols-2 lg:gap-16 lg:pl-0">
              <span className="absolute top-0 left-0 flex size-8 items-center justify-center rounded-full bg-violet-600 text-sm font-semibold text-white ring-4 ring-[#f7f4ff] lg:left-1/2 lg:-translate-x-1/2">{i+1}</span>
              <div className={cn('lg:pt-1',i%2?'lg:order-2 lg:pl-6':'lg:pr-6 lg:text-right')}><h3 className="text-xl font-semibold tracking-tight">{title}</h3><p className={cn('mt-2 max-w-sm text-muted-foreground',i%2?'':'lg:ml-auto')}>{text}</p></div>
              <div className={cn('min-w-0 [&>*]:border-violet-100 [&>*]:shadow-[0_1px_2px_rgb(76_29_149/.06),0_18px_40px_-20px_rgb(76_29_149/.28)]',i%2?'lg:order-1':'')}>{demo}</div>
            </li>)}
          </ol>
        </div></section>

        <section className="border-t px-5 py-20"><div className="mx-auto max-w-6xl">
          <div className="text-center"><Kicker>Mission control</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">See every call.<br/><span className="text-muted-foreground">Know what each one cost.</span></h2><p className="mx-auto mt-3 max-w-xl text-muted-foreground">Agents and providers as a live network, and each run as a flame graph you can zoom into by time or by cost.</p></div>
          <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-2 [&>*]:shadow-[0_1px_2px_rgb(15_23_42/.05),0_16px_36px_-18px_rgb(15_23_42/.22)]"><AgentGraph/><AgentFlameGraph/></div>
          <AgentFleet className="mt-5 border-violet-100 bg-violet-50/70 shadow-[0_1px_2px_rgb(15_23_42/.05),0_16px_36px_-18px_rgb(15_23_42/.22)]"/>
        </div></section>

        <section className="border-t bg-sky-50/60 px-5 py-20"><div className="mx-auto max-w-5xl">
          <div className="text-center"><Kicker>Agent review</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">Agents suggest.<br/><span className="text-muted-foreground">You accept what reads like you.</span></h2><p className="mx-auto mt-3 max-w-xl text-muted-foreground">Every change shows who made it, why, and what it cost. Nothing is applied until you accept it.</p></div>
          <AgentCursors className="mt-12"/>
          <p className="mt-4 text-center text-xs tracking-wide text-muted-foreground uppercase">Example draft</p>
        </div></section>

        <section id="spam-checker" className="border-t px-5 py-20"><div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div><Kicker>Spam checker</Kicker><h2 className="mt-3 text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">Land in the inbox,<br/><span className="text-muted-foreground">not the spam folder.</span></h2>
            <p className="mt-4 max-w-md text-muted-foreground">Paste any email or template. Gemini scores its spam risk, then three agents rewrite the trigger words, pushy claims and messy links while you watch.</p>
            <ul className="mt-6 flex flex-col gap-3 text-sm">{[['#e11d48','Deliverability','Spam words, caps, link-heavy copy'],['#7c3aed','Tone','Hype, unverifiable claims, false urgency'],['#2563eb','Clarity','One clear ask, length, placeholders']].map(([c,t,d])=><li key={t} className="flex items-start gap-3"><span className="mt-1.5 size-2 shrink-0 rounded-full" style={{background:c}}/><span><b className="font-medium">{t}</b> <span className="text-muted-foreground">· {d}</span></span></li>)}</ul>
            <div className="mt-8 flex flex-wrap items-center gap-3"><Pill href="/app/spam-check" onClick={event=>{event.preventDefault();navigate('/app/spam-check');}}>Check an email</Pill><NewPill>Free to try</NewPill></div>
          </div>
          <div className="rounded-2xl border bg-card shadow-[0_24px_60px_-30px_#0004]">
            <div className="flex items-center gap-3 border-b px-5 py-3"><MailCheck className="size-4 text-violet-600"/><span className="text-sm font-medium">Reviewed email</span><span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">Example</span></div>
            <div className="p-5 text-[15px] leading-7 sm:p-6"><p className="font-semibold"><span className="text-muted-foreground line-through">FREE trial - ACT NOW!!!</span> <span className="rounded bg-rose-50 px-0.5 text-rose-800 underline decoration-rose-400 decoration-2 underline-offset-2">A quicker way to book demos</span></p>
              <p className="mt-3">Hi Aarav, <span className="text-muted-foreground line-through">we GUARANTEE 300% more leads, 100% risk-free.</span> <span className="rounded bg-violet-50 px-0.5 text-violet-800 underline decoration-violet-400 decoration-2 underline-offset-2">teams like Northwind use us to keep outbound personal.</span></p>
              <p className="mt-3"><span className="text-muted-foreground line-through">Click here to claim your free offer!</span> <span className="rounded bg-blue-50 px-0.5 text-blue-800 underline decoration-blue-400 decoration-2 underline-offset-2">Would a 15-minute call next week help?</span></p></div>
            <div className="flex flex-wrap items-center gap-4 border-t px-5 py-4"><span className="flex items-center gap-2 text-sm"><span className="flex size-9 items-center justify-center rounded-full border-4 border-rose-500 text-xs font-semibold tabular-nums">82</span><ArrowRight className="size-4 text-muted-foreground"/><span className="flex size-9 items-center justify-center rounded-full border-4 border-emerald-500 text-xs font-semibold tabular-nums">12</span></span><span className="text-sm text-muted-foreground">Spam risk before and after</span></div>
          </div>
        </div></section>

        <section id="features" className="border-t bg-violet-50/50 px-5 py-20"><div className="mx-auto max-w-6xl">
          <div className="text-center"><Kicker>Features</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">Built for careful outreach, not volume</h2></div>
          <div className="grid grid-cols-1 mt-12 gap-4 lg:grid-cols-5">
            <div className="rounded-3xl border border-violet-100/70 bg-white p-7 shadow-[0_1px_2px_rgb(15_23_42/.05),0_16px_36px_-18px_rgb(15_23_42/.22)] lg:col-span-3"><h3 className="text-xl font-semibold tracking-tight">Ceilings, not surprises</h3><p className="mt-2 max-w-md text-sm text-muted-foreground">Confirm a per-search maximum. The server enforces a total budget, saves every provider receipt and never retries an uncertain paid call.</p>
              <div className="mt-6 rounded-2xl bg-white p-4 shadow-sm"><div className="flex justify-between text-sm"><span>Research budget</span><b>42%</b></div><div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted"><span className="w-[34%] bg-violet-600"/><span className="w-[8%] bg-orange-400"/></div><div className="mt-2 flex gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-violet-600"/>Spent</span><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-orange-400"/>Reserved</span></div></div></div>
            <div className="rounded-3xl border border-violet-100/70 bg-white p-7 shadow-[0_1px_2px_rgb(15_23_42/.05),0_16px_36px_-18px_rgb(15_23_42/.22)] lg:col-span-2"><h3 className="text-xl font-semibold tracking-tight">You press send</h3><p className="mt-2 text-sm text-muted-foreground">Copy, export CSV, or open Gmail, Outlook or your mail app. No mailbox connection.</p><div className="mt-6 flex flex-col gap-2">{['Gmail','Outlook','Default email app'].map(name=><div key={name} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm shadow-sm"><Send className="size-4 text-violet-600"/>{name}<ArrowRight className="ml-auto size-4 text-muted-foreground"/></div>)}</div></div>
            <div className="rounded-3xl border border-violet-100/70 bg-white p-7 shadow-[0_1px_2px_rgb(15_23_42/.05),0_16px_36px_-18px_rgb(15_23_42/.22)] lg:col-span-3"><h3 className="text-xl font-semibold tracking-tight">Any model you trust</h3><p className="mt-2 text-sm text-muted-foreground">OpenAI, Gemini and Claude directly, or any model behind an OpenAI-compatible endpoint. Only the one you select is called.</p><ModelOrbit className="mx-auto mt-2 max-w-md" label="AI model makers you can draft with, directly or through an OpenAI-compatible endpoint"/><p className="mt-2 text-center text-xs text-muted-foreground">Drag to turn</p></div>
            <div className="flex flex-col rounded-3xl border border-violet-100/70 bg-white p-7 shadow-[0_1px_2px_rgb(15_23_42/.05),0_16px_36px_-18px_rgb(15_23_42/.22)] lg:col-span-2"><h3 className="text-xl font-semibold tracking-tight">Labelled demo, never mixed</h3><p className="mt-2 text-sm text-muted-foreground">Try the whole flow with fictional people at .example domains. Demo lists and drafts stay labelled forever, and no provider is called.</p><div className="mt-6 flex flex-col gap-2">{[['Alex Morgan','Northstar Labs'],['Priya Shah','Forma Software'],['Jamie Park','Fieldwork']].map(([name,company])=><div key={name} className="flex h-12 items-center gap-3 rounded-xl bg-white px-3 text-sm shadow-sm"><FlaskConical className="size-4 text-amber-600"/><span className="min-w-0 flex-1 truncate">{name} · {company}</span><Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Demo</Badge></div>)}</div><div className="mt-auto flex items-center gap-2 pt-6 text-xs text-muted-foreground"><Check className="size-3.5 text-emerald-600"/>Switch to live anytime in Settings</div></div>
          </div>
        </div></section>

        <section id="compare" className="border-t px-5 py-20"><div className="mx-auto max-w-5xl">
          <div className="text-center"><Kicker>How it compares</Kicker><h2 className="mx-auto mt-3 max-w-2xl text-[clamp(1.9rem,4vw,3rem)] leading-tight font-semibold tracking-[-0.035em]">Own the workflow, keep your inbox yours</h2></div>
          <div className="mt-12 hidden md:block"><div className="grid grid-cols-[1.1fr_1fr_1fr_1fr] gap-x-3 text-sm">
            <div/>
            <div className="rounded-t-2xl bg-violet-600 p-4 text-center text-white"><p className="font-semibold">openreachout</p><p className="text-xs text-white/90">[ Local and reviewable ]</p></div>
            <div className="p-4 text-center"><p className="font-semibold">Spreadsheet + chatbot</p><p className="text-xs text-muted-foreground">[ Manual ]</p></div>
            <div className="p-4 text-center"><p className="font-semibold">Sales engagement suite</p><p className="text-xs text-muted-foreground">[ Automated sending ]</p></div>
            {(rows=>rows.map(([Icon,label,ours,manual,suite],index)=><React.Fragment key={label}>
              <div className="flex items-center gap-2 border-t py-4 font-medium"><Icon className="size-4 text-muted-foreground"/>{label}</div>
              <div className={cn('flex items-center border-t border-white/15 bg-violet-600 px-4 py-4 text-white',index===rows.length-1&&'rounded-b-2xl')}>{ours}</div>
              <div className="flex items-center border-t px-4 py-4 text-muted-foreground">{manual}</div>
              <div className="flex items-center border-t px-4 py-4 text-muted-foreground">{suite}</div>
            </React.Fragment>))([[Coins,'Spending control','Per-search ceiling and total budget','Whatever you track by hand','Seat and credit plans'],[ShieldCheck,'Mailbox access','None. You send.','None','Connects to your mailbox'],[Sparkles,'Model choice','OpenAI, Gemini, Claude or local','One chatbot at a time','Vendor’s model'],[Check,'Evidence per lead','Sources and fit kept with each lead','Copy and paste','Varies'],[Lock,'Where data lives','SQLite on your machine','Your files','Vendor cloud']])}
          </div></div>
          <div className="mt-10 flex flex-col gap-3 md:hidden">{(rows=>rows.map(([Icon,label,ours,manual,suite])=><div key={label} className="rounded-2xl border bg-card p-4 text-sm">
            <p className="flex items-center gap-2 font-medium"><Icon className="size-4 text-muted-foreground"/>{label}</p>
            <dl className="mt-3 grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-3 gap-y-2">
              <dt className="font-medium text-violet-700">openreachout</dt><dd className="font-medium">{ours}</dd>
              <dt className="text-muted-foreground">Spreadsheet + chatbot</dt><dd className="text-muted-foreground">{manual}</dd>
              <dt className="text-muted-foreground">Sales suite</dt><dd className="text-muted-foreground">{suite}</dd>
            </dl></div>))([[Coins,'Spending control','Per-search ceiling and total budget','Whatever you track by hand','Seat and credit plans'],[ShieldCheck,'Mailbox access','None. You send.','None','Connects to your mailbox'],[Sparkles,'Model choice','OpenAI, Gemini, Claude or local','One chatbot at a time','Vendor’s model'],[Check,'Evidence per lead','Sources and fit kept with each lead','Copy and paste','Varies'],[Lock,'Where data lives','SQLite on your machine','Your files','Vendor cloud']])}</div>
        </div></section>

        <section id="faq" className="border-t bg-stone-50 px-5 py-20"><div className="grid grid-cols-1 mx-auto max-w-5xl gap-10 md:grid-cols-[0.8fr_1.2fr]">
          <div><Kicker>FAQ</Kicker><h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em]">Before your first search</h2></div>
          <Accordion>{[['Where do the leads come from?','Treg supplies live search results and whatever evidence the source returns. Coverage varies by provider and region.'],['Can I control the cost?','Yes. You confirm a ceiling before research or enrichment. Treg spending is tracked; AI provider billing is separate.'],['Does it send emails?','No. You review editable drafts and send them from your own email application.'],['Which AI models can draft?','OpenAI, Gemini, Claude, or any OpenAI-compatible endpoint, including a local model.']].map(([question,answer])=><AccordionItem key={question} value={question}><AccordionTrigger className="items-center gap-4 py-4 text-base">{question}</AccordionTrigger><AccordionContent className="text-muted-foreground">{answer}</AccordionContent></AccordionItem>)}</Accordion>
        </div></section>

      </main>

      <footer className="relative isolate overflow-hidden border-t bg-[#fbfaff] text-foreground">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <span className="absolute -top-24 right-[8%] h-80 w-[36rem] rotate-[-18deg] rounded-full bg-violet-300/45 blur-[90px]"/>
          <span className="absolute top-40 right-[28%] h-64 w-[28rem] rotate-[24deg] rounded-full bg-sky-200/60 blur-[100px]"/>
          <span className="absolute top-72 -right-20 h-72 w-[30rem] rounded-full bg-pink-200/60 blur-[110px]"/>
          <span className="absolute inset-0 bg-[radial-gradient(#7c3aed0a_1px,transparent_1px)] [background-size:6px_6px]"/>
        </div>
        <div className="px-5 pt-20 pb-16 sm:pt-24"><div className="mx-auto max-w-6xl">
          <p className="text-sm text-muted-foreground">Start free · no card, no mailbox access</p>
          <h2 className="mt-3 max-w-xl text-[clamp(2.2rem,5vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.04em] text-foreground">Ready to reach the right people?</h2>
          <div className="mt-8 flex flex-wrap items-center gap-3"><Pill href="/app" onClick={appLink}>Start researching</Pill><a href="https://github.com/HarshithNayakaL/openreachout" target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border bg-white/70 px-5 text-sm font-medium text-foreground shadow-xs backdrop-blur transition-colors hover:bg-white"><GitBranch className="size-4"/>View on GitHub</a></div>
        </div></div>
        <div className="border-t border-violet-200/60 px-5">
          <div className="mx-auto grid max-w-6xl grid-cols-3 gap-x-6 gap-y-10 py-14 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div className="col-span-3 md:col-span-1"><a href="/" className="flex items-center gap-2 font-semibold"><span className="flex size-8 items-center justify-center rounded-lg bg-violet-600 text-white [&_svg]:size-4"><ProductMark/></span>openreachout</a><p className="mt-4 max-w-xs text-sm leading-6 text-muted-foreground">Find the people. Make the introduction. Open source, local-first, and you press send.</p></div>
        {[['Product',[['How it works','#how'],['Features','#features'],['Compare','#compare']]],['App',[['Research','/app'],['Lists','/app/lists'],['Drafts','/app/drafts']]],['Project',[['GitHub','https://github.com/HarshithNayakaL/openreachout'],['FAQ','#faq']]]].map(([title,links])=><div key={title}><p className="text-sm font-semibold text-foreground">{title}</p><ul className="mt-3 flex flex-col gap-2 text-sm text-zinc-700">{links.map(([label,href])=><li key={label}><a href={href} className="transition-colors hover:text-violet-700" {...(href.startsWith('/app')?{onClick:event=>{event.preventDefault();navigate(href);}}:{})}>{label}</a></li>)}</ul></div>)}
          </div>
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 border-t border-violet-200/60 py-6 text-xs text-muted-foreground"><span>© {new Date().getFullYear()} openreachout</span><span>MIT licensed · Hosted on Cloudflare</span></div>
        </div>
        <div className="relative h-28 sm:h-40"><DitherSky cell={5} palette={['#fbfaff','#ede9fe','#ddd6fe','#c4b5fd','#a78bfa','#8b5cf6']}/><div className="absolute inset-0 bg-gradient-to-b from-[#fbfaff] to-transparent"/></div>
      </footer>
    </div>
  </div>;
}
