import React from 'react';
import {MailCheck,LayoutDashboard,ListChecks,Mail,Settings2,Coins,Search,ExternalLink,ShieldCheck,BookOpen} from 'lucide-react';
import {Sidebar,SidebarContent,SidebarFooter,SidebarGroup,SidebarGroupContent,SidebarGroupLabel,SidebarHeader,SidebarInset,SidebarMenu,SidebarMenuBadge,SidebarMenuButton,SidebarMenuItem,SidebarProvider,SidebarTrigger} from '@/components/ui/sidebar';
import {Breadcrumb,BreadcrumbItem,BreadcrumbLink,BreadcrumbList,BreadcrumbPage,BreadcrumbSeparator} from '@/components/ui/breadcrumb';
import {Separator} from '@/components/ui/separator';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Progress} from '@/components/ui/progress';
import {Kbd} from '@/components/ui/kbd';
import {TooltipProvider} from '@/components/ui/tooltip';
import {ProductMark} from '../ui/brand';

const money=value=>`$${((value||0)/1e6).toFixed(2)}`;
const nav=[
  {section:'Workspace',items:[['Research','/app',LayoutDashboard],['Lists','/app/lists',ListChecks],['Drafts','/app/drafts',Mail],['Spam checker','/app/spam-check',MailCheck]]},
  {section:'Configure',items:[['Settings','/app/settings',Settings2]]},
];

// Shell after shadcndashboard Sidebar 01 + Dashboard Header 01.
import {NewPill} from '../ui/new-pill';
import {RunningNow} from '../ui/agent-work';
import {listItems} from './list-status';

export function AppShell({active,crumbs,data,go,onSearch,children}){
  const settings=data?.settings||{},auth=data?.access?.authenticated;
  const budget=settings.budget_micro||0,used=(settings.spent_micro||0)+(settings.reserved_micro||0),share=budget?Math.min(100,Math.round(used/budget*100)):0;
  const counts={'/app/lists':auth?settings.saved_lists:undefined,'/app/drafts':auth?settings.saved_drafts:undefined};
  const link=url=>event=>{event.preventDefault();go(url);};
  return <TooltipProvider><SidebarProvider>
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu><SidebarMenuItem><SidebarMenuButton size="lg" render={<a href="/" onClick={link('/')}/>}>
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground [&_svg]:size-4"><ProductMark/></span>
          <span className="grid flex-1 text-left leading-tight"><span className="truncate font-semibold">openreachout</span><span className="truncate text-xs text-muted-foreground">Local workspace</span></span>
        </SidebarMenuButton></SidebarMenuItem></SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {nav.map(group=><SidebarGroup key={group.section}><SidebarGroupLabel>{group.section}</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>
          {group.items.map(([label,url,Icon])=><SidebarMenuItem key={url}>
            <SidebarMenuButton isActive={active===url} tooltip={label} render={<a href={url} onClick={link(url)}/>}><Icon/><span>{label}</span></SidebarMenuButton>
            {counts[url]!==undefined&&<SidebarMenuBadge>{counts[url]}</SidebarMenuBadge>}
            {url==='/app/spam-check'&&<SidebarMenuBadge className="group-data-[collapsible=icon]:hidden"><NewPill className="px-2 text-[10px]"/></SidebarMenuBadge>}
          </SidebarMenuItem>)}
        </SidebarMenu></SidebarGroupContent></SidebarGroup>)}
        <SidebarGroup className="mt-auto"><SidebarGroupContent><SidebarMenu>
          <SidebarMenuItem><SidebarMenuButton tooltip="Documentation" render={<a href="https://github.com/HarshithNayakaL/openreachout#readme" target="_blank" rel="noopener noreferrer"/>}><BookOpen/><span>Documentation</span></SidebarMenuButton></SidebarMenuItem>
        </SidebarMenu></SidebarGroupContent></SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        {auth?<div className="flex flex-col gap-3 rounded-lg border bg-background p-3">
          <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 font-medium"><Coins className="size-4"/>Research budget</span><span className="font-medium tabular-nums">{share}%</span></div>
          <Progress value={share} className="h-1.5"/>
          <p className="text-center text-xs text-muted-foreground">{money(used)} of {money(budget)} used</p>
          <Button variant="outline" size="sm" className="w-full" onClick={()=>go('/app/settings')}>Adjust budget</Button>
        </div>:<div className="flex gap-2 rounded-lg border bg-background p-3 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0"/>Saved work unlocks with the owner password.</div>}
      </SidebarFooter>
    </Sidebar>
    <SidebarInset className="@container/main min-w-0 overflow-x-clip">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
        <SidebarTrigger className="-ml-1"/>
        <Separator orientation="vertical" className="mr-2 h-4! self-center!"/>
        <span className="min-w-0 truncate text-sm font-medium @lg/main:hidden">{crumbs[crumbs.length-1][0]}</span>
        <Breadcrumb className="hidden min-w-0 @lg/main:block"><BreadcrumbList className="flex-nowrap">
          {crumbs.map(([label,url],index)=><React.Fragment key={label}>
            {index>0&&<BreadcrumbSeparator/>}
            <BreadcrumbItem className="min-w-0 last:truncate">{url?<BreadcrumbLink render={<a href={url} onClick={link(url)}/>}>{label}</BreadcrumbLink>:<BreadcrumbPage>{label}</BreadcrumbPage>}</BreadcrumbItem>
          </React.Fragment>)}
        </BreadcrumbList></Breadcrumb>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button variant="outline" className="hidden w-52 justify-start gap-2 text-muted-foreground @3xl/main:inline-flex @5xl/main:w-64" onClick={onSearch}><Search/><span className="flex-1 text-left font-normal">Search or jump to…</span><Kbd>Ctrl K</Kbd></Button>
          <Button variant="outline" size="icon" className="@3xl/main:hidden" aria-label="Search" onClick={onSearch}><Search/></Button>
          {data?.access?.local_preview&&<Badge variant="outline" className="hidden @5xl/main:inline-flex">Local preview</Badge>}
          {data?.lists?.length>0&&<span className="hidden @2xl/main:block"><RunningNow items={listItems(data.lists)} onOpen={item=>go(`/app/lists/${item.id}`)}/></span>}
          {data&&<Badge variant={settings.mode==='demo'?'secondary':'outline'} className={settings.mode==='demo'?'bg-amber-50 text-amber-700 border-amber-200':'text-emerald-700 border-emerald-200 bg-emerald-50'}>{settings.mode==='demo'?'Demo mode':'Live mode'}</Badge>}
          <Button variant="ghost" size="sm" render={<a href="/" onClick={link('/')}/>} className="hidden @6xl/main:inline-flex">Website<ExternalLink/></Button>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
    </SidebarInset>
  </SidebarProvider></TooltipProvider>;
}

export function PageHeader({title,description,actions}){
  return <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3"><div className="min-w-0"><h1 className="text-2xl leading-8 font-semibold tracking-tight">{title}</h1>{description&&<p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>{actions&&<div className="flex flex-wrap items-center gap-2">{actions}</div>}</div>;
}
