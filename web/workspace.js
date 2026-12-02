export function shellMarkup({title,config,lists,path,brand,icon,e,badge,loading,foot}) {
  const saved=lists.filter(list=>list.saved);
  return `<div class="workspace"><aside class="sidebar" id="workspace-sidebar"><div class="workspace-sidebar-head">${brand()}<button type="button" class="workspace-nav-close" aria-label="Close navigation">${icon('x')}</button></div>
    <div class="workspace-name"><span>OR</span><div><strong>Research workspace</strong><small>Owner workspace</small></div></div>
    <a class="workspace-create" href="/app">${icon('plus')} New research</a>
    <nav class="nav" aria-label="Workspace navigation"><a class="${path==='/app'||path==='/app/review'?'active':''}" href="/app">${icon('grid')}Overview</a><a class="${path.startsWith('/app/lists')&&!path.endsWith('/drafts')?'active':''}" href="/app/lists">${icon('folder')}Lead lists<span class="nav-count">${config.preview?'':config.saved_lists}</span></a><a class="${path.includes('/drafts')?'active':''}" href="/app/drafts">${icon('mail')}Email drafts<span class="nav-count">${config.preview?'':config.saved_drafts}</span></a></nav>
    <div class="nav-line"></div><div class="section-label">Recent lists</div><div class="saved-nav">${saved.slice(0,5).map(list=>`<a href="/app/lists/${list.id}">${icon('folder')}<span>${e(list.name)}</span></a>`).join('')||`<p>${config.preview?'Unlock saved work to see your lists.':'Saved research will appear here.'}</p>`}</div>
    <div class="sidebar-bottom"><div class="workspace-side-note">${icon('shield')}<p>You review the research.<br>You decide what gets sent.</p></div><nav class="nav"><a href="/app/settings" class="${title==='Settings'?'active':''}">${icon('settings')}Workspace settings</a><a href="/">${icon('globe')}Visit website</a></nav><div class="local-owner"><span class="avatar">OR</span><div><strong>OpenReachOut</strong><small>Private research workspace</small></div></div></div>
  </aside><div class="workspace-scrim" hidden aria-hidden="true"></div><div class="workspace-main"><header class="topbar"><div class="row"><button type="button" class="btn ghost icon-only mobile-menu" aria-label="Open navigation" aria-controls="workspace-sidebar" aria-expanded="false">${icon('menu')}</button><span class="workspace-breadcrumb">Workspace</span>${icon('chevron')}<strong>${e(title)}</strong></div><div class="workspace-top-actions"><a class="connection-state" href="/app/settings">${config.mode==='demo'?badge('Demo: fictional data',true):badge(config.treg_configured?'Treg configured':'Provider setup needed',config.treg_configured)}</a><a class="btn workspace-start" href="/app">${icon('plus')}New research</a></div></header>
    <main id="page" class="page">${config.mode==='demo'?`<div class="mode-banner">${icon('info')}<span><strong>Demo mode.</strong> Fictional leads and template drafts. No APIs are called.</span><button type="button" class="btn" id="exit-demo">Switch to live</button></div>`:''}<div id="page-body">${loading()}</div>${foot()}</main>
  </div></div>`;
}

let disposeNavigation;
export function connectWorkspaceNav(root){
  disposeNavigation?.();
  const sidebar=root.querySelector('.sidebar'),main=root.querySelector('.workspace-main'),toggle=root.querySelector('.mobile-menu'),close=root.querySelector('.workspace-nav-close'),scrim=root.querySelector('.workspace-scrim');
  const controller=new AbortController(),options={signal:controller.signal},mobile=matchMedia('(max-width:900px)');
  let opened=false;
  const setOpen=(value,restore=false)=>{
    opened=value&&mobile.matches;sidebar.classList.toggle('open',opened);
    sidebar.inert=mobile.matches&&!opened;main.inert=opened;scrim.hidden=!opened;
    toggle.setAttribute('aria-expanded',String(opened));toggle.setAttribute('aria-label',opened?'Close navigation':'Open navigation');
    if(opened){sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');sidebar.setAttribute('aria-label','Workspace navigation');main.setAttribute('aria-hidden','true');document.body.style.overflow='hidden';close.focus();}
    else{sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');sidebar.removeAttribute('aria-label');main.removeAttribute('aria-hidden');document.body.style.overflow='';if(restore)toggle.focus();}
  };
  toggle.addEventListener('click',()=>setOpen(!opened,true),options);
  close.addEventListener('click',()=>setOpen(false,true),options);
  scrim.addEventListener('click',()=>setOpen(false,true),options);
  sidebar.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setOpen(false),options));
  mobile.addEventListener('change',()=>setOpen(false),options);
  document.addEventListener('keydown',event=>{
    if(!opened)return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false,true);return;}
    if(event.key==='Tab'){
      const controls=[...sidebar.querySelectorAll('a[href],button:not(:disabled)')].filter(element=>element.getClientRects().length),first=controls[0],last=controls.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  },{...options,capture:true});
  setOpen(false);
  disposeNavigation=()=>{controller.abort();sidebar.inert=false;main.inert=false;main.removeAttribute('aria-hidden');document.body.style.overflow='';};
}

