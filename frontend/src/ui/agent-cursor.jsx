import React,{useEffect,useRef} from 'react';

// One agent pointer: rounded arrow + dark name flag with an agent-tinted glow.
// Position is driven by a critically damped spring on requestAnimationFrame and written
// straight to the DOM, so motion stays at the display's frame rate however often React renders.
const ARROW='M13.92 4.07c1.69.66 3.03 1.18 3.94 1.68.46.25.87.53 1.16.86.31.35.51.79.48 1.29-.03.51-.27.92-.62 1.23-.33.3-.77.53-1.25.74-.96.4-2.36.78-4.12 1.26-.56.15-.98.27-1.26.37-.26.1-.38.18-.47.27-.09.09-.17.21-.27.47-.1.28-.22.7-.37 1.26-.48 1.76-.86 3.16-1.26 4.12-.2.49-.44.93-.74 1.25-.32.35-.72.6-1.23.62-.51.03-.94-.17-1.29-.48-.33-.29-.61-.7-.86-1.16-.5-.91-1.02-2.25-1.68-3.94L1.66 7.76C.96 5.99.41 4.59.16 3.51-.09 2.44-.12 1.39.63.63 1.39-.12 2.44-.09 3.51.16c1.08.25 2.48.8 4.25 1.5l6.16 2.41Z';
const reduce=()=>typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

export function AgentCursor({x,y,visible,color,name,tag,status,fast=false}){
  const el=useRef(null),state=useRef(null),target=useRef({x,y,fast});
  target.current={x,y,fast};
  useEffect(()=>{
    let raf,last=performance.now();
    const tick=now=>{
      const node=el.current,t=target.current;
      if(node&&t.x!=null){
        let s=state.current;
        if(!s||reduce()){s=state.current={x:t.x,y:t.y,vx:0,vy:0};}
        else{
          const dt=Math.min(0.032,(now-last)/1000),k=t.fast?900:220,c=2*Math.sqrt(k);
          s.vx+=(k*(t.x-s.x)-c*s.vx)*dt;s.vy+=(k*(t.y-s.y)-c*s.vy)*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
        }
        node.style.transform=`translate3d(${s.x}px,${s.y}px,0)`;
      }
      last=now;raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
  },[]);
  return <div ref={el} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-10 will-change-transform" style={{opacity:visible?1:0,transition:'opacity .26s'}}>
    <svg viewBox="-2.186 -0.256 18.514 22.277" className="absolute top-0 left-0 h-[21px] w-[17px] -translate-x-[1px] -translate-y-[1px]" style={{filter:'drop-shadow(0 1px 3px rgb(0 0 0/.25))'}}><path transform="rotate(21.37)" d={ARROW} fill="#111113" stroke="#fff" strokeWidth="1.25"/></svg>
    <span className="absolute top-[19px] left-[14px] flex w-max max-w-60 flex-col gap-px rounded-lg bg-[#18181b]/95 px-[9px] py-[5px] text-xs leading-4 text-white" style={{boxShadow:`0 8px 18px -8px ${color}cc, 6px 8px 18px -8px ${color}80, 0 2px 6px -2px rgb(0 0 0/.3)`}}>
      <span className="flex items-center gap-2 font-medium"><span className="size-1.5 rounded-full" style={{background:color}}/>{name}{tag&&<span className="ml-auto rounded bg-white/12 px-1.5 py-px text-[11px] font-normal tabular-nums">{tag}</span>}</span>
      {status&&<span className="truncate text-[11.5px] text-white/70">{status}</span>}
    </span>
  </div>;
}
