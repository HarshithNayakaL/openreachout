import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Button,ButtonLink,Textarea,NumberField,Table,TableHeader,TableColumn,TableBody,TableRow,TableCell} from './ui/primitives';
import {Search,Arrow,External,Mail,Filter,Shield,Folder,Settings,People} from './ui/icons';
import {configureLegacy,request,guardedNavigate,authorize,stageRequirements,renderLegacy,disposeLegacy,clearLegacyDirty} from './legacy/controllers';
import {Homepage} from './pages/homepage';
import {Brand} from './ui/brand';
import {Spinner} from './components/affect/spinner';
import './styles/app.css';

const audienceExamples=[['SaaS founders','Find founders of B2B SaaS startups in India with teams of 10–50 people.'],['Agency owners','Find owners of independent marketing agencies in London serving B2B companies.'],['Sales leaders','Find heads of sales at software startups in the United States with teams of 20–100 people.']];
const money=value=>`$${(value/1e6).toFixed(2)}`;
const date=value=>new Date(value*1000).toLocaleDateString(undefined,{month:'short',day:'numeric'});


function App(){
  const [path,setPath]=useState(location.pathname),[epoch,setEpoch]=useState(0),[data,setData]=useState(null),[loadError,setLoadError]=useState('');
  const navigate=useCallback((target,state={})=>{history.pushState(state,'',target);setPath(target.split('?')[0]);window.scrollTo({top:0,behavior:'instant'});},[]);
  const refresh=useCallback(()=>setEpoch(value=>value+1),[]);
  useLayoutEffect(()=>configureLegacy(navigate,refresh),[navigate,refresh]);
  useEffect(()=>{const pop=()=>{clearLegacyDirty();setPath(location.pathname);refresh();};addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop);},[refresh]);
  useEffect(()=>{
    document.title=path==='/'?'OpenReachOut | Research people. Write with purpose.':'OpenReachOut | Research';
    if(!path.startsWith('/app'))return;
    let active=true;setLoadError('');setData(null);
    (async()=>{try{const access=await request('/access/status');const [settings,lists]=access.authenticated?await Promise.all([request('/settings'),request('/lists')]):[access.preview,{lists:[]}];if(active)setData({access,settings,lists:lists.lists});}catch(error){if(active)setLoadError(error.message);}})();
    return()=>{active=false;};
  },[path,epoch]);
  const go=(target,state)=>guardedNavigate(target,state);
  const activeNavigation=path==='/app/drafts'||path.endsWith('/drafts')?'/app/drafts':path.startsWith('/app/lists')?'/app/lists':path==='/app/settings'?'/app/settings':'/app';
  if(path==='/')return <Homepage navigate={go}/>;
  if(!path.startsWith('/app'))return <div className="ora-notfound"><h1>Page not found</h1><Button onClick={()=>go('/app')}>Go to research</Button></div>;
  return <div className="ora-app">
    <header className="ora-app-header"><Brand navigate={go}/><nav aria-label="Main navigation">{[['Research','/app'],['Lists','/app/lists'],['Drafts','/app/drafts'],['Settings','/app/settings']].map(([label,url])=><a key={url} href={url} aria-current={activeNavigation===url?'page':undefined} onClick={event=>{event.preventDefault();go(url);}}>{label}</a>)}</nav></header>
    <main className={`ora-app-main ${path==='/app'?'ora-research-main':''}`}>
      {loadError?<ErrorState message={loadError} retry={refresh}/>:!data?<div className="ora-loading" role="status"><Spinner size={24}/>Loading your research…</div>:<>
        {data.settings.mode==='demo'&&<div className="ora-notice"><strong>Demo mode.</strong> Fictional leads and template drafts. <Button variant="secondary" onClick={async()=>{await request('/mode',{mode:'live'});refresh();}}>Switch to live</Button></div>}
        {path==='/app'?<Research data={data} navigate={go} refresh={refresh}/>:!data.access.authenticated&&path!=='/app/review'?<PrivateWork refresh={refresh}/>:<LegacyPage path={path} data={data} epoch={epoch}/>}
      </>}
    </main>
    <footer className="ora-app-footer"><span><Shield aria-hidden/>You review the research. You decide what gets sent.</span>{data?.access.local_preview&&<span>Local preview</span>}</footer>
  </div>;
}

function ErrorState({message,retry}){return <div className="ora-error" role="alert"><h2>Couldn’t load this screen.</h2><p>{message}</p><Button onClick={retry}>Try again</Button></div>;}

