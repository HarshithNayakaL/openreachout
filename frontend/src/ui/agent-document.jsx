import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Button} from './primitives';
import {Search,Mail,Check} from './icons';

// Original guided-document interaction, inspired by the public Affect UI reference.
// This is an illustration of review, never a claim that background agents are running.
const introduction='We help small teams bring lead research and personal drafts into one reviewed workflow.';
const endFrame=35+introduction.length;

export function AgentDocument(){
  const root=useRef(null),researchTarget=useRef(null),writingTarget=useRef(null);
  const [frame,setFrame]=useState(0),[playing,setPlaying]=useState(false),[points,setPoints]=useState({});
  const written=introduction.slice(0,Math.max(0,frame-35));
  useEffect(()=>{if(!playing)return;const timer=setInterval(()=>setFrame(value=>Math.min(endFrame,value+1)),65);return()=>clearInterval(timer);},[playing]);
  useEffect(()=>{if(frame>=endFrame)setPlaying(false);},[frame]);
  useLayoutEffect(()=>{
    const measure=()=>{
      if(!root.current)return;
      const bounds=root.current.getBoundingClientRect(),result={};
      for(const [key,target] of [['research',researchTarget.current],['writing',writingTarget.current]]){
        if(!target)continue;
        let box=target.getBoundingClientRect();
        const text=target.firstChild;
        if(text?.nodeType===Node.TEXT_NODE&&text.textContent.length){const range=document.createRange();const length=text.textContent.length;range.setStart(text,Math.max(0,length-1));range.setEnd(text,length);box=range.getBoundingClientRect();}
        const x=Math.min(bounds.width-24,Math.max(12,box.right-bounds.left)),y=box.bottom-bounds.top;
        result[key]={x,y,flip:x>bounds.width-170};
      }
      setPoints(result);
    };
    measure();const observer=new ResizeObserver(measure);if(root.current)observer.observe(root.current);addEventListener('resize',measure);document.fonts?.ready.then(()=>{if(root.current)measure();});
    return()=>{observer.disconnect();removeEventListener('resize',measure);};
  },[written]);
  const replay=()=>{setFrame(0);setPlaying(true);};
  return <div className="ora-agent-review" id="agent-review">
    <div className="ora-agent-toolbar"><span>Illustrated review</span><div><Button variant="secondary" onClick={()=>playing?setPlaying(false):frame>=endFrame?replay():setPlaying(true)}>{playing?'Pause walkthrough':frame>=endFrame?'Replay walkthrough':'Play walkthrough'}</Button>{frame>0&&frame<endFrame&&<Button variant="ghost" onClick={replay}>Restart</Button>}</div></div>
    <div className={'ora-agent-document '+(playing?'ora-agent-playing':'')} ref={root}>
      <div className="ora-review-source"><div className="ora-document-heading"><Search/><h3>The audience brief</h3></div><p>Find <span ref={researchTarget} className={'ora-context-selection '+(frame>12?'is-reviewed':'')}>software founders in India</span> with teams of 10–50 people.</p><div className={'ora-review-comment '+(frame>18?'is-visible':'')}><Check/><p>Keep the role and location. Review the evidence before enriching contacts.</p></div></div>
      <div className="ora-review-writing"><div className="ora-document-heading"><Mail/><h3>A personal introduction</h3></div><p>Hi there,</p><p className="ora-typed-introduction"><span className="ora-sr-only">{introduction}</span><span aria-hidden="true" ref={writingTarget}>{written||' '}</span>{playing&&frame>=35&&<span className="ora-writing-caret" aria-hidden="true"/>}</p><p>Would a short walkthrough be useful?</p></div>
      <GuideCursor point={points.research} name="Research" kind="research"/>
      {frame>=35&&<GuideCursor point={points.writing} name="Writing" kind="writing"/>}
    </div>
    <p className="ora-agent-caption">Example copy and guided pointers. Your live drafts use your reviewed facts and chosen AI provider.</p>
  </div>;
}

function GuideCursor({point,name,kind}){if(!point)return null;return <div className={'ora-guide-cursor ora-guide-'+kind} data-flip={point.flip} aria-hidden="true" style={{transform:`translate(${point.x}px,${point.y}px)`}}><svg width="24" height="28" viewBox="0 0 24 28" fill="none"><path d="M3 2 21 15.5 12.2 17.2 8.8 25 3 2Z" fill="currentColor" stroke="white" strokeWidth="1.5" strokeLinejoin="round"/></svg><span className="ora-cursor-flag">{name}</span></div>;}
