import {icon} from './icons.js';

export const sections = () => `
<section class="rl-workflow rl-wrap" id="how-it-works" aria-labelledby="flow-title">
  <h2 id="flow-title">From a brief to an introduction.</h2>
  <ol class="rl-flow"><li>${icon('search')}<span>Describe your audience</span></li><li>${icon('filter')}<span>Review your shortlist</span></li><li>${icon('mail')}<span>Make it personal</span></li></ol>
</section>
<section class="rl-feature-band" id="features" aria-labelledby="features-title">
  <div class="rl-wrap">
    <div class="rl-section-head"><h2 id="features-title">Research first.<br>Reach out with context.</h2><div><p>Find people. Check fit. Write with context.</p><button type="button" class="rl-motion-toggle" id="card-motion" aria-pressed="false">Enable card motion</button></div></div>
    <div class="rl-tour-shell"><div class="rl-tour-nav" role="tablist" aria-label="Research workflow">${[['discovery','Discover','Turn a brief into criteria','search'],['fit','Qualify','Check fit before enrichment','sparkles'],['enrich','Enrich','Look up your shortlist','filter'],['context','Draft','Write with reviewed context','mail']].map(([id,label,copy,ic],index)=>`<button type="button" role="tab" id="tour-tab-${id}" aria-controls="tour-panel-${id}" aria-selected="${index===0}" tabindex="${index===0?0:-1}" data-tour="${id}"><span class="rl-tour-step">${icon(ic)}</span><span><strong>${label}</strong><small>${copy}</small></span>${icon('arrow')}</button>`).join('')}</div><div class="rl-feature-grid">
      <article class="rl-feature rl-discovery" id="tour-panel-discovery" role="tabpanel" aria-labelledby="tour-tab-discovery" >
        <div><h3>From your words to filters.</h3><p>Review audience criteria before Treg searches.</p></div>
        <figure class="rl-criteria-figure">
          <div class="rl-story-top"><span>Audience brief</span>${icon("search")}</div><blockquote>“B2B software founders in India,<br>building a small team.”</blockquote><div class="rl-brief-path" aria-hidden="true">${icon("arrow")}</div>
          <button class="rl-preview-button" type="button" id="preview-criteria">${icon('search')} See the criteria ${icon('arrow')}</button>
          <dl class="rl-criteria" id="criteria-fields"><div><dt>Industry</dt><dd><span class="rl-field-line" aria-hidden="true"></span><span class="rl-sr">Run the interpreter to see the industry</span></dd></div><div><dt>Location</dt><dd><span class="rl-field-line" aria-hidden="true"></span><span class="rl-sr">Run the interpreter to see the location</span></dd></div><div><dt>Role</dt><dd><span class="rl-field-line" aria-hidden="true"></span><span class="rl-sr">Run the interpreter to see the role</span></dd></div></dl>
          <figcaption id="criteria-status" aria-live="polite">Try the local interpreter before researching.</figcaption>
        </figure>
      </article>
      <article class="rl-feature rl-fit" id="tour-panel-fit" role="tabpanel" aria-labelledby="tour-tab-fit" hidden>
        <div><h3>A good match comes first.</h3><p>Qualify with Gemini before paid enrichment.</p></div>
        <figure class="rl-qualification rl-story" aria-label="Qualification checks the audience match, weighs the supporting evidence, and applies your thresholds before enrichment.">
          <div class="rl-story-top"><span>Before enrichment</span><button type="button" class="rl-replay" data-replay aria-label="Replay qualification flow">Replay ${icon('arrow')}</button></div>
          <ol class="rl-gates">
            <li><span class="rl-gate-icon">${icon('search')}</span><div><strong>Check the audience</strong><span>Role, company and location</span></div><span class="rl-stage-number">1</span></li>
            <li><span class="rl-gate-icon">${icon('sparkles')}</span><div><strong>Weigh the evidence</strong><span>Fit score and confidence</span></div><span class="rl-stage-number">2</span></li>
            <li><span class="rl-gate-icon">${icon('filter')}</span><div><strong>Apply your thresholds</strong><span>Qualify the shortlist</span></div><span class="rl-stage-number">3</span></li>
          </ol>
          <figcaption>Gemini evaluates fit. It does not verify an email.</figcaption>
        </figure>
      </article>
      <article class="rl-feature rl-enrich" id="tour-panel-enrich" role="tabpanel" aria-labelledby="tour-tab-enrich" hidden>
        <div><h3>Enrich the people you pick.</h3><p>Find emails for your confirmed shortlist within a spending ceiling.</p></div>
        <figure class="rl-enrichment rl-story">
          <fieldset class="rl-selection-demo"><legend>Explore selection</legend><div><label><input type="radio" name="shortlist-example" value="selected" checked><span>${icon('check')} Selected</span></label><label><input type="radio" name="shortlist-example" value="skipped"><span>Not selected</span></label></div></fieldset>
          <div class="rl-enrichment-record" data-lookup-state="selected">
            <div class="rl-record-heading">${icon('mail')}<span>Business email</span></div>
            <div class="rl-record-transition"><span>Not found yet</span>${icon('arrow')}<strong id="lookup-rule" aria-live="polite">Eligible for lookup</strong></div>
            <div class="rl-lookup-boundary">${icon('shield')}<span id="lookup-boundary">Confirmation and budget come first.</span></div>
          </div>
          <figcaption id="selection-caption" aria-live="polite">Illustration. Live lookup needs confirmation.</figcaption>
        </figure>
      </article>
      <article class="rl-feature rl-context" id="tour-panel-context" role="tabpanel" aria-labelledby="tour-tab-context" hidden>
        <div><h3>Introduce your offer with context.</h3><p>Turn reviewed facts and your offer into an editable draft.</p></div>
        <figure class="rl-letter rl-story"><div class="rl-story-top"><span>From context to introduction</span><button type="button" class="rl-replay" data-replay aria-label="Replay draft composition">Replay ${icon("arrow")}</button></div><div class="rl-draft-sources"><span>${icon("filter")} Your offer</span><span>${icon("check")} Reviewed context</span></div><div class="rl-paper-sheet"><span class="rl-letter-subject">${icon('mail')} Research before the introduction</span><p>Hi there,</p><p class="rl-draft-body">OpenReachOut brings <mark>research and personal drafts together.</mark> Review each introduction, then <mark>send from your own inbox.</mark></p><p>Would you like to see the workflow?</p></div><figcaption>Example introduction. Nothing sent.</figcaption></figure>
      </article>
    </div></div>
  </div>
</section>
<section class="rl-models rl-wrap" aria-labelledby="models-title">
  <div class="rl-model-copy"><h2 id="models-title">Your choice<br> of AI.</h2><p>Draft with Gemini, OpenAI, Claude, or your compatible model.</p><a class="rl-text-link" href="/app/settings">Choose in workspace settings ${icon('diagonal')}</a></div>
  <div class="rl-provider-explorer">
    <fieldset><legend>Explore drafting providers</legend><div class="rl-provider-options">${[['gemini','Gemini'],['openai','OpenAI'],['claude','Claude'],['compatible','Your model']].map(([id,label])=>`<label><input type="radio" name="provider-preview" value="${id}" ${id==='gemini'?'checked':''}><span>${label}${icon('check')}</span></label>`).join('')}</div></fieldset>
    <div class="rl-provider-detail" aria-live="polite"><span class="rl-provider-symbol" aria-hidden="true">${icon('sparkles')}</span><h3 id="provider-title">Draft with Gemini.</h3><p id="provider-description">Draft introductions with your configured Gemini model and the facts you supply.</p><span class="rl-provider-note">Edit every draft before sending.</span></div>
  </div>
</section>
<section class="rl-handoff" id="your-email-app" aria-labelledby="handoff-title"><div class="rl-wrap rl-handoff-grid">
  <div><h2 id="handoff-title">The last click<br>is yours.</h2><p>Export, copy, or open your draft in your email app. You send it there.</p><a class="rl-text-link" href="/app/drafts">Open your drafts ${icon('diagonal')}</a></div>
  <div class="rl-delivery" aria-label="Take your reviewed drafts to Gmail, Outlook, your default email app, or CSV export"><div class="rl-delivery-source">${icon('mail')}<span>Your reviewed draft</span></div><div class="rl-delivery-path" aria-hidden="true"></div><ul><li>Gmail ${icon('diagonal')}</li><li>Outlook ${icon('diagonal')}</li><li>Your email app ${icon('diagonal')}</li><li>CSV export ${icon('download')}</li></ul><p>No mailbox connection. No automatic sending.</p></div>
</div></section>
<section class="rl-questions" id="questions" aria-labelledby="questions-title"><div class="rl-wrap rl-question-grid"><h2 id="questions-title">Before your<br> first search.</h2><div>
  <details><summary>When do I need the password? ${icon('arrow')}</summary><p>Review requirements freely. The owner password protects paid research and saved work.</p></details>
  <details><summary>Where do the leads come from? ${icon('arrow')}</summary><p>Treg supplies results and available source evidence. Coverage varies by provider.</p></details>
  <details><summary>Can I control the spending? ${icon('arrow')}</summary><p>Confirm a spending ceiling. Treg spending is tracked; AI billing is separate.</p></details>
  <details><summary>Does OpenReachOut send emails? ${icon('arrow')}</summary><p>Drafts open in your email app. You review and send.</p></details>
</div></div></section>`;