function PrivateWork({refresh}){const [error,setError]=useState('');return <section className="ora-private"><Shield/><h1>Your saved work is private.</h1><p>Enter the owner password to open lists, drafts, and settings.</p><Button onClick={async()=>{try{setError('');await authorize();refresh();}catch(error){setError(error.message);}}}>Open saved work</Button>{error&&<p role="status">{error}</p>}</section>;}

function Research({data,navigate,refresh}){
  const [brief,setBrief]=useState(()=>history.state?.landingBrief||''),[count,setCount]=useState(10),[selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{history.replaceState({},'',location.href);},[]);
  const changeBrief=value=>{setBrief(value);setSelected('');if(error)setError('');};
  const submit=async event=>{
    event.preventDefault();if(busy)return;
    if(brief.trim().length<10){setError('Describe your audience in at least 10 characters.');return;}
    setBusy(true);setError('');
    try{const result=await request('/requirements/preview',{requirements:brief,desired_count:count});stageRequirements({...result,request_id:crypto.randomUUID()});navigate('/app/review');}catch(error){setError(error.message);}finally{setBusy(false);}
  };
  return <>
    <section className="ora-composer-section"><div className="ora-section-heading"><h1>Who do you want to reach?</h1><p>Start with an audience. Review the details before research begins.</p></div>
      <form className="ora-composer" onSubmit={submit}>
        <Textarea label="Audience brief" name="requirements" value={brief} onChange={changeBrief} autoResize rows={4} maxRows={8} maxLength={4000} isRequired isInvalid={!!error} hint={error||'Include roles, location, industry, and company size where useful.'} placeholder="Founders of B2B software startups in India, with teams of 10–50 people." className="ora-composer-input"/>
        <div className="ora-audience-options" aria-label="Audience examples">{audienceExamples.map(([label,value])=><Button key={label} variant="secondary" aria-pressed={selected===label} onClick={()=>{setBrief(value);setSelected(label);setError('');}}>{label}</Button>)}</div>
        <div className="ora-composer-actions"><NumberField label="Leads to find" name="desired_count" value={count} onChange={value=>setCount(Number.isFinite(value)?value:10)} minValue={1} maxValue={50} className="ora-count-field"/><Button type="submit" disabled={busy} aria-busy={busy} trailingIcon={Arrow}>{busy?'Preparing your brief…':'Review requirements'}</Button></div>
      </form>
      <div className="ora-composer-boundary"><Shield/><span>Your password is requested before paid research.</span>{!data.settings.treg_configured&&<a href="/app/settings" onClick={event=>{event.preventDefault();navigate('/app/settings');}}>Set up Treg</a>}</div>
    </section>
    <section className="ora-recent-section"><div className="ora-section-line"><h2>Recent research</h2><a href="/app/lists" onClick={event=>{event.preventDefault();navigate('/app/lists');}}>All saved research <Arrow/></a></div>
      {!data.access.authenticated?<div className="ora-recent-empty"><Folder/><p>Saved lists stay private. You can prepare a new audience above.</p><Button variant="secondary" onClick={async()=>{try{await authorize();refresh();}catch{}}}>Open saved research</Button></div>:data.lists.length?<ResearchTable lists={data.lists.slice(0,5)} navigate={navigate}/>:<div className="ora-recent-empty"><Folder/><h3>Your first list starts with a brief.</h3><p>Describe the people you want to reach, then review your audience.</p></div>}
    </section>
  </>;
}

function ResearchTable({lists,navigate}){return <Table aria-label="Recent research" className="ora-research-table"><TableHeader><TableColumn isRowHeader>Audience</TableColumn><TableColumn>Progress</TableColumn><TableColumn>Updated</TableColumn></TableHeader><TableBody>{lists.map(list=><TableRow key={list.id} id={list.id} textValue={list.name}><TableCell><a href={'/app/lists/'+list.id} onClick={event=>{event.preventDefault();navigate('/app/lists/'+list.id);}} className="ora-research-name"><Folder/><span><strong>{list.name}</strong><span>{list.count} leads / {list.draft_count} drafts</span></span></a></TableCell><TableCell><span className={'ora-status '+(list.mode==='demo'?'ora-status-demo':'')}>{list.mode==='demo'?'Demo':list.state==='review'?'Ready to research':list.state}</span></TableCell><TableCell>{date(list.created_at)}</TableCell></TableRow>)}</TableBody></Table>;}

function LegacyPage({path,data,epoch}){
  const root=useRef(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;setError('');renderLegacy(root.current,path,data.settings,data.lists).catch(error=>{if(active)setError(error.message);});return()=>{active=false;disposeLegacy();};},[path,data,epoch]);
  return <>{error&&<ErrorState message={error} retry={()=>location.reload()}/>}<div ref={root} data-legacy-root className="legacy-page"/></>;
}

createRoot(document.getElementById('app')).render(<App/>);
