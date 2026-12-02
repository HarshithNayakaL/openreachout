import {icon} from './icons.js';
import {sections,connectSections} from './sections.js';

const mark = '<svg class="rl-mark" width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M21 6H11a5 5 0 0 0-5 5v10a5 5 0 0 0 5 5h10a5 5 0 0 0 5-5V11" stroke="currentColor" stroke-width="3.5"/><path d="M15 17 26 6m-8 0h8v8" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const brand = `<a class="rl-brand" href="/" aria-label="OpenReachOut home">${mark}<span>openreachout</span></a>`;

const briefs = {
  founders: 'Find founders of B2B SaaS startups in India with teams of 10–50 people.',
  agencies: 'Find owners of independent marketing agencies in London serving B2B companies.',
  sales: 'Find heads of sales at software startups in the United States with teams of 20–100 people.'
};

export function landingMarkup() {
  return `<div class="reach-landing">
    <a href="#landing-main" class="rl-skip">Skip to content</a>
    <header class="rl-nav rl-wrap">
      ${brand}
      <nav class="rl-links" aria-label="Main navigation" id="landing-nav"><a href="#how-it-works">How it works</a><a href="#features">What’s inside</a><a href="#questions">Questions</a></nav>
      <a class="rl-button rl-outline rl-nav-cta" href="/app">Open workspace ${icon('diagonal')}</a>
      <button type="button" class="rl-mobile" aria-label="Open navigation" aria-expanded="false" aria-controls="landing-nav">${icon('menu')}</button>
    </header>
    <main id="landing-main">
      <div class="rl-hero-band"><section class="rl-hero rl-wrap" aria-labelledby="landing-title">
        <div class="rl-hero-content"><h1 id="landing-title">Find your people.<br>Write with purpose.</h1><p class="rl-hero-copy">Turn a clear audience brief into researched leads and personal introductions.</p><div class="rl-hero-capabilities"><span>${icon('search')}Treg research</span><span>${icon('sparkles')}Your choice of AI</span></div><p class="rl-hero-human">The research is connected.<br>The final word is yours.</p></div>
        <div class="rl-hero-workbench"><form class="rl-search" id="landing-research" action="/app" method="get">
          <div class="rl-composer-title">${icon('search')}<strong>Build your audience</strong><span>Start here</span></div><label for="landing-brief">Who’s your next customer?</label>
          <textarea id="landing-brief" name="brief" rows="3" minlength="10" maxlength="4000" required placeholder="SaaS founders in India, building their first sales team…"></textarea>
          <div class="rl-examples" aria-label="Audience examples"><button type="button" data-brief="founders">SaaS founders</button><button type="button" data-brief="agencies">Agency owners</button><button type="button" data-brief="sales">Sales leaders</button></div>
          <div class="rl-search-bottom"><span>Review before researching.</span><button class="rl-button rl-primary" type="submit">Start researching ${icon('arrow')}</button></div>
        </form><div class="rl-hero-handoff"><span>${icon('filter')}A considered shortlist</span>${icon('arrow')}<span>${icon('mail')}A personal draft</span></div><p class="rl-access-note">${icon('shield')}Your brief carries into the workspace. Password before paid research.</p></div>
      </section></div>
      ${sections()}
    </main>
    <div class="rl-footer-band"><footer class="rl-footer rl-wrap">${brand}<span>Find the people. Make the introduction.</span><a href="https://github.com/HarshithNayakaL/openreachout" target="_blank" rel="noopener noreferrer">GitHub ${icon('diagonal')}</a></footer></div>
  </div>`;
}

export function renderLanding(app, {navigate}) {
  document.title = 'OpenReachOut | Research people. Write with purpose.';
  app.innerHTML = landingMarkup();
  const form = app.querySelector('#landing-research');
  connectSections(app);
  app.querySelectorAll('[data-brief]').forEach(button => button.addEventListener('click', () => {
    form.elements.brief.value = briefs[button.dataset.brief];
    form.elements.brief.focus();
  }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    navigate('/app', {landingBrief: form.elements.brief.value.trim()});
  });
  const menu = app.querySelector('.rl-mobile');
  menu.onclick = () => {
    const expanded = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(expanded));
    menu.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
    app.querySelector('.rl-nav').classList.toggle('rl-menu-open', expanded);
  };
  app.querySelectorAll('.rl-links a').forEach(link => link.onclick = () => {
    menu.setAttribute('aria-expanded','false');
    menu.setAttribute('aria-label','Open navigation');
    app.querySelector('.rl-nav').classList.remove('rl-menu-open');
  });
  app.querySelector('.reach-landing').addEventListener('keydown',event=>{
    if(event.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){
      menu.setAttribute('aria-expanded','false');
      menu.setAttribute('aria-label','Open navigation');
      app.querySelector('.rl-nav').classList.remove('rl-menu-open');
      menu.focus();
    }
  });
}
