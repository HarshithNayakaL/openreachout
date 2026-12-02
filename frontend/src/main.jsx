import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Button,ButtonLink,Textarea,NumberField,Table,TableHeader,TableColumn,TableBody,TableRow,TableCell} from './ui/primitives';
import {Search,Arrow,External,Mail,Filter,Shield,Folder,Settings,People,Dashboard,ListIcon,MailEdit,Coins} from './ui/icons';
import {BeamField} from './ui/beam-field';
import {RadioCards} from './ui/radio-cards';
import {AgentAvatar} from './ui/agent-avatar';
import {Radar as RadarSpinner} from 'loading-dev';
import './components/loading/loading-dev.css';
import './components/application/boardui-agent.css';
import {CommandMenu} from './ui/command-menu';
import {AgentCrew} from './ui/agent-crew';
import {AgentThinking} from './components/application/agent-thinking/agent-thinking';
import {NumberTicker} from './components/spectrum/number-ticker';
import {TextStates} from './components/spectrum/text-states';
import {RecentActivity} from './components/spectrum/recent-activity';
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
  const [menuOpen,setMenuOpen]=useState(false);
  const setMode=async mode=>{try{await request('/mode',{mode});refresh();}catch(error){setLoadError(error.message);}};
  const pageTitle={'/app':'Research','/app/lists':'Saved lists','/app/drafts':'Drafts','/app/settings':'Settings'}[activeNavigation];
  return <div className="ora-app">
    <aside className="ora-sidebar" aria-label="Workspace">
      <Brand navigate={go}/>
      <nav aria-label="Main navigation">{[['Research','/app',Dashboard],['Lists','/app/lists',ListIcon],['Drafts','/app/drafts',MailEdit],['Settings','/app/settings',Settings]].map(([label,url,Icon])=><a key={url} href={url} aria-current={activeNavigation===url?'page':undefined} onClick={event=>{event.preventDefault();go(url);}}><Icon/>{label}</a>)}</nav>
      <div className="ora-sidebar-foot">{data?.access.local_preview&&<span className="ora-chip">Local preview</span>}{data?.settings?.mode==='demo'&&<span className="ora-chip is-warm">Demo mode</span>}<p><Shield/>You review the research. You decide what gets sent.</p></div>
    </aside>
    <div className="ora-app-body">
      <header className="ora-topbar"><div><span className="ora-crumb">Workspace</span><span className="ora-crumb-sep">/</span><strong>{pageTitle}</strong></div><div className="ora-topbar-actions"><button type="button" className="ora-search-trigger" onClick={()=>setMenuOpen(true)}><Search/><span>Search or jump to…</span><kbd>Ctrl K</kbd></button><a className="ora-topbar-link" href="/" onClick={event=>{event.preventDefault();go('/');}}>Website <External/></a></div></header>
      <CommandMenu isOpen={menuOpen} onOpenChange={setMenuOpen} go={go} setMode={setMode} mode={data?.settings?.mode}/>
      <main className={`ora-app-main ${path==='/app'?'ora-research-main':''}`}>
      {loadError?<ErrorState message={loadError} retry={refresh}/>:!data?<div className="ora-loading" role="status"><RadarSpinner size={28} className="ora-accent-text"/>Loading your workspace…</div>:<>
        {data.settings.mode==='demo'&&<div className="ora-notice"><strong>Demo mode.</strong> Fictional leads and template drafts. <Button variant="secondary" onClick={async()=>{await request('/mode',{mode:'live'});refresh();}}>Switch to live</Button></div>}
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
  const settings=data.settings||{};const money2=value=>`$${((value||0)/1e6).toFixed(2)}`;
  const budget=settings.budget_micro||0,used=(settings.spent_micro||0)+(settings.reserved_micro||0),usedShare=budget?Math.min(100,Math.round(used/budget*100)):0;
  const provider=(settings.ai_providers||[]).find(item=>item.id===settings.ai_provider);
  const setup=[['Lead search (Treg)',settings.treg_configured],[`Drafting (${provider?.name||'AI provider'})`,provider?.configured],['Fit scoring (Gemini Decision 1)',settings.decisions_configured],['Company research agent',settings.agent_configured]];
  const ready=setup.filter(item=>item[1]).length;
  const agentState=busy?'working':settings.treg_configured?'default':'sleeping';
  const auth=data.access.authenticated;
  return <>
    <div className="ora-page-head"><h1>Who do you want to reach?</h1><p>Describe an audience. You review the criteria and the cost before research begins.</p></div>
    <section className="ora-stats" aria-label="Workspace summary">
      <Stat Icon={Folder} label="Saved lists" value={auth?settings.saved_lists??data.lists.length:'—'}/>
      <Stat Icon={People} label="Leads kept" value={auth?settings.saved_leads??0:'—'}/>
      <Stat Icon={MailEdit} label="Drafts ready" value={auth?settings.saved_drafts??0:'—'}/>
      <div className="ora-stat"><div className="ora-stat-top"><Coins/><span>Research budget</span></div><strong>{auth?money2(budget-used):'—'}<small>{auth?` left of ${money2(budget)}`:''}</small></strong><div className="ora-meter" role="meter" aria-label="Research budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usedShare}><span className="ora-meter-fill" style={{width:`${usedShare}%`}}/></div></div>
    </section>
    <div className="ora-dash-grid">
      <form className="ora-composer" onSubmit={submit}>
        <BeamField alwaysOn={busy}><Textarea label="Audience brief" name="requirements" value={brief} onChange={changeBrief} autoResize rows={4} maxRows={8} maxLength={4000} isRequired isInvalid={!!error} hint={error||'Include roles, location, industry, and company size where useful.'} placeholder="Founders of B2B software startups in India, with teams of 10–50 people." className="ora-composer-input"/></BeamField>
        <RadioCards label="Start from a template" value={selected} onChange={label=>{const match=audienceExamples.find(item=>item[0]===label);if(match){setBrief(match[1]);setSelected(label);setError('');}}} options={audienceExamples.map(([title,value])=>({value:title,title,description:value.replace(/^Find /,'').replace(/[.]$/,'')}))}/>
        <div className="ora-composer-actions">
          <RadioCards compact label="Leads to find" value={String(count)} onChange={value=>setCount(Number(value))} options={['5','10','25','50'].map(value=>({value,title:value}))}/>
          <Button type="submit" disabled={busy} aria-busy={busy} trailingIcon={busy?undefined:Arrow}>{busy&&<RadarSpinner size={18}/>}<TextStates text={busy?'Preparing your brief':'Review requirements'}/></Button>
        </div>
        {busy&&<div className="ora-thinking-row" role="status"><AgentThinking variant="wave" label="Finder is reading your brief" shimmer showTimer/></div>}
        <div className="ora-composer-boundary"><Shield/><span>Reviewing is free. Your password is requested before paid research.</span></div>
      </form>
      <aside className="ora-agent-card" aria-label="Your research crew">
        <div className="ora-agent-card-head"><div><strong>Your research crew</strong><small>{ready} of {setup.length} agents set up</small></div><a className="ora-text-link" href="/app/settings" onClick={event=>{event.preventDefault();navigate('/app/settings');}}>Set up <Arrow/></a></div>
        <AgentCrew compact active={busy?'finder':undefined} status={{finder:!!settings.treg_configured,qualifier:!!settings.decisions_configured,enricher:!!settings.treg_configured,writer:!!provider?.configured}}/>
      </aside>
    </div>
    {auth&&data.lists.length>0&&<section className="ora-activity-section"><RecentActivity title="Recent activity" titleIcon={<ListIcon/>} items={data.lists.slice(0,4).map(list=>({icon:<Folder/>,title:list.name,duration:`${list.count} leads`,description:`${list.draft_count} drafts · ${list.mode==='demo'?'labelled demo':'live research'}`,timeAgo:date(list.updated_at||list.created_at)}))}/></section>}
    <section className="ora-recent-section"><div className="ora-section-line"><h2>Recent research</h2><a href="/app/lists" onClick={event=>{event.preventDefault();navigate('/app/lists');}}>All saved lists <Arrow/></a></div>
      {!auth?<div className="ora-recent-empty"><Folder/><p>Saved lists stay private. You can prepare a new audience above.</p><Button variant="secondary" onClick={async()=>{try{await authorize();refresh();}catch{}}}>Open saved research</Button></div>:data.lists.length?<ResearchTable lists={data.lists.slice(0,5)} navigate={navigate}/>:<div className="ora-recent-empty"><Folder/><div><h3>Your first list starts with a brief.</h3><p>Describe the people you want to reach, then review your audience.</p></div></div>}
    </section>
  </>;
}

