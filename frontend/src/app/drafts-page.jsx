import React,{useEffect,useMemo,useState} from 'react';
import {Inbox,FolderOpen,Search,Copy,Save,RefreshCw,ExternalLink,Mail,ChevronLeft,ChevronRight,Building2,FlaskConical,Send,Check} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Avatar,AvatarFallback} from '@/components/ui/avatar';
import {Separator} from '@/components/ui/separator';
import {ScrollArea} from '@/components/ui/scroll-area';
import {ResizableHandle,ResizablePanel,ResizablePanelGroup} from '@/components/ui/resizable';
import {InputGroup,InputGroupAddon,InputGroupInput} from '@/components/ui/input-group';
import {ToggleGroup,ToggleGroupItem} from '@/components/ui/toggle-group';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {Empty,EmptyContent,EmptyDescription,EmptyHeader,EmptyMedia,EmptyTitle} from '@/components/ui/empty';
import {Spinner} from '@/components/ui/spinner';
import {Tooltip,TooltipContent,TooltipTrigger} from '@/components/ui/tooltip';
import {request} from '../legacy/controllers';
import {cn} from '@/lib/utils';

const initials=name=>(name||'?').split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase();
const when=value=>{if(!value)return '';const d=new Date(value*1000),now=new Date();return d.toDateString()===now.toDateString()?d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):d.toLocaleDateString(undefined,{month:'short',day:'numeric'});};
const useDesktop=()=>{const [desktop,setDesktop]=useState(()=>matchMedia('(min-width: 1024px)').matches);useEffect(()=>{const media=matchMedia('(min-width: 1024px)');const change=()=>setDesktop(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);return desktop;};

// Drafts inbox after shadcndashboard Mail Application 01: folders · message list · reader.
export function DraftsPage({lists,listId,navigate,notify}){
  const [drafts,setDrafts]=useState(null),[error,setError]=useState(''),[folder,setFolder]=useState(listId||'all'),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[selectedId,setSelectedId]=useState(null);
  const desktop=useDesktop();
  const load=async()=>{try{const data=await request('/drafts');setDrafts(data.drafts||[]);}catch(problem){setError(problem.message);}};
  useEffect(()=>{load();},[]);
  useEffect(()=>{setFolder(listId||'all');},[listId]);
  const folders=useMemo(()=>{const map=new Map();(drafts||[]).forEach(draft=>{const list=lists.find(item=>item.id===draft.list_id);const entry=map.get(draft.list_id)||{id:draft.list_id,name:list?.name||'Untitled list',mode:draft.mode,count:0};entry.count++;map.set(draft.list_id,entry);});return [...map.values()];},[drafts,lists]);
  const visible=useMemo(()=>(drafts||[]).filter(draft=>(folder==='all'||draft.list_id===folder)&&(filter==='all'||(filter==='edited'?draft.version>1:draft.version<=1))&&(!query||[draft.name,draft.company,draft.subject,draft.email].join(' ').toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>(b.updated_at||0)-(a.updated_at||0)),[drafts,folder,filter,query]);
  const selected=visible.find(draft=>draft.id===selectedId)||(desktop?visible[0]:null)||null;
  const update=(id,patch)=>setDrafts(previous=>previous.map(draft=>draft.id===id?{...draft,...patch}:draft));
  const step=delta=>{const index=visible.findIndex(draft=>draft.id===selected?.id);const next=visible[index+delta];if(next)setSelectedId(next.id);};

  if(error)return <Empty className="rounded-xl border"><EmptyHeader><EmptyMedia variant="icon"><Mail/></EmptyMedia><EmptyTitle>Couldn’t load drafts</EmptyTitle><EmptyDescription>{error}</EmptyDescription></EmptyHeader><EmptyContent><Button variant="outline" onClick={()=>{setError('');load();}}>Try again</Button></EmptyContent></Empty>;
  if(!drafts)return <div className="flex h-96 items-center justify-center gap-2 rounded-xl border text-sm text-muted-foreground"><Spinner/>Loading drafts…</div>;
  if(!drafts.length)return <Empty className="rounded-xl border py-16"><EmptyHeader><EmptyMedia variant="icon"><Mail/></EmptyMedia><EmptyTitle>No drafts yet</EmptyTitle><EmptyDescription>Open a researched list, select the leads you want, and generate drafts with your offer.</EmptyDescription></EmptyHeader><EmptyContent><Button onClick={()=>navigate('/app/lists')}>Go to lists</Button></EmptyContent></Empty>;

  const folderPanel=<div className="flex h-full flex-col">
    <div className="flex h-14 items-center border-b px-4"><span className="text-sm font-semibold">Lists</span></div>
    <ScrollArea className="min-h-0 flex-1"><nav className="flex flex-col gap-0.5 p-2" aria-label="Draft folders">
      <FolderButton active={folder==='all'} onClick={()=>{setFolder('all');setSelectedId(null);}} icon={Inbox} label="All drafts" count={drafts.length}/>
      <Separator className="my-2"/>
      <span className="px-2 pb-1 text-xs font-medium text-muted-foreground">By list</span>
      {folders.map(item=><FolderButton key={item.id} active={folder===item.id} onClick={()=>{setFolder(item.id);setSelectedId(null);}} icon={item.mode==='demo'?FlaskConical:FolderOpen} label={item.name} count={item.count}/>)}
    </nav></ScrollArea>
  </div>;
  const listPanel=<div className="flex h-full flex-col">
    <div className="flex h-14 items-center gap-2 border-b px-4"><span className="truncate text-sm font-semibold">{folder==='all'?'All drafts':folders.find(item=>item.id===folder)?.name||lists.find(item=>item.id===folder)?.name||'This list'}</span><Badge variant="secondary" className="ml-auto">{visible.length}</Badge></div>
    <div className="flex flex-col gap-2 border-b p-3">
      <InputGroup><InputGroupAddon><Search/></InputGroupAddon><InputGroupInput placeholder="Search drafts…" value={query} onChange={event=>setQuery(event.target.value)} aria-label="Search drafts"/></InputGroup>
      <ToggleGroup value={[filter]} onValueChange={value=>value[0]&&setFilter(value[0])} variant="outline" size="sm" spacing={0} className="w-full">{[['all','All'],['new','Unedited'],['edited','Edited']].map(([value,label])=><ToggleGroupItem key={value} value={value} className="flex-1">{label}</ToggleGroupItem>)}</ToggleGroup>
    </div>
    <ScrollArea className="min-h-0 flex-1"><div className="flex flex-col">{visible.length?visible.map(draft=>{const active=selected?.id===draft.id;return <button key={draft.id} type="button" onClick={()=>setSelectedId(draft.id)} className={cn('relative flex flex-col gap-1.5 border-b px-4 py-3 text-left transition-colors hover:bg-muted/50',active&&'bg-muted/60')}>
      {active&&<span className="absolute inset-y-0 left-0 w-0.5 bg-primary"/>}
      <span className="flex items-start gap-2.5"><Avatar className="mt-0.5 size-8"><AvatarFallback className="text-xs">{initials(draft.name)}</AvatarFallback></Avatar>
        <span className="flex min-w-0 flex-1 flex-col"><span className="flex items-center gap-2"><span className="truncate text-sm font-medium">To: {draft.name}</span><span className="ml-auto shrink-0 text-xs text-muted-foreground">{when(draft.updated_at)}</span></span><span className="truncate text-sm text-muted-foreground">{draft.subject||'(No subject)'}</span></span></span>
      <span className="line-clamp-2 text-xs text-muted-foreground">{(draft.body||'').replace(/\s+/g,' ')}</span>
      <span className="flex flex-wrap gap-1.5">{draft.company&&<Badge variant="outline">{draft.company}</Badge>}{draft.mode==='demo'&&<Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">Demo</Badge>}{draft.version>1&&<Badge variant="outline">Edited</Badge>}</span>
    </button>;}):<p className="p-6 text-center text-sm text-muted-foreground">{query||filter!=='all'?'No drafts match.':folder!=='all'?'No drafts for this list yet. Generate them above.':'No drafts match.'}</p>}</div></ScrollArea>
  </div>;
  const reader=selected?<DraftReader key={selected.id+':'+selected.version} draft={selected} position={visible.findIndex(draft=>draft.id===selected.id)+1} total={visible.length} onPrev={()=>step(-1)} onNext={()=>step(1)} onBack={desktop?null:()=>setSelectedId(null)} onSaved={patch=>update(selected.id,patch)} onRegenerated={load} notify={notify}/>:<Empty className="h-full"><EmptyHeader><EmptyMedia variant="icon"><Mail/></EmptyMedia><EmptyTitle>Select a draft</EmptyTitle><EmptyDescription>Choose a draft to review, edit and open in your email app.</EmptyDescription></EmptyHeader></Empty>;

  return <div className="h-[calc(100vh-11rem)] min-h-[440px] overflow-hidden rounded-xl border bg-background shadow-xs">
    {desktop?<ResizablePanelGroup orientation="horizontal">
      <ResizablePanel defaultSize="20%" minSize="14%" maxSize="28%">{folderPanel}</ResizablePanel><ResizableHandle withHandle/>
      <ResizablePanel defaultSize="34%" minSize="24%">{listPanel}</ResizablePanel><ResizableHandle withHandle/>
      <ResizablePanel defaultSize="46%" minSize="30%">{reader}</ResizablePanel>
    </ResizablePanelGroup>:selected?reader:listPanel}
  </div>;
}

function FolderButton({active,onClick,icon:Icon,label,count}){return <Button variant="ghost" onClick={onClick} aria-current={active?'page':undefined} className={cn('h-9 justify-start gap-2 px-2 font-normal',active&&'bg-muted font-medium')}><Icon className="size-4"/><span className="flex-1 truncate text-left">{label}</span><span className="text-xs tabular-nums text-muted-foreground">{count}</span></Button>;}

function DraftReader({draft,position,total,onPrev,onNext,onBack,onSaved,onRegenerated,notify}){
  const [subject,setSubject]=useState(draft.subject||''),[body,setBody]=useState(draft.body||''),[busy,setBusy]=useState(''),[links,setLinks]=useState(null);
  const dirty=subject!==(draft.subject||'')||body!==(draft.body||'');
  useEffect(()=>{let live=true;request(`/drafts/${draft.id}/compose`).then(data=>{if(live)setLinks(data);}).catch(()=>{});return()=>{live=false;};},[draft.id,draft.version]);
  const save=async()=>{setBusy('save');try{const result=await request(`/drafts/${draft.id}`,{subject,body,version:draft.version},'PUT');onSaved({subject,body,version:result.version,updated_at:Math.floor(Date.now()/1000)});notify?.('Draft saved');}catch(problem){notify?.(problem.message,'error');}finally{setBusy('');}};
  const copy=async()=>{try{await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);notify?.('Subject and body copied');}catch{notify?.('Clipboard is blocked. Select the text to copy it.','error');}};
  const regenerate=async()=>{setBusy('regen');try{const {operation_id}=await request(`/drafts/${draft.id}/regenerate`,{request_id:crypto.randomUUID(),brief:draft.brief});for(let i=0;i<60;i++){const op=await request(`/operations/${operation_id}`);if(!['queued','running'].includes(op.state))break;await new Promise(resolve=>setTimeout(resolve,1000));}await onRegenerated();notify?.('Draft regenerated');}catch(problem){notify?.(problem.message,'error');}finally{setBusy('');}};
  const composeTargets=[['gmail','Gmail'],['outlook','Outlook'],['mailto','Default email app']];
  return <div className="flex h-full flex-col">
    <div className="flex h-14 items-center gap-1 border-b px-3">
      {onBack&&<Button variant="ghost" size="icon-sm" onClick={onBack} aria-label="Back to drafts"><ChevronLeft/></Button>}
      <IconTip label="Copy subject and body"><Button variant="ghost" size="icon-sm" onClick={copy} aria-label="Copy subject and body"><Copy/></Button></IconTip>
      <IconTip label="Regenerate with the original brief"><Button variant="ghost" size="icon-sm" onClick={regenerate} disabled={!!busy||!draft.brief} aria-label="Regenerate draft">{busy==='regen'?<Spinner/>:<RefreshCw/>}</Button></IconTip>
      <span className="ml-auto text-xs tabular-nums text-muted-foreground">{position} of {total}</span>
      <Button variant="ghost" size="icon-sm" onClick={onPrev} disabled={position<=1} aria-label="Previous draft"><ChevronLeft/></Button>
      <Button variant="ghost" size="icon-sm" onClick={onNext} disabled={position>=total} aria-label="Next draft"><ChevronRight/></Button>
    </div>
    <ScrollArea className="min-h-0 flex-1"><div className="flex flex-col gap-5 p-5">
      <div className="flex items-start gap-3"><Avatar className="size-10"><AvatarFallback>{initials(draft.name)}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1"><p className="font-medium">{draft.name}</p><p className="truncate text-sm text-muted-foreground">{draft.email||'No email address yet'}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Building2 className="size-3.5"/>{draft.company||'Unknown company'}</p></div>
        <Badge variant="outline">{draft.ai_provider==='demo'?'Template':`${draft.ai_provider||'AI'}${draft.ai_model?` · ${draft.ai_model}`:''}`}</Badge>
      </div>
      <Separator/>
      <div className="grid gap-1.5"><label htmlFor="draft-subject" className="text-xs font-medium text-muted-foreground">Subject</label><Input id="draft-subject" value={subject} maxLength={300} onChange={event=>setSubject(event.target.value)} className="text-base font-medium"/></div>
      <div className="grid gap-1.5"><label htmlFor="draft-body" className="text-xs font-medium text-muted-foreground">Message</label><Textarea id="draft-body" value={body} onChange={event=>setBody(event.target.value)} className="min-h-72 resize-y text-sm leading-7"/></div>
    </div></ScrollArea>
    <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 p-3">
      <Button onClick={save} disabled={!dirty||!!busy}>{busy==='save'?<Spinner/>:dirty?<Save/>:<Check/>}{dirty?'Save draft':'Saved'}</Button>
      <DropdownMenu><DropdownMenuTrigger render={<Button variant="outline" disabled={dirty||!links||!draft.email}><Send/>Open in…</Button>}/><DropdownMenuContent align="start">{composeTargets.map(([key,label])=>links?.[key]?<DropdownMenuItem key={key} render={<a href={links[key]} target={key==='mailto'?undefined:'_blank'} rel="noopener noreferrer"/>}><ExternalLink/>{label}</DropdownMenuItem>:null)}</DropdownMenuContent></DropdownMenu>
      <p className="ml-auto text-xs text-muted-foreground">{dirty?'Save to enable compose links.':draft.email?'You send it from your own inbox.':'Add an email to the lead to compose.'}</p>
    </div>
  </div>;
}
function IconTip({label,children}){return <Tooltip><TooltipTrigger render={children}/><TooltipContent>{label}</TooltipContent></Tooltip>;}
