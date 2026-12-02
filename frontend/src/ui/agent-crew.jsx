import React from 'react';
import {ThinkingOrb} from 'thinking-orbs';
import {AgentAvatar} from './agent-avatar';
// One card per stage of the real pipeline. Avatars from libraries.dev Bot Avatars, activity from libraries.dev Thinking Orbs.
export const crew=[
  {id:'finder',name:'Finder',role:'Searches Treg for people matching your brief',orb:'searching',type:'pebble',color:'#2F6B55'},
  {id:'qualifier',name:'Qualifier',role:'Scores fit with Gemini Decision 1',orb:'solving',type:'hexagon',color:'#B9852F'},
  {id:'enricher',name:'Enricher',role:'Finds business emails for your shortlist',orb:'connecting',type:'drop',color:'#3D6E8C'},
  {id:'writer',name:'Writer',role:'Drafts with your chosen AI model',orb:'composing',type:'cloud',color:'#8A4F3D'},
];
export function AgentCrew({status={},active,compact=false}){
  return <ul className={`ora-crew ${compact?'is-compact':''}`}>{crew.map(agent=>{
    const ready=status[agent.id],working=active===agent.id;
    return <li key={agent.id} className={`ora-crew-card ${working?'is-working':''}`}>
      <div className="ora-crew-avatar"><AgentAvatar type={agent.type} color={agent.color} size={compact?48:64} state={working?'working':ready===false?'sleeping':'default'}/></div>
      <div className="ora-crew-text"><strong>{agent.name}</strong><small>{agent.role}</small></div>
      <div className="ora-crew-state">{working?<><ThinkingOrb state={agent.orb} size={20} color={agent.color} theme="light"/><span>Working</span></>:ready===undefined?<span className="ora-pill">Example</span>:<span className={`ora-pill ${ready?'is-good':''}`}>{ready?'Ready':'Not set up'}</span>}</div>
    </li>;})}</ul>;
}