function Stat({Icon,label,value}){return <div className="ora-stat"><div className="ora-stat-top"><Icon/><span>{label}</span></div><strong>{typeof value==='number'?<NumberTicker value={value} locale/>:value}</strong></div>;}

function ResearchTable({lists,navigate}){return <Table aria-label="Recent research" className="ora-research-table"><TableHeader><TableColumn isRowHeader>Audience</TableColumn><TableColumn>Progress</TableColumn><TableColumn>Updated</TableColumn></TableHeader><TableBody>{lists.map(list=><TableRow key={list.id} id={list.id} textValue={list.name}><TableCell><a href={'/app/lists/'+list.id} onClick={event=>{event.preventDefault();navigate('/app/lists/'+list.id);}} className="ora-research-name"><Folder/><span><strong>{list.name}</strong><span>{list.count} leads / {list.draft_count} drafts</span></span></a></TableCell><TableCell><span className={'ora-status '+(list.mode==='demo'?'ora-status-demo':'')}>{list.mode==='demo'?'Demo':list.state==='review'?'Ready to research':list.state}</span></TableCell><TableCell>{date(list.created_at)}</TableCell></TableRow>)}</TableBody></Table>;}

function LegacyPage({path,data,epoch}){
  const root=useRef(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;setError('');renderLegacy(root.current,path,data.settings,data.lists).catch(error=>{if(active)setError(error.message);});return()=>{active=false;disposeLegacy();};},[path,data,epoch]);
  return <>{error&&<ErrorState message={error} retry={()=>location.reload()}/>}<div ref={root} data-legacy-root className="legacy-page"/></>;
}

createRoot(document.getElementById('app')).render(<App/>);
