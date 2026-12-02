import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Button,ButtonLink,Textarea,NumberField,Table,TableHeader,TableColumn,TableBody,TableRow,TableCell} from './ui/primitives';
import {Search,Arrow,External,Mail,Filter,Shield,Folder,Settings,People,Dashboard,ListIcon,MailEdit,Coins,UserSearch,Target,Verified,Magic} from './ui/icons';
import {BeamField} from './ui/beam-field';
import {RadioCards} from './ui/radio-cards';
import {Radar as RadarSpinner} from 'loading-dev';
import './components/loading/loading-dev.css';
import './components/application/boardui-agent.css';
import {CommandMenu} from './ui/command-menu';
import {AgentThinking} from './components/application/agent-thinking/agent-thinking';
import {NumberTicker} from './components/spectrum/number-ticker';
import {TextStates} from './components/spectrum/text-states';
import {configureLegacy,request,guardedNavigate,authorize,stageRequirements,renderLegacy,disposeLegacy,clearLegacyDirty} from './legacy/controllers';
import {Homepage} from './pages/homepage';
import {Brand} from './ui/brand';
import {Spinner} from './components/affect/spinner';
import './styles/app.css';

const audienceExamples=[['SaaS founders','Find founders of B2B SaaS startups in India with teams of 10–50 people.'],['Agency owners','Find owners of independent marketing agencies in London serving B2B companies.'],['Sales leaders','Find heads of sales at software startups in the United States with teams of 20–100 people.']];
const money=value=>`$${((value||0)/1e6).toFixed(2)}`;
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
  const [menuOpen,setMenuOpen]=useState(false);
  const setMode=async mode=>{try{await request('/mode',{mode});refresh();}catch(error){setLoadError(error.message);}};
  const pageTitle={'/app':'Research','/app/lists':'Saved lists','/app/drafts':'Drafts','/app/settings':'Settings'}[activeNavigation];
  const settings=data?.settings||{},budget=settings.budget_micro||0,used=(settings.spent_micro||0)+(settings.reserved_micro||0),share=budget?Math.min(100,Math.round(used/budget*100)):0;
  return <div className="ora-app">
    <aside className="ora-sidebar" aria-label="Workspace">
      <Brand navigate={go}/>
      <span className="ora-nav-label">Workspace</span>
      <nav aria-label="Main navigation">{[['Research','/app',Dashboard],['Lists','/app/lists',ListIcon],['Drafts','/app/drafts',MailEdit],['Settings','/app/settings',Settings]].map(([label,url,Icon])=><a key={url} href={url} aria-current={activeNavigation===url?'page':undefined} onClick={event=>{event.preventDefault();go(url);}}><Icon/>{label}</a>)}</nav>
      <div className="ora-sidebar-foot">
        {data?.access.authenticated&&<div className="ora-usage"><div><Coins/><strong>Research budget</strong><span>{share}%</span></div><div className="ora-progress"><span style={{width:`${share}%`}}/></div><small>{money(used)} of {money(budget)} used</small><a href="/app/settings" onClick={event=>{event.preventDefault();go('/app/settings');}}>Adjust budget</a></div>}
        <p><Shield/>You review the research. You decide what gets sent.</p>
      </div>
    </aside>
    <div className="ora-app-body">
      <header className="ora-topbar">
        <button type="button" className="ora-search-trigger" onClick={()=>setMenuOpen(true)}><Search/><span>Search or jump to…</span><kbd>Ctrl K</kbd></button>
        <div className="ora-topbar-actions">{data?.access.local_preview&&<span className="ora-badge">Local preview</span>}{data&&<span className={`ora-badge ${settings.mode==='demo'?'is-warn':'is-positive'}`}>{settings.mode==='demo'?'Demo mode':'Live mode'}</span>}<a className="ora-topbar-link" href="/" onClick={event=>{event.preventDefault();go('/');}}>Website <External/></a></div>
      </header>
      <CommandMenu isOpen={menuOpen} onOpenChange={setMenuOpen} go={go} setMode={setMode} mode={settings.mode}/>
      <main className="ora-app-main">
      {path!=='/app'&&<div className="ora-crumbs"><a href="/app" onClick={event=>{event.preventDefault();go('/app');}}>Workspace</a><span>/</span><span>{pageTitle}</span></div>}
      {loadError?<ErrorState message={loadError} retry={refresh}/>:!data?<div className="ora-loading" role="status"><RadarSpinner size={24}/>Loading your workspace…</div>:<>
        {data.settings.mode==='demo'&&<div className="ora-notice"><strong>Demo mode.</strong> Fictional leads and template drafts. <Button variant="secondary" onClick={()=>setMode('live')}>Switch to live</Button></div>}
        {path==='/app'?<Research data={data} navigate={go} refresh={refresh}/>:!data.access.authenticated&&path!=='/app/review'?<PrivateWork refresh={refresh}/>:<LegacyPage path={path} data={data} epoch={epoch}/>}
      </>}
      </main>
    </div>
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
  const settings=data.settings||{},auth=data.access.authenticated;
  const budget=settings.budget_micro||0,used=(settings.spent_micro||0)+(settings.reserved_micro||0);
  const provider=(settings.ai_providers||[]).find(item=>item.id===settings.ai_provider);
  const pipeline=[
    [UserSearch,'Find','Treg people search',settings.treg_configured],
    [Target,'Qualify','Gemini Decision 1 fit scoring',settings.decisions_configured],
    [Verified,'Enrich','Business email lookup',settings.treg_configured],
    [Magic,'Research context','Company research agent',settings.agent_configured],
    [MailEdit,'Draft',`${provider?.name||'AI provider'}${provider?.model?' · '+provider.model:''}`,provider?.configured],
  ];
  const ready=pipeline.filter(item=>item[3]).length;
  return <>
    <div className="ora-page-head"><div><h1>Research</h1><p>Describe an audience. You review the criteria and the cost before research begins.</p></div><Button variant="secondary" onClick={()=>navigate('/app/lists')} trailingIcon={Arrow}>Saved lists</Button></div>
    <section className="ora-strip-card" aria-label="Workspace summary">
      <Stat Icon={Folder} label="Saved lists" value={auth?settings.saved_lists??data.lists.length:null} hint="Across live and demo"/>
      <Stat Icon={People} label="Leads kept" value={auth?settings.saved_leads??0:null} hint="In saved lists"/>
      <Stat Icon={MailEdit} label="Drafts ready" value={auth?settings.saved_drafts??0:null} hint="Saved and editable"/>
      <Stat Icon={Coins} label="Budget left" value={auth?(budget-used)/1e6:null} prefix="$" decimals hint={auth?`of ${money(budget)} total`:''}/>
    </section>
    <div className="ora-dash-grid">
      <form className="ora-card" onSubmit={submit}>
        <div className="ora-card-head"><Search/><span>New research</span><span className="ora-badge">Free to review</span></div>
        <div className="ora-card-body ora-composer">
          <BeamField alwaysOn={busy}><Textarea label="Audience brief" name="requirements" value={brief} onChange={changeBrief} autoResize rows={4} maxRows={8} maxLength={4000} isRequired isInvalid={!!error} hint={error||'Include roles, location, industry, and company size where useful.'} placeholder="Founders of B2B software startups in India, with teams of 10–50 people." className="ora-composer-input"/></BeamField>
          <RadioCards label="Start from a template" value={selected} onChange={label=>{const match=audienceExamples.find(item=>item[0]===label);if(match){setBrief(match[1]);setSelected(label);setError('');}}} options={audienceExamples.map(([title,value])=>({value:title,title,description:value.replace(/^Find /,'').replace(/[.]$/,'')}))}/>
          {busy&&<div className="ora-thinking-row" role="status"><AgentThinking variant="wave" label="Reading your brief" shimmer showTimer/></div>}
        </div>
        <div className="ora-card-foot">
          <RadioCards compact label="Leads to find" value={String(count)} onChange={value=>setCount(Number(value))} options={['5','10','25','50'].map(value=>({value,title:value}))}/>
          <Button type="submit" disabled={busy} aria-busy={busy} trailingIcon={busy?undefined:Arrow}>{busy&&<RadarSpinner size={16}/>}<TextStates text={busy?'Preparing':'Review requirements'}/></Button>
        </div>
      </form>
      <aside className="ora-card" aria-label="Research pipeline">
        <div className="ora-card-head"><Dashboard/><span>Pipeline</span><span className="ora-badge">{ready}/{pipeline.length} ready</span></div>
        <ul className="ora-pipeline">{pipeline.map(([Icon,name,detail,ok],index)=><li key={name}><span className="ora-icon-box"><Icon/></span><div><strong>{name}</strong><small>{detail}</small></div><span className={`ora-dot ${ok?'is-on':''}`} title={ok?'Configured':'Not configured'}/><span className="sr-only">{ok?'Configured':'Not configured'}</span></li>)}</ul>
        <div className="ora-card-foot"><Shield/><small>Password is requested before paid research.</small><a className="ora-link" href="/app/settings" onClick={event=>{event.preventDefault();navigate('/app/settings');}}>Configure</a></div>
      </aside>
    </div>
    <section className="ora-card ora-recent">
      <div className="ora-card-head"><ListIcon/><span>Recent research</span><a className="ora-link" href="/app/lists" onClick={event=>{event.preventDefault();navigate('/app/lists');}}>View all <Arrow/></a></div>
      {!auth?<div className="ora-empty"><Folder/><div><strong>Saved lists stay private</strong><p>You can prepare a new audience above.</p></div><Button variant="secondary" onClick={async()=>{try{await authorize();refresh();}catch{}}}>Unlock</Button></div>:data.lists.length?<ResearchTable lists={data.lists.slice(0,6)} navigate={navigate}/>:<div className="ora-empty"><Folder/><div><strong>No research yet</strong><p>Your first list starts with a brief above.</p></div></div>}
    </section>
  </>;
}

