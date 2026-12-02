import React,{useEffect,useRef,useState} from 'react';
import {FileText,Check,MessageSquare,RotateCcw} from 'lucide-react';
import {cn} from '@/lib/utils';

// Agents editing a draft like teammates in a multiplayer editor. Every agent runs its own loop at the
// same time: it drifts across the page while reading, moves to its target, selects the old words,
// types the replacement with the caret under its pointer, then wanders off or steps away.
// Original implementation; example content only.
const AGENTS={
  researcher:{name:'Researcher',color:'#2563eb',tint:'bg-blue-50 text-blue-700 decoration-blue-400',cost:0.02},
  writer:{name:'Writer',color:'#7c3aed',tint:'bg-violet-50 text-violet-700 decoration-violet-400',cost:0.01},
  editor:{name:'Editor',color:'#059669',tint:'bg-emerald-50 text-emerald-700 decoration-emerald-400',cost:0.01},
};
const DOC=[
  {type:'subject',parts:['Quick idea for Northwind’s ',{id:'s1',from:'growth plans',to:'Pune launch'}]},
  {type:'p',parts:['Hi Aarav,']},
  {type:'p',parts:['I saw Northwind ',{id:'p1',from:'recently expanded',to:'opened a Pune office in October'},'. ',{id:'r1',read:'Congratulations on the new team.'}]},
  {type:'p',parts:['We help ',{id:'p2',from:'companies',to:'B2B teams of 20–50 people'},' keep outbound personal ',{id:'r2',read:'without adding headcount'},'.']},
  {type:'p',parts:[{id:'p3',from:'Let me know if you want to chat.',to:'Would a 15-minute call next week be useful?'}]},
];
const PARTS=DOC.flatMap(b=>b.parts).filter(p=>typeof p!=='string');
const READS=['r1','r2','sig','s1','p1','p2','p3'];
// Each agent's own plan; they start at different times so the work overlaps.
const PLANS={
  researcher:{start:300,steps:[{read:'r1',note:'Reading the brief'},{edit:'p1',note:'Checking the source'},{read:'r2',note:'Verifying team size'},{away:true}]},
  writer:{start:1100,steps:[{read:'sig',note:'Reading the draft'},{edit:'s1',note:'Sharpening the subject'},{read:'r1',note:'Reading'},{edit:'p2',note:'Naming the audience'},{away:true}]},
  editor:{start:2200,steps:[{read:'r2',note:'Reviewing tone'},{read:'p1',note:'Waiting on Researcher'},{edit:'p3',note:'Matching your CTA',comment:'Tone matches your brief. One clear question as the CTA.'},{read:'sig',note:'Final pass'},{away:true}]},
};
const TYPE_MS=42,MOVE_MS=850,SELECT_MS=520;

