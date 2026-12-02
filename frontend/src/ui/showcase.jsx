import React,{useEffect,useRef} from 'react';
import {UserSearch,Target,BadgeCheck,PenLine,Check,Coins,Clock,Mail,Building2,MapPin} from 'lucide-react';
import {Spinner} from '@/components/ui/spinner';
import {cn} from '@/lib/utils';

// Ordered-dither pixel sky: a vertical gradient with drifting cloud fields, drawn on a low-res canvas
// and scaled up with nearest-neighbour so every pixel reads as a tile.
const BAYER=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]].map(row=>row.map(value=>(value+0.5)/16));
export function DitherSky({className='',palette=['#1e3a8a','#1d4ed8','#3b82f6','#93c5fd','#e0f2fe','#ffffff'],cell=6}){
  const ref=useRef(null);
  useEffect(()=>{
    const canvas=ref.current,ctx=canvas.getContext('2d');let frame=0,raf=0,width=0,height=0;
    const colors=palette.map(hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]);
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const blobs=Array.from({length:7},(_,i)=>({x:Math.random(),y:0.62+Math.random()*0.35,r:0.14+Math.random()*0.16,s:0.00015+Math.random()*0.0002,k:i}));
    const resize=()=>{const box=canvas.getBoundingClientRect();width=Math.max(1,Math.ceil(box.width/cell));height=Math.max(1,Math.ceil(box.height/cell));canvas.width=width;canvas.height=height;};
    const draw=()=>{
      const image=ctx.createImageData(width,height),data=image.data;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const nx=x/width,ny=y/height;let v=ny*ny*0.7;
        for(const b of blobs){const bx=((b.x+frame*b.s)%1.3)-0.15,dx=(nx-bx)*1.6,dy=ny-b.y,d=Math.sqrt(dx*dx+dy*dy);v+=Math.max(0,1-d/b.r)*0.55;}
        v=Math.min(0.999,Math.max(0,v))*(colors.length-1);
        const base=Math.floor(v),frac=v-base,index=frac>BAYER[y%4][x%4]?Math.min(base+1,colors.length-1):base,c=colors[index],o=(y*width+x)*4;
        data[o]=c[0];data[o+1]=c[1];data[o+2]=c[2];data[o+3]=255;
      }
      ctx.putImageData(image,0,0);frame++;if(!reduce)raf=requestAnimationFrame(()=>setTimeout(draw,60));
    };
    resize();draw();const observer=new ResizeObserver(()=>{resize();if(reduce)draw();});observer.observe(canvas);
    return()=>{cancelAnimationFrame(raf);observer.disconnect();};
  },[cell]);
  return <canvas ref={ref} aria-hidden="true" className={cn('absolute inset-0 size-full [image-rendering:pixelated]',className)}/>;
}

// Lead ID cards hanging from a line, gently swaying.
const people=[
  {name:'Aarav Mehta',role:'Co-founder',company:'Northwind Cloud',place:'Bengaluru',tone:'from-violet-200 to-fuchsia-100',fit:'Strong fit'},
  {name:'Sara Iyer',role:'CEO',company:'Ledgerline',place:'Pune',tone:'from-sky-200 to-cyan-100',fit:'Good fit'},
  {name:'Nisha Rao',role:'Co-founder',company:'Brightpath',place:'Hyderabad',tone:'from-amber-200 to-orange-100',fit:'Strong fit'},
  {name:'Dev Kapoor',role:'Founder',company:'Fieldnote',place:'Mumbai',tone:'from-emerald-200 to-lime-100',fit:'Review'},
];
const Rope=({className})=><span aria-hidden="true" className={cn('pointer-events-none absolute inset-x-0 top-6',className)}><span className="absolute inset-x-0 top-0 h-px bg-zinc-300"/><span className="absolute -top-[5px] left-0 size-2.5 rounded-full border border-zinc-300 bg-white"/><span className="absolute -top-[5px] right-0 size-2.5 rounded-full border border-zinc-300 bg-white"/></span>;
export function HangingLeads(){
  return <div className="relative mx-auto max-w-5xl" role="img" aria-label="Illustration of four example lead cards">
    <Rope className="hidden md:block"/>
    <div className="relative grid grid-cols-1 gap-8 md:grid-cols-4 md:gap-6 md:pt-6">{[people.slice(0,2),people.slice(2,4)].map((pair,row)=><div key={row} className="relative grid grid-cols-2 gap-4 pt-6 sm:gap-6 md:contents"><Rope className="md:hidden"/>{pair.map((person,i)=>{const index=row*2+i;return <div key={person.name} className="ora-sway flex flex-col items-center" style={{animationDelay:`${index*-1.3}s`}}>
      <span className={cn('w-px bg-zinc-300',index%2?'h-8 md:h-14':'h-8')}/><span className="-mt-1 mb-1 h-2.5 w-10 rounded-full border border-zinc-300 bg-zinc-100"/>
      <div className="w-full max-w-[210px] rounded-2xl border bg-card p-3 shadow-[0_18px_40px_-20px_#0005]">
        <div className={cn('flex aspect-[4/3] items-end justify-center overflow-hidden rounded-xl bg-gradient-to-br',person.tone)}><span className="mb-3 flex size-16 items-center justify-center rounded-full bg-white/70 text-xl font-semibold text-zinc-700 backdrop-blur">{person.name.split(' ').map(part=>part[0]).join('')}</span></div>
        <p className="mt-3 text-sm font-semibold">{person.name}</p><p className="text-xs text-muted-foreground">{person.role} · {person.company}</p>
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground"><span className="flex min-w-0 items-center gap-1"><MapPin className="size-3 shrink-0"/><span className="truncate">{person.place}</span></span><span className={cn('shrink-0 rounded-full px-1.5 py-0.5 font-medium whitespace-nowrap',person.fit==='Review'?'bg-zinc-100 text-zinc-600':'bg-emerald-50 text-emerald-700')}>{person.fit}</span></div>
        <div className="mt-2 flex h-5 gap-px opacity-70" aria-hidden="true">{Array.from({length:28},(_,i)=><span key={i} className="flex-1 bg-zinc-800" style={{opacity:(i*7%5)/5+0.2}}/>)}</div>
      </div>
    </div>;})}</div>)}</div>
    <p className="mt-6 text-center text-xs tracking-wide text-muted-foreground uppercase">Example leads</p>
  </div>;
}

