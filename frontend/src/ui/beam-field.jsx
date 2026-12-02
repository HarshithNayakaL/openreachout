import React,{useState} from 'react';
// Bottom-edge travelling beam while focused, after Spectrum UI's Beam Search. Pure CSS so it passes the app CSP.
export function BeamField({children,alwaysOn=false,className=''}){
  const [active,setActive]=useState(false);
  return <div className={`ora-beam ${active||alwaysOn?'is-active':''} ${className}`} onFocusCapture={()=>setActive(true)} onBlurCapture={()=>setActive(false)}>{children}<span className="ora-beam-line" aria-hidden="true"/></div>;
}