const providers={
  gemini:['Draft with Gemini.','Draft introductions with your configured Gemini model and the facts you supply.'],
  openai:['Draft with OpenAI.','Use an OpenAI model to prepare a subject and personal introduction, then review and edit both.'],
  claude:['Draft with Claude.','Use Claude for the same research-backed drafting flow, with your offer, context, and tone.'],
  compatible:['Bring your own model.','Connect a compatible service or local model. Configure its endpoint and credentials on the server.']
};

export function connectSections(root) {
  const tabs=[...root.querySelectorAll('[data-tour]')];
  const selectTour=tab=>{
    tabs.forEach(item=>{const active=item===tab;item.setAttribute('aria-selected',String(active));item.tabIndex=active?0:-1;root.querySelector('#'+item.getAttribute('aria-controls')).hidden=!active;});
    const panel=root.querySelector('#'+tab.getAttribute('aria-controls')),story=panel.querySelector('.rl-story');
    if(story){story.classList.remove('rl-playing');void story.offsetWidth;story.classList.add('rl-playing');}
  };
  tabs.forEach((tab,index)=>{tab.onclick=()=>selectTour(tab);tab.onkeydown=event=>{let next=index;if(['ArrowDown','ArrowRight'].includes(event.key))next=(index+1)%tabs.length;else if(['ArrowUp','ArrowLeft'].includes(event.key))next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();selectTour(tabs[next]);tabs[next].focus();};});
  const landing=root.querySelector('.reach-landing'),motionButton=root.querySelector('#card-motion');
  let motionEnabled=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{const saved=localStorage.getItem('openreachout-card-motion');if(saved!==null)motionEnabled=saved==='on';}catch{}
  const setMotion=(enabled,replay=false)=>{
    motionEnabled=enabled;landing.classList.toggle('rl-card-motion',enabled);
    motionButton.setAttribute('aria-pressed',String(enabled));
    motionButton.textContent=enabled?'Pause animations':'Play animations';
    root.querySelectorAll('[data-replay]').forEach(button=>button.disabled=!enabled);
    if(enabled&&replay)root.querySelectorAll('.rl-story').forEach(story=>{story.classList.remove('rl-playing');void story.offsetWidth;story.classList.add('rl-playing');});
  };
  setMotion(motionEnabled);
  motionButton.onclick=()=>{setMotion(!motionEnabled,true);try{localStorage.setItem('openreachout-card-motion',motionEnabled?'on':'off');}catch{}};
  root.querySelectorAll('[data-replay]').forEach(button=>button.onclick=()=>{
    const story=button.closest('.rl-story');
    story.classList.remove('rl-playing');
    void story.offsetWidth;
    story.classList.add('rl-playing');
  });
  root.querySelectorAll('[name="shortlist-example"]').forEach(input=>input.onchange=()=>{
    const selected=input.value==='selected',record=root.querySelector('.rl-enrichment-record');
    record.dataset.lookupState=selected?'selected':'skipped';
    record.classList.remove('rl-state-change');void record.offsetWidth;record.classList.add('rl-state-change');
    root.querySelector('#lookup-rule').textContent=selected?'Eligible for lookup':'Skip this lead';
    root.querySelector('#lookup-boundary').textContent=selected?'Confirmation and budget come first.':'Unselected leads are excluded from enrichment.';
  });
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      entry.target.classList.toggle('rl-in-view',entry.isIntersecting);if(entry.isIntersecting){entry.target.classList.add('rl-revealed');if(motionEnabled)entry.target.querySelector('.rl-story')?.classList.add('rl-playing');}
    }),{threshold:.12});
    root.querySelectorAll('.rl-feature').forEach(feature=>observer.observe(feature));
    // Navigation removes the page; stop observing detached elements as well.
    const cleanup=new MutationObserver(()=>{if(!root.querySelector('.reach-landing')){observer.disconnect();cleanup.disconnect();}});
    cleanup.observe(root,{childList:true});
  }
  root.querySelectorAll('[name="provider-preview"]').forEach(input=>input.addEventListener('change',()=>{
    const [title,description]=providers[input.value];
    root.querySelector('#provider-title').textContent=title;
    root.querySelector('#provider-description').textContent=description;
  }));
  const button=root.querySelector('#preview-criteria'), status=root.querySelector('#criteria-status');
  button.onclick=async()=>{
    if(button.disabled)return;
    button.disabled=true;button.setAttribute('aria-busy','true');status.textContent='Interpreting the example brief…';
    try{
      const response=await fetch('/api/requirements/preview',{method:'POST',headers:{'content-type':'application/json','x-reachwork-request':'1'},body:JSON.stringify({requirements:'B2B software founders in India, building a small team.',desired_count:10})});
      const data=await response.json();
      if(!response.ok)throw Error(data.error||'Could not interpret the brief. Try again.');
      const criteria=data.list.criteria;
      root.querySelectorAll('#criteria-fields dd').forEach((field,index)=>{field.textContent=[criteria.industry,criteria.geography,criteria.roles][index]||'Review in workspace';});
      root.querySelector('#criteria-fields').classList.add('rl-fields-ready');status.textContent='Suggested from the brief. Review before researching.';
    }catch(error){status.textContent=error.message;}
    finally{button.disabled=false;button.removeAttribute('aria-busy');}
  };
}
