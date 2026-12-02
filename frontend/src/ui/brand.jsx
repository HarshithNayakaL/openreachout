import React from 'react';
export function ProductMark(){return <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M21 6H11a5 5 0 0 0-5 5v10a5 5 0 0 0 5 5h10a5 5 0 0 0 5-5V11M15 17 26 6m-8 0h8v8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>;}
export function Brand({navigate}){return <a href="/" onClick={event=>{event.preventDefault();navigate('/');}} className="ora-brand" aria-label="OpenReachOut home"><ProductMark/><span>openreachout</span></a>;}