// Agent flow tree: the four agents as connected nodes with status and cost.
const nodes={
  finder:{Icon:UserSearch,title:'Finder',task:'Search Treg · Founders, India',state:'Done',meta:'24 leads · $0.30',x:50,y:0},
  qualifier:{Icon:Target,title:'Qualifier',task:'Gemini fit scoring',state:'Done',meta:'18 strong fits',x:22,y:1},
  enricher:{Icon:BadgeCheck,title:'Enricher',task:'Email lookup for shortlist',state:'Running',meta:'12 of 18 · $0.12',x:78,y:1},
  writer:{Icon:PenLine,title:'Writer',task:'Draft with Claude',state:'Waiting',meta:'Needs your approval',x:50,y:2},
};
export function AgentFlow({data=nodes,footer,label='Example agent run: Finder, then Qualifier and Enricher, then Writer waiting for approval'}){
  const badge=state=>state==='Done'?<span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"><Check className="size-3"/>Done</span>:state==='Running'?<span className="flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700"><Spinner className="size-3"/>Running</span>:state==='Ready'?<span className="flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700"><Check className="size-3"/>Ready</span>:state==='Not set'?<span className="flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-zinc-600">Not set</span>:<span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"><Clock className="size-3"/>{state}</span>;
  const Node=({id})=>{const n=data[id];return <div className={cn('w-full max-w-56 rounded-xl border bg-card p-3 text-left shadow-[0_10px_30px_-18px_#0006]',n.state==='Running'&&'ring-2 ring-blue-500/30')}>
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5"><span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted"><n.Icon className="size-4"/></span><span className="text-sm font-semibold">{n.title}</span><span className="ml-auto">{badge(n.state)}</span></div>
    <p className="mt-2 text-xs text-muted-foreground">{n.task}</p><p className="mt-1 text-xs font-medium tabular-nums">{n.meta}</p>
  </div>;};
  return <div className="relative mx-auto w-full max-w-[640px]" role="img" aria-label={label}>
    <div className="flex justify-center"><Node id="finder"/></div>
    <svg className="block h-10 w-full" viewBox="0 0 640 40" preserveAspectRatio="none" aria-hidden="true"><path d="M320 0 V20 H160 V40 M320 20 H480 V40" fill="none" stroke="#d4d4d8" strokeWidth="1.5" strokeDasharray="4 4" className="ora-dash"/></svg>
    <div className="grid grid-cols-2 gap-3 sm:gap-4"><div className="flex justify-center"><Node id="qualifier"/></div><div className="flex justify-center"><Node id="enricher"/></div></div>
    <svg className="block h-10 w-full" viewBox="0 0 640 40" preserveAspectRatio="none" aria-hidden="true"><path d="M160 0 V20 H320 V40 M480 0 V20 H320" fill="none" stroke="#d4d4d8" strokeWidth="1.5" strokeDasharray="4 4" className="ora-dash"/></svg>
    <div className="flex justify-center"><Node id="writer"/></div>
    {footer!==null&&<div className="mx-auto mt-6 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl border bg-card sm:rounded-full px-4 py-2 text-xs whitespace-nowrap text-muted-foreground shadow-xs">{footer||<><span className="flex items-center gap-1.5"><Coins className="size-3.5"/>$0.42 of $1.00</span><span className="hidden h-3 w-px bg-border sm:block"/><span className="flex items-center gap-1.5"><Mail className="size-3.5"/>12 emails found</span><span className="hidden h-3 w-px bg-border sm:block"/><span className="flex items-center gap-1.5"><Building2 className="size-3.5"/>Example run</span></>}</div>}
  </div>;
}
