import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Lock,TriangleAlert,ListChecks,Download} from 'lucide-react';
import {configureLegacy,request,guardedNavigate,authorize,renderLegacy,disposeLegacy,clearLegacyDirty,notify,configureViews} from './legacy/controllers';
import {ReviewView,ProgressView,RunPanel} from './app/run-views';
import {ListView} from './app/list-view';
import {SpamCheckPage} from './app/spam-check-page';
import {NewPill} from './ui/new-pill';
import {DraftComposer} from './app/draft-composer';
import {Homepage} from './pages/homepage';
import {AppShell,PageHeader} from './app/app-shell';
import {ResearchPage} from './app/research-page';
import {ListsTable} from './app/lists-table';
import {DraftsPage} from './app/drafts-page';
import {SettingsPage} from './app/settings-page';
import {CommandMenu} from './ui/command-menu';
import {Button} from '@/components/ui/button';
import {Card,CardContent} from '@/components/ui/card';
import {Spinner} from '@/components/ui/spinner';
import {Empty,EmptyContent,EmptyDescription,EmptyHeader,EmptyMedia,EmptyTitle} from '@/components/ui/empty';
import './components/loading/loading-dev.css';
import './components/application/boardui-agent.css';
import './styles/app.css';

const toast=(message,kind)=>notify(message,kind==='error');

function App(){
  const [path,setPath]=useState(location.pathname),[epoch,setEpoch]=useState(0),[data,setData]=useState(null),[loadError,setLoadError]=useState(''),[menuOpen,setMenuOpen]=useState(false);
  const navigate=useCallback((target,state={})=>{history.pushState(state,'',target);setPath(target.split('?')[0]);window.scrollTo({top:0,behavior:'instant'});},[]);
  const refresh=useCallback(()=>setEpoch(value=>value+1),[]);
  useLayoutEffect(()=>configureLegacy(navigate,refresh),[navigate,refresh]);
  useEffect(()=>{const pop=()=>{clearLegacyDirty();setPath(location.pathname);refresh();};addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop);},[refresh]);
  useEffect(()=>{
    document.title=path==='/'?'OpenReachOut | Research people. Write with purpose.':'OpenReachOut | Workspace';
    if(!path.startsWith('/app'))return;
    let active=true;setLoadError('');
    (async()=>{try{const access=await request('/access/status');const [settings,lists]=access.authenticated?await Promise.all([request('/settings'),request('/lists')]):[access.preview,{lists:[]}];if(active)setData({access,settings,lists:lists.lists});}catch(error){if(active)setLoadError(error.message);}})();
    return()=>{active=false;};
  },[path,epoch]);
  const go=(target,state)=>guardedNavigate(target,state);
  if(path==='/')return <Homepage navigate={go}/>;
  if(!path.startsWith('/app'))return <div className="flex min-h-screen items-center justify-center"><Empty><EmptyHeader><EmptyTitle>Page not found</EmptyTitle></EmptyHeader><EmptyContent><Button onClick={()=>go('/app')}>Go to research</Button></EmptyContent></Empty></div>;

  const listMatch=path.match(/^\/app\/lists\/([^/]+)(\/drafts)?$/);
  const list=listMatch&&data?.lists.find(item=>item.id===listMatch[1]);
  const active=path==='/app/spam-check'?'/app/spam-check':path.endsWith('/drafts')?'/app/drafts':path.startsWith('/app/lists')?'/app/lists':path==='/app/settings'?'/app/settings':'/app';
  const crumbs=[['Workspace','/app']];
  if(active==='/app')crumbs.push([path==='/app/review'?'Review requirements':'Research',path==='/app/review'?'/app':null]),path==='/app/review'&&crumbs.splice(1,1,['Research','/app'],['Review requirements']);
  if(active==='/app/lists')crumbs.push(['Lists',listMatch?'/app/lists':null]),listMatch&&crumbs.push([list?.name||'List']);
  if(active==='/app/drafts')crumbs.push(['Drafts',listMatch?'/app/drafts':null]),listMatch&&crumbs.push([list?.name||'List']);
  if(active==='/app/settings')crumbs.push(['Settings']);
  if(active==='/app/spam-check')crumbs.push(['Spam checker']);
  const setMode=async mode=>{try{await request('/mode',{mode});refresh();}catch(error){toast(error.message,'error');}};

  let page;
  if(loadError)page=<Empty className="rounded-xl border"><EmptyHeader><EmptyMedia variant="icon"><TriangleAlert/></EmptyMedia><EmptyTitle>Couldn’t load this screen</EmptyTitle><EmptyDescription>{loadError}</EmptyDescription></EmptyHeader><EmptyContent><Button onClick={refresh}>Try again</Button></EmptyContent></Empty>;
  else if(!data)page=<div className="flex h-80 items-center justify-center gap-2 text-sm text-muted-foreground"><Spinner/>Loading your workspace…</div>;
  else if(path==='/app')page=<ResearchPage data={data} navigate={go} refresh={refresh}/>;
  else if(!data.access.authenticated&&path!=='/app/review')page=<PrivateWork refresh={refresh}/>;
  else if(path==='/app/lists')page=<><PageHeader title="Lists" description="Every audience you’ve researched, with leads and drafts." actions={<Button onClick={()=>go('/app')}><ListChecks/>New research</Button>}/><Card className="gap-0 py-0"><CardContent className="px-0">{data.lists.length?<ListsTable lists={data.lists} navigate={go}/>:<Empty className="py-16"><EmptyHeader><EmptyMedia variant="icon"><ListChecks/></EmptyMedia><EmptyTitle>No lists yet</EmptyTitle><EmptyDescription>Research an audience to create your first list.</EmptyDescription></EmptyHeader><EmptyContent><Button onClick={()=>go('/app')}>Start researching</Button></EmptyContent></Empty>}</CardContent></Card></>;
  else if(active==='/app/drafts')page=<><PageHeader title={list?list.name:'Drafts'} description={list?'Drafts for this list. Review, edit and open each one in your own email app.':'Review, edit and open each introduction in your own email app. Nothing is sent for you.'} actions={list&&<Button variant="outline" render={<a href={`/api/lists/${list.id}/export?all=true`}/>}><Download/>Export CSV</Button>}/><div className="flex flex-col gap-4">{listMatch&&<DraftComposer key={listMatch[1]+epoch} listId={listMatch[1]} defaultBrief={data.settings.brief} providerName={(data.settings.ai_providers||[]).find(p=>p.id===data.settings.ai_provider)?.name} navigate={go} onGenerated={refresh}/>}<DraftsPage key={'d'+epoch} lists={data.lists} listId={listMatch?.[1]} navigate={go} notify={toast}/></div></>;
  else if(path==='/app/spam-check')page=<><PageHeader title={<span className="flex flex-wrap items-center gap-3">Spam checker<NewPill/></span>} description="Paste an email. Gemini scores its spam risk, and three agents fix what would land it in spam."/><SpamCheckPage/></>;
  else if(path==='/app/settings')page=<><PageHeader title="Settings" description="Connections, budget, drafting defaults and workspace mode."/><SettingsPage key={epoch} settings={data.settings} refresh={refresh} notify={toast}/></>;
  else page=<LegacyPage path={path} data={data} epoch={epoch}/>;

  return <>
    <AppShell active={active} crumbs={crumbs} data={data} go={go} onSearch={()=>setMenuOpen(true)}>
      {data?.settings?.mode==='demo'&&<div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800"><strong className="font-medium">Demo mode.</strong>Fictional leads and template drafts. No provider calls are made.<Button size="sm" variant="outline" className="ml-auto" onClick={()=>setMode('live')}>Switch to live</Button></div>}
      {page}
    </AppShell>
    <CommandMenu isOpen={menuOpen} onOpenChange={setMenuOpen} go={go} setMode={setMode} mode={data?.settings?.mode}/>
  </>;
}