export function researchMarkup({config,lists,icon,e,money,cards,notice}) {
  const available=Math.max(0,config.budget_micro-config.spent_micro-config.reserved_micro);
  const stats=[['folder','Lead lists',config.preview?'Private':String(config.saved_lists),'/app/lists'],['mail','Saved drafts',config.preview?'Private':String(config.saved_drafts),'/app/drafts'],['shield','Treg budget available',config.preview?'At confirmation':money(available),'/app/settings']];
  return `<div class="workspace-welcome"><div><h1>Turn a brief into<br>a better introduction.</h1><p>Your research, shortlist, and drafts. One considered workflow.</p></div><a class="workspace-offer-link" href="/app/settings">${icon('settings')}Your defaults${icon('arrow')}</a></div>
  <div class="workspace-stats">${stats.map(([ic,label,value,url])=>`<a href="${url}" class="workspace-stat"><span>${icon(ic)}${label}</span><strong>${e(value)}</strong>${icon('arrow')}</a>`).join('')}</div>
  <div class="research-layout"><section class="panel prompt-card"><div class="workspace-composer-head"><div><span class="workspace-step">1</span><h2>Describe your audience</h2></div>${icon('sparkles')}</div><form id="requirements-form"><div class="prompt-label"><label for="requirements">Who do you want to reach?</label><span>Be specific.</span></div><textarea class="prompt-input" id="requirements" name="requirements" minlength="10" maxlength="4000" required placeholder="Founders of B2B software startups in India, with teams of 10–50 people. I want to reach the person responsible for sales."></textarea><div class="examples"><span>Start with an example</span><button type="button" data-example="SaaS founders">SaaS founders</button><button type="button" data-example="Agency owners">Agency owners</button><button type="button" data-example="Sales leaders">Sales leaders</button></div><div class="prompt-bottom"><label class="count-field" for="desired-count">Lead target<input id="desired-count" name="desired_count" type="number" min="1" max="50" value="10" required></label><button class="btn primary" type="submit">Review requirements${icon('right')}</button></div></form><div class="workspace-composer-note">${icon('shield')}Review first. Your password is requested before paid research.</div></section>
  <aside class="workspace-research-aside"><section class="workspace-next"><h3>What happens next</h3><ol><li><span>2</span><div><strong>Refine the criteria</strong><p>Review the audience and spending ceiling.</p></div></li><li><span>3</span><div><strong>Research, then shortlist</strong><p>Check the evidence before enriching contacts.</p></div></li><li><span>4</span><div><strong>Write the introduction</strong><p>Review each draft in your own words.</p></div></li></ol></section><a class="workspace-provider-card" href="/app/settings"><div>${icon('globe')}<span>Research provider</span></div><strong>${config.treg_configured?'Treg is configured':'Connect Treg'}</strong><span>${config.treg_configured?'Ready when your brief is reviewed.':'Add your server key to run live research.'}</span>${icon('arrow')}</a></aside></div>
  ${config.mode==='live'&&!config.treg_configured?notice('Prepare your brief now. Configure Treg in <a href="/app/settings">workspace settings</a> before researching.'):''}
  <section class="workspace-recent"><div class="section-heading recent-heading"><div><h2>Recent research</h2><p>Pick up where you left off.</p></div><a href="/app/lists" class="link">All lead lists ${icon('right')}</a></div>${lists.length?cards(lists.slice(0,4)):`<div class="workspace-empty-recent">${icon('folder')}<div><strong>${config.preview?'Your saved work stays private.':'Your first list starts above.'}</strong><p>${config.preview?'Unlock it from Lead lists. You can prepare a new brief here.':'Describe an audience and review the criteria to get started.'}</p></div></div>`}</section>`;
}

export function researchCards(lists,{icon,e,badge,formatDate}) {
  return `<div class="recent-grid">${lists.map(list=>`<a class="list-card" href="/app/lists/${list.id}"><div class="workspace-list-icon">${icon('folder')}</div><div class="workspace-list-info"><h3>${e(list.name)}</h3><p>${list.count} leads <span aria-hidden="true">/</span> ${list.draft_count} drafts</p></div>${badge(list.mode==='demo'?'Demo':list.state==='review'?'Ready to research':list.state)}<time>${formatDate(list.created_at)}</time>${icon('right')}</a>`).join('')}</div>`;
}