export function AgentCursors({className=''}){
  const root=useRef(null),targets=useRef({}),column=useRef(null);
  const reduce=typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finalEdits=()=>Object.fromEntries(Object.entries(PLANS).flatMap(([agent,plan])=>plan.steps.filter(s=>s.edit).map(s=>[s.edit,{agent,typed:PARTS.find(p=>p.id===s.edit).to,phase:'done'}])));
  const [edits,setEdits]=useState(()=>reduce?finalEdits():{});
  const [cursors,setCursors]=useState({});
  const [comment,setComment]=useState(null);
  const [accepted,setAccepted]=useState(false);
  const [run,setRun]=useState(0);
  const done=Object.values(edits).filter(e=>e.phase==='done').length;
  const cost=Object.values(edits).filter(e=>e.phase==='done').reduce((sum,e)=>sum+AGENTS[e.agent].cost,0);

  // Point at a spot inside a target: start, middle, or the caret at the end of typed text.
  const point=(id,where='mid')=>{
    const box=root.current;if(!box)return null;
    const el=where==='caret'?(targets.current[id+':caret']||targets.current[id]):targets.current[id];if(!el)return null;
    const rects=[...el.getClientRects()],b=box.getBoundingClientRect();if(!rects.length)return null;
    const r=where==='caret'?rects[rects.length-1]:rects[0];
    const x=where==='caret'?r.right:where==='start'?r.left+4:r.left+Math.min(r.width*0.6,140);
    return {x:x-b.left-1,y:r.top-b.top+r.height*0.55};
  };

  useEffect(()=>{
    if(reduce||accepted)return;
    let cancelled=false;const timers=[];
    const wait=ms=>new Promise(resolve=>timers.push(setTimeout(resolve,ms)));
    const set=(agent,patch)=>!cancelled&&setCursors(c=>({...c,[agent]:{...c[agent],...patch}}));
    const move=(agent,id,where,extra={})=>{const p=point(id,where);if(p)set(agent,{...p,visible:true,...extra});};
    setEdits({});setComment(null);setCursors({});
    const jitter=(agent,ms)=>{const c=cursorsRef.current[agent];if(c)set(agent,{x:c.x+(Math.random()*24-12),y:c.y+(Math.random()*10-5)});return wait(ms);};
    const runAgent=async agent=>{
      const plan=PLANS[agent];await wait(plan.start);
      for(const step of plan.steps){
        if(cancelled)return;
        if(step.away){set(agent,{status:'Away',active:false});await wait(900);set(agent,{visible:false});return;}
        if(step.read){
          move(agent,step.read,'start',{status:step.note,active:false});await wait(MOVE_MS);
          // Reading: the pointer drifts along the line.
          for(let i=0;i<3&&!cancelled;i++){move(agent,step.read,i%2?'mid':'start');await jitter(agent,420+Math.random()*300);}
          continue;
        }
        const part=PARTS.find(p=>p.id===step.edit);
        move(agent,step.edit,'start',{status:step.note,active:true});await wait(MOVE_MS);
        setEdits(e=>({...e,[step.edit]:{agent,typed:'',phase:'select'}}));move(agent,step.edit,'caret');await wait(SELECT_MS);
        setEdits(e=>({...e,[step.edit]:{agent,typed:'',phase:'typing'}}));
        for(let i=1;i<=part.to.length;i++){
          if(cancelled)return;
          setEdits(e=>({...e,[step.edit]:{agent,typed:part.to.slice(0,i),phase:'typing'}}));
          await wait(TYPE_MS);move(agent,step.edit,'caret');
        }
        setEdits(e=>({...e,[step.edit]:{...e[step.edit],phase:'done'}}));
        set(agent,{status:'Suggested',active:false});
        if(step.comment){const el=targets.current[step.edit],col=column.current;if(el&&col)setComment({...step,agent,top:Math.max(0,el.getBoundingClientRect().top-col.getBoundingClientRect().top-12)});}
        await wait(500);
      }
    };
    Promise.all(Object.keys(PLANS).map(runAgent)).then(()=>wait(3500)).then(()=>{if(!cancelled)setRun(r=>r+1);});
    return()=>{cancelled=true;timers.forEach(clearTimeout);};
  },[run,accepted,reduce]);

  const cursorsRef=useRef(cursors);cursorsRef.current=cursors;
  useEffect(()=>{const onResize=()=>setRun(r=>r+1);addEventListener('resize',onResize);return()=>removeEventListener('resize',onResize);},[]);

  const ref=id=>el=>{targets.current[id]=el;};
  const renderPart=(part,key)=>{
    if(typeof part==='string')return <React.Fragment key={key}>{part}</React.Fragment>;
    if(part.read)return <span key={key} ref={ref(part.id)}>{part.read}</span>;
    const edit=edits[part.id];
    if(!edit||accepted&&!edit)return <span key={key} ref={ref(part.id)}>{part.from}</span>;
    const agent=AGENTS[edit.agent];
    if(accepted)return <span key={key} ref={ref(part.id)}>{edit.typed}</span>;
    if(edit.phase==='select')return <span key={key} ref={ref(part.id)} className="rounded-[3px]" style={{background:`${agent.color}26`,boxShadow:`inset 0 -2px ${agent.color}`}}><span ref={ref(part.id+':caret')}>{part.from}</span></span>;
    return <span key={key} ref={ref(part.id)}>
      <span className="text-muted-foreground/70 line-through decoration-1">{part.from}</span>{' '}
      <span className={cn('rounded-[3px] px-0.5 underline decoration-2 underline-offset-2',agent.tint)}><span ref={ref(part.id+':caret')}>{edit.typed}</span>{edit.phase==='typing'&&<span className="ml-px inline-block h-[1.05em] w-[1.5px] translate-y-[2px] align-baseline" style={{background:agent.color}}/>}</span>
    </span>;
  };

  const present=Object.entries(AGENTS).map(([key,agent])=>({key,agent,c:cursors[key]}));
  return <div ref={root} className={cn('relative overflow-hidden rounded-2xl border bg-card text-left shadow-[0_24px_60px_-30px_#0004]',className)} role="img" aria-label="Example: three agents working on an outreach draft at the same time, each suggestion shown before you accept it">
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-5">
      <FileText className="size-4 text-muted-foreground"/>
      <span className="text-sm text-muted-foreground">Drafts <span className="px-1 text-muted-foreground/60">/</span><span className="text-foreground">Aarav Mehta</span></span>
      <div className="ml-auto flex items-center gap-3">
        <span className="flex -space-x-1.5">{present.map(({key,agent,c})=><span key={key} title={`${agent.name}${c?.visible?'':' · away'}`} className={cn('relative flex size-6 items-center justify-center rounded-full border-2 border-card text-[10px] font-semibold text-white transition-opacity',c?.visible?'opacity-100':'opacity-40')} style={{background:agent.color}}>{agent.name[0]}{c?.visible&&<span className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-card bg-emerald-500"/>}</span>)}</span>
        <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">{accepted?'Accepted':`${done} suggestion${done===1?'':'s'}`}</span>
        <span className="text-xs font-medium tabular-nums">${cost.toFixed(2)}</span>
        {accepted?<button type="button" onClick={()=>{setAccepted(false);setRun(r=>r+1);}} className="flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium hover:bg-muted"><RotateCcw className="size-3.5"/>Replay</button>
        :<button type="button" disabled={!done} onClick={()=>{setAccepted(true);setCursors({});}} className="flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-40"><Check className="size-3.5"/>Accept all</button>}
      </div>
    </div>
    <div className="grid grid-cols-1 gap-6 px-5 pt-6 pb-12 sm:px-8 md:grid-cols-[minmax(0,1fr)_200px]">
      <div className="min-w-0 space-y-3 text-[15px] leading-7">
        {DOC.map((block,index)=>block.type==='subject'
          ?<h4 key={index} className="text-lg font-semibold tracking-tight">{block.parts.map((part,i)=>renderPart(part,i))}</h4>
          :<p key={index} className="text-foreground/90">{block.parts.map((part,i)=>renderPart(part,i))}</p>)}
        <p className="pt-1 text-foreground/90"><span ref={ref('sig')}>Best,</span><br/>Alex</p>
      </div>
      <div ref={column} className="relative hidden md:block">
        {comment&&!accepted&&<div className="animate-in fade-in slide-in-from-right-2 absolute inset-x-0 rounded-xl border bg-background p-3 text-xs shadow-sm duration-300" style={{top:comment.top}}>
          <div className="mb-1.5 flex items-center gap-1.5 font-medium"><span className="flex size-5 items-center justify-center rounded-full text-[10px] text-white" style={{background:AGENTS[comment.agent].color}}>{AGENTS[comment.agent].name[0]}</span>{AGENTS[comment.agent].name}<MessageSquare className="ml-auto size-3.5 text-muted-foreground"/></div>
          <p className="leading-5 text-muted-foreground">{comment.comment}</p>
        </div>}
      </div>
    </div>
    {present.map(({key,agent,c})=>c&&c.x!=null&&!accepted&&<div key={key} aria-hidden="true" className={cn('pointer-events-none absolute top-0 left-0 z-10 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none',c.visible?'opacity-100':'opacity-0')} style={{transform:`translate(${c.x}px,${c.y}px)`,transitionProperty:'transform,opacity',transitionDuration:c.active?'120ms,300ms':`${MOVE_MS}ms,400ms`}}>
      <svg width="18" height="20" viewBox="0 0 18 20" className="-translate-x-[2px] -translate-y-[2px] drop-shadow-sm"><path d="M1.5 1.5 L16 9.2 L9.6 10.9 L6.6 17.8 Z" fill={agent.color} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round"/></svg>
      <div className="mt-0.5 ml-3 w-max rounded-lg px-2 py-1 text-[11px] leading-4 text-white shadow-md" style={{background:agent.color}}>
        <div className="flex items-center gap-2 font-medium">{agent.name}<span className="rounded bg-white/20 px-1 tabular-nums">${agent.cost.toFixed(2)}</span></div>
        {c.status&&<div className="text-white/85">{c.status}</div>}
      </div>
    </div>)}
  </div>;
}
