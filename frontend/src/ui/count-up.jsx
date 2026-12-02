import React,{useEffect,useRef,useState} from 'react';

// Counts from 0 to a value once, in the surrounding font. Plain text, so it sits exactly like static numbers.
export function CountUp({value=0,decimals=0,prefix='',duration=900}){
  const reduce=typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [shown,setShown]=useState(reduce?value:0);const from=useRef(0);
  useEffect(()=>{if(reduce){setShown(value);return;}let frame;const start=performance.now(),a=from.current;
    const tick=t=>{const k=Math.min(1,(t-start)/duration),e=1-Math.pow(1-k,3);setShown(a+(value-a)*e);if(k<1)frame=requestAnimationFrame(tick);else from.current=value;};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[value]);
  const text=decimals?shown.toFixed(decimals):Math.round(shown).toLocaleString();
  return <span className="tabular-nums" aria-label={`${prefix}${decimals?value.toFixed(decimals):value.toLocaleString()}`}><span aria-hidden="true">{prefix}{text}</span></span>;
}