function Stat({Icon,label,value,hint,prefix='',decimals=false}){return <div className="ora-strip-cell"><div className="ora-strip-head"><Icon/><span>{label}</span></div><div className="ora-strip-body"><strong>{value===null?'—':decimals?`${prefix}${value.toFixed(2)}`:<NumberTicker value={value} locale prefix={prefix}/>}</strong>{hint&&<small>{hint}</small>}</div></div>;}

function ResearchTable({lists,navigate}){return <Table aria-label="Recent research" className="ora-research-table"><TableHeader><TableColumn isRowHeader>Audience</TableColumn><TableColumn>Progress</TableColumn><TableColumn>Updated</TableColumn></TableHeader><TableBody>{lists.map(list=><TableRow key={list.id} id={list.id} textValue={list.name}><TableCell><a href={'/app/lists/'+list.id} onClick={event=>{event.preventDefault();navigate('/app/lists/'+list.id);}} className="ora-research-name"><Folder/><span><strong>{list.name}</strong><span>{list.count} leads / {list.draft_count} drafts</span></span></a></TableCell><TableCell><span className={'ora-status '+(list.mode==='demo'?'ora-status-demo':'')}>{list.mode==='demo'?'Demo':list.state==='review'?'Ready to research':list.state}</span></TableCell><TableCell>{date(list.created_at)}</TableCell></TableRow>)}</TableBody></Table>;}

function LegacyPage({path,data,epoch}){
  const root=useRef(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;setError('');renderLegacy(root.current,path,data.settings,data.lists).catch(error=>{if(active)setError(error.message);});return()=>{active=false;disposeLegacy();};},[path,data,epoch]);
  return <>{error&&<ErrorState message={error} retry={()=>location.reload()}/>}<div ref={root} data-legacy-root className="legacy-page"/></>;
}

createRoot(document.getElementById('app')).render(<App/>);
