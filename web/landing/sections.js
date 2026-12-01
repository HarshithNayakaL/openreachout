import {icon} from './icons.js';

export const sections = () => `
<section class="rl-workflow rl-wrap" id="how-it-works" aria-labelledby="flow-title">
  <h2 id="flow-title">From a brief to an introduction.</h2>
  <ol class="rl-flow"><li>${icon('search')}<span>Describe your audience</span></li><li>${icon('filter')}<span>Review your shortlist</span></li><li>${icon('mail')}<span>Make it personal</span></li></ol>
</section>
<section class="rl-feature-band" id="features" aria-labelledby="features-title">
  <div class="rl-wrap">
    <div class="rl-section-head"><h2 id="features-title">Research first.<br>Reach out with context.</h2><p>Find the people, check the fit, and give every introduction a reason.</p></div>
    <div class="rl-feature-grid">
      <article class="rl-feature rl-discovery">
        <div><h3>Your words become useful filters.</h3><p>Describe an audience. Review the suggested criteria before Treg searches.</p></div>
        <figure class="rl-criteria-figure">
          <blockquote>“B2B software founders in India,<br>building a small team.”</blockquote>
          <button class="rl-preview-button" type="button" id="preview-criteria">${icon('search')} See the criteria ${icon('arrow')}</button>
          <dl class="rl-criteria" id="criteria-fields"><div><dt>Industry</dt><dd>From your brief</dd></div><div><dt>Location</dt><dd>From your brief</dd></div><div><dt>Role</dt><dd>From your brief</dd></div></dl>
          <figcaption id="criteria-status" aria-live="polite">Try the local interpreter. No provider calls.</figcaption>
        </figure>
      </article>
      <article class="rl-feature rl-fit">
        <div><h3>A good match comes first.</h3><p>Use Gemini qualification before spending on shortlist enrichment.</p></div>
        <figure class="rl-decision" aria-label="Gemini Decision 1 evaluates match probability, fit score, and confidence to qualify a shortlist.">
          <svg viewBox="0 0 360 240" fill="none" aria-hidden="true"><path class="rl-diagram-line" d="M180 40 300 190H60L180 40Z"/><path class="rl-diagram-line" d="M180 40v102m120 48-120-48-120 48"/><circle class="rl-diagram-ring" cx="180" cy="40" r="22"/><circle class="rl-diagram-ring" cx="60" cy="190" r="22"/><circle class="rl-diagram-ring" cx="300" cy="190" r="22"/><circle class="rl-diagram-center" cx="180" cy="142" r="48"/></svg>
          <span class="rl-decision-center">Gemini<br><strong>Decision 1</strong></span><span class="rl-decision-top">Audience fit</span><span class="rl-decision-left">Probability</span><span class="rl-decision-right">Confidence</span>
        </figure>
      </article>
      <article class="rl-feature rl-enrich">
        <div><h3>Enrich the people you pick.</h3><p>Find business emails for a confirmed shortlist, with a spending ceiling.</p></div>
        <div class="rl-shortlist" role="img" aria-label="Only selected, approved leads proceed to business email finding. Other leads stay untouched.">
          <div><span class="rl-selection">${icon('check')}</span><span>Selected &amp; approved</span>${icon('mail')}</div>
          <div><span class="rl-selection">${icon('check')}</span><span>Selected &amp; approved</span>${icon('mail')}</div>
          <div class="rl-unselected"><span class="rl-selection"></span><span>Leave for later</span></div>
        </div>
      </article>
      <article class="rl-feature rl-context">
        <div><h3>Introduce your offer with context.</h3><p>Turn reviewed facts and your offer into an editable draft.</p></div>
        <figure class="rl-letter"><span class="rl-letter-subject">${icon('mail')} Research before the introduction</span><p>Hi there,</p><p>OpenReachOut brings your shortlist and email drafts together. Review the research, edit the wording, and send from your own inbox.</p><p>Would you like to see the workflow?</p><figcaption>Example introduction, not a sent message.</figcaption></figure>
      </article>
    </div>
  </div>
</section>
<section class="rl-models rl-wrap" aria-labelledby="models-title">
  <div class="rl-model-copy"><h2 id="models-title">Your choice<br> of AI.</h2><p>Use Gemini, OpenAI, Claude, or a compatible model for drafting.</p><a class="rl-text-link" href="/app/settings">Choose in workspace settings ${icon('diagonal')}</a></div>
  <div class="rl-provider-explorer">
    <fieldset><legend>Explore drafting providers</legend><div class="rl-provider-options">${[['gemini','Gemini'],['openai','OpenAI'],['claude','Claude'],['compatible','Your model']].map(([id,label])=>`<label><input type="radio" name="provider-preview" value="${id}" ${id==='gemini'?'checked':''}><span>${label}${icon('check')}</span></label>`).join('')}</div></fieldset>
    <div class="rl-provider-detail" aria-live="polite"><span class="rl-provider-symbol" aria-hidden="true">${icon('sparkles')}</span><h3 id="provider-title">Draft with Gemini.</h3><p id="provider-description">Use your configured Gemini model to write an introduction from the facts you supply.</p><span class="rl-provider-note">Your drafts stay editable. You decide what to send.</span></div>
  </div>
</section>
<section class="rl-handoff" id="your-email-app" aria-labelledby="handoff-title"><div class="rl-wrap rl-handoff-grid">
  <div><h2 id="handoff-title">The last click<br>is yours.</h2><p>Export a CSV, copy your draft, or open a compose window. You review and send from your own email app.</p><a class="rl-text-link" href="/app/drafts">Open your drafts ${icon('diagonal')}</a></div>
  <div class="rl-delivery" aria-label="Take your reviewed drafts to Gmail, Outlook, your default email app, or CSV export"><div class="rl-delivery-source">${icon('mail')}<span>Your reviewed draft</span></div><div class="rl-delivery-path" aria-hidden="true"></div><ul><li>Gmail ${icon('diagonal')}</li><li>Outlook ${icon('diagonal')}</li><li>Your email app ${icon('diagonal')}</li><li>CSV export ${icon('download')}</li></ul><p>No mailbox connection. No automatic sending.</p></div>
</div></section>
<section class="rl-questions" id="questions" aria-labelledby="questions-title"><div class="rl-wrap rl-question-grid"><h2 id="questions-title">Before your<br> first search.</h2><div>
  <details><summary>When do I need the password? ${icon('arrow')}</summary><p>Enter and review your audience without it. The owner password is required before paid research and access to saved work.</p></details>
  <details><summary>Where do the leads come from? ${icon('arrow')}</summary><p>Treg provides live research results. You review the returned details and source evidence. Availability and completeness vary by provider.</p></details>
  <details><summary>Can I control the spending? ${icon('arrow')}</summary><p>Confirm a ceiling before discovery or enrichment. The workspace tracks Treg spending. AI provider billing is separate.</p></details>
  <details><summary>Does OpenReachOut send emails? ${icon('arrow')}</summary><p>No. It prepares editable drafts and hands them to your email app. You make the final decision to send.</p></details>
</div></div></section>`;

const providers={
  gemini:['Draft with Gemini.','Use your configured Gemini model to write an introduction from the facts you supply.'],
  openai:['Draft with OpenAI.','Use an OpenAI model to prepare a subject and personal introduction, then review and edit both.'],
  claude:['Draft with Claude.','Use Claude for the same research-backed drafting flow, with your offer, context, and tone.'],
  compatible:['Bring your own model.','Connect a compatible service or local model. Configure its endpoint and credentials on the server.']
};

export function connectSections(root) {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add('rl-revealed');observer.unobserve(entry.target);}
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
      status.textContent='Suggested from the brief. Review before researching.';
    }catch(error){status.textContent=error.message;}
    finally{button.disabled=false;button.removeAttribute('aria-busy');}
  };
}