function PrivateWork({refresh}){
  const [error,setError]=useState('');
  return <Empty className="rounded-xl border py-16"><EmptyHeader><EmptyMedia variant="icon"><Lock/></EmptyMedia><EmptyTitle>Your saved work is private</EmptyTitle><EmptyDescription>Enter the owner password to open lists, drafts and settings.</EmptyDescription></EmptyHeader><EmptyContent><Button onClick={async()=>{try{setError('');await authorize();refresh();}catch(problem){setError(problem.message);}}}>Unlock saved work</Button>{error&&<p className="text-sm text-destructive" role="status">{error}</p>}</EmptyContent></Empty>;
}

function LegacyPage({path,data,epoch}){
  const root=useRef(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;setError('');renderLegacy(root.current,path,data.settings,data.lists).catch(problem=>{if(active)setError(problem.message);});return()=>{active=false;disposeLegacy();};},[path,data,epoch]);
  return <>{error&&<Empty className="rounded-xl border"><EmptyHeader><EmptyTitle>Couldn’t load this screen</EmptyTitle><EmptyDescription>{error}</EmptyDescription></EmptyHeader><EmptyContent><Button onClick={()=>location.reload()}>Try again</Button></EmptyContent></Empty>}<div ref={root} data-legacy-root className="legacy-page"/></>;
}

const VIEWS={review:ReviewView,progress:ProgressView,run:RunPanel,list:ListView};
configureViews((el,name,props)=>{const root=createRoot(el);const View=VIEWS[name];root.render(<View request={request} {...props}/>);return root;});

createRoot(document.getElementById('app')).render(<App/>);
