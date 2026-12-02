import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {FileText,Check,MessageSquare,RotateCcw} from 'lucide-react';
import {cn} from '@/lib/utils';

// Agents editing a draft like teammates in a multiplayer editor: named pointers, suggestions typed
// letter by letter, and a review comment beside the page. Original implementation; example content only.
const AGENTS={
  researcher:{name:'Researcher',color:'#2563eb',tint:'bg-blue-50 text-blue-700 decoration-blue-400',cost:0.02},
  writer:{name:'Writer',color:'#7c3aed',tint:'bg-violet-50 text-violet-700 decoration-violet-400',cost:0.01},
  editor:{name:'Editor',color:'#059669',tint:'bg-emerald-50 text-emerald-700 decoration-emerald-400',cost:0.01},
};
const DOC=[
  {type:'subject',parts:['Quick idea for Northwind’s ',{id:'s1',from:'growth plans',to:'Pune launch'}]},
  {type:'p',parts:['Hi Aarav,']},
  {type:'p',parts:['I saw Northwind ',{id:'p1',from:'recently expanded',to:'opened a Pune office for mid-market teams in October'},'.']},
  {type:'p',parts:['We help ',{id:'p2',from:'companies',to:'B2B teams of 20–50 people'},' keep outbound personal without adding headcount.']},
  {type:'p',parts:[{id:'p3',from:'Let me know if you want to chat.',to:'Would a 15-minute call next week be useful?'}]},
];
const SCRIPT=[
  {agent:'researcher',target:'p1',note:'Checking the source'},
  {agent:'writer',target:'s1',note:'Sharpening the subject'},
  {agent:'writer',target:'p2',note:'Naming the audience'},
  {agent:'editor',target:'p3',note:'Matching your CTA',comment:'Tone matches your brief. CTA kept to one question.'},
];
const TYPE_MS=38,MOVE_MS=750,HOLD_MS=650;

export function AgentCursors({className=''}){
  const root=useRef(null),targets=useRef({});
  const reduce=typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finalState=()=>Object.fromEntries(SCRIPT.map(s=>[s.target,{agent:s.agent,typed:DOC.flatMap(b=>b.parts).find(p=>p.id===s.target).to,done:true}]));
  const [edits,setEdits]=useState(()=>reduce?finalState():{});
  const [cursors,setCursors]=useState({});
  const [comment,setComment]=useState(reduce?SCRIPT.find(s=>s.comment):null);
  const [commentTop,setCommentTop]=useState(0);
  const column=useRef(null);
  const [accepted,setAccepted]=useState(false);
  const [run,setRun]=useState(0);
  const done=Object.values(edits).filter(e=>e.done).length;
  const cost=Object.values(edits).filter(e=>e.done).reduce((sum,e)=>sum+AGENTS[e.agent].cost,0);

  const place=useCallback((agent,target)=>{
    const el=targets.current[target],box=root.current;if(!el||!box)return;
    const a=el.getBoundingClientRect(),b=box.getBoundingClientRect();
    setCursors(c=>({...c,[agent]:{...c[agent],x:a.left-b.left+Math.min(a.width,160)-4,y:a.top-b.top+a.height-6,visible:true}}));
  },[]);

  useEffect(()=>{
    if(reduce||accepted)return;
    let cancelled=false;const timers=[];
    const wait=ms=>new Promise(resolve=>timers.push(setTimeout(resolve,ms)));
    (async()=>{
      setEdits({});setComment(null);setCursors({});
      await wait(500);
      for(const step of SCRIPT){
        if(cancelled)return;
        place(step.agent,step.target);setCursors(c=>({...c,[step.agent]:{...c[step.agent],note:step.note,active:true}}));
        await wait(MOVE_MS);
        const text=DOC.flatMap(b=>b.parts).find(p=>p.id===step.target).to;
        setEdits(e=>({...e,[step.target]:{agent:step.agent,typed:'',done:false}}));
        for(let i=1;i<=text.length;i++){
          if(cancelled)return;
          setEdits(e=>({...e,[step.target]:{agent:step.agent,typed:text.slice(0,i),done:false}}));
          place(step.agent,step.target);
          await wait(TYPE_MS);
        }
        setEdits(e=>({...e,[step.target]:{...e[step.target],done:true}}));
        if(step.comment){const el=targets.current[step.target],col=column.current;if(el&&col)setCommentTop(Math.max(0,el.getBoundingClientRect().top-col.getBoundingClientRect().top-10));setComment(step);}
        setCursors(c=>({...c,[step.agent]:{...c[step.agent],active:false}}));
        await wait(HOLD_MS);
        // Finished agents step aside so their label never covers the text.
        setCursors(c=>({...c,[step.agent]:{...c[step.agent],visible:false}}));
      }
      await wait(3200);
      if(!cancelled)setRun(r=>r+1);
    })();
    return()=>{cancelled=true;timers.forEach(clearTimeout);};
  },[run,accepted,reduce,place]);

  useLayoutEffect(()=>{const onResize=()=>setCursors({});addEventListener('resize',onResize);return()=>removeEventListener('resize',onResize);},[]);

  const renderPart=(part,key)=>{
    if(typeof part==='string')return <React.Fragment key={key}>{part}</React.Fragment>;
    const edit=edits[part.id];
    if(accepted&&edit)return <span key={key} ref={el=>targets.current[part.id]=el}>{edit.typed}</span>;
    if(!edit)return <span key={key} ref={el=>targets.current[part.id]=el}>{part.from}</span>;
    const agent=AGENTS[edit.agent];
    return <span key={key} ref={el=>targets.current[part.id]=el}>
      <span className="text-muted-foreground/70 line-through decoration-1">{part.from}</span>
      <span className={cn('ml-1 rounded-[3px] px-0.5 underline decoration-2 underline-offset-2',agent.tint)}>{edit.typed}{!edit.done&&<span className="ml-px inline-block h-[1.05em] w-px translate-y-[2px] animate-pulse align-baseline" style={{background:agent.color}}/>}</span>
    </span>;
  };

  return <div ref={root} className={cn('relative overflow-hidden rounded-2xl border bg-card text-left shadow-[0_24px_60px_-30px_#0004]',className)} role="img" aria-label="Example: three agents suggesting edits to an outreach draft, each change shown before you accept it">
    <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-5">
      <FileText className="size-4 text-muted-foreground"/>
      <span className="text-sm text-muted-foreground">Drafts <span className="px-1 text-muted-foreground/60">/</span><span className="text-foreground">Aarav Mehta</span></span>
      <div className="ml-auto flex items-center gap-3">
        <span className="flex -space-x-1.5">{Object.entries(AGENTS).map(([key,agent])=><span key={key} title={agent.name} className="flex size-6 items-center justify-center rounded-full border-2 border-card text-[10px] font-semibold text-white" style={{background:agent.color}}>{agent.name[0]}</span>)}</span>
        <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">{accepted?'Accepted':`${done} suggestion${done===1?'':'s'}`}</span>
        <span className="text-xs font-medium tabular-nums">${cost.toFixed(2)}</span>
        {accepted?<button type="button" onClick={()=>{setAccepted(false);setRun(r=>r+1);}} className="flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium hover:bg-muted"><RotateCcw className="size-3.5"/>Replay</button>
        :<button type="button" disabled={!done} onClick={()=>{setAccepted(true);setCursors({});}} className="flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-40"><Check className="size-3.5"/>Accept all</button>}
      </div>
    </div>
    <div className="grid gap-6 px-5 py-6 sm:px-8 md:grid-cols-[minmax(0,1fr)_200px]">
      <div className="min-w-0 space-y-3 text-[15px] leading-7">
        {DOC.map((block,index)=>block.type==='subject'
          ?<h4 key={index} className="text-lg font-semibold tracking-tight">{block.parts.map((part,i)=>renderPart(part,i))}</h4>
          :<p key={index} className="text-foreground/90">{block.parts.map((part,i)=>renderPart(part,i))}</p>)}
        <p className="pt-1 text-foreground/90">Best,<br/>Alex</p>
      </div>
      <div ref={column} className="relative hidden md:block">
        {comment&&!accepted&&<div className="animate-in fade-in slide-in-from-right-2 absolute inset-x-0 rounded-xl border bg-background p-3 text-xs shadow-sm duration-300" style={{top:commentTop}}>
          <div className="mb-1.5 flex items-center gap-1.5 font-medium"><span className="flex size-5 items-center justify-center rounded-full text-[10px] text-white" style={{background:AGENTS[comment.agent].color}}>{AGENTS[comment.agent].name[0]}</span>{AGENTS[comment.agent].name}<MessageSquare className="ml-auto size-3.5 text-muted-foreground"/></div>
          <p className="leading-5 text-muted-foreground">{comment.comment}</p>
        </div>}
      </div>
    </div>
    {Object.entries(cursors).map(([key,c])=>c&&!accepted&&<div key={key} aria-hidden="true" className={cn('pointer-events-none absolute top-0 left-0 z-10 transition-[transform,opacity] ease-out motion-reduce:transition-none',c.visible?'opacity-100':'opacity-0')} style={{transform:`translate(${c.x}px,${c.y}px)`,transitionDuration:`${MOVE_MS}ms,300ms`}}>
      <svg width="18" height="20" viewBox="0 0 18 20" className="drop-shadow-sm"><path d="M1.5 1.5 L16 9.2 L9.6 10.9 L6.6 17.8 Z" fill={AGENTS[key].color} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round"/></svg>
      <div className="mt-0.5 ml-3 w-max rounded-lg px-2 py-1 text-[11px] leading-4 text-white shadow-md" style={{background:AGENTS[key].color}}>
        <div className="flex items-center gap-2 font-medium">{AGENTS[key].name}<span className="rounded bg-white/20 px-1 tabular-nums">${AGENTS[key].cost.toFixed(2)}</span></div>
        {c.note&&<div className="text-white/85">{c.active?c.note:'Suggested'}</div>}
      </div>
    </div>)}
  </div>;
}
