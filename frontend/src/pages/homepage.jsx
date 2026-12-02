import React,{Suspense,lazy,useState} from 'react';
import {Button,ButtonLink,Textarea} from '../ui/primitives';
import {Search,Arrow,Mail,Shield,Check,External,Verified,Building,Location,Coins,Sent,MailEdit,Target,UserSearch,Magic} from '../ui/icons';
import {Brand} from '../ui/brand';
import {BeamField} from '../ui/beam-field';
import {AgentAvatar} from '../ui/agent-avatar';
import {request} from '../legacy/controllers';
import {Radar as RadarSpinner} from 'loading-dev';
import {AgentCrew} from '../ui/agent-crew';
import {AgentThinking} from '../components/application/agent-thinking/agent-thinking';
import {ComposerLoader} from '../components/application/composer-loader/composer-loader';
import {ThinkingOrb} from 'thinking-orbs';
import '../components/application/boardui-agent.css';

const FitRadar=lazy(()=>import('../components/charts/radar-chart'));
const example='Founders of B2B software startups in India with teams of 10–50 people.';
const radarAxes=['Role','Industry','Location','Company size','Evidence'];
const radarSeries=[{name:'Example lead',values:[5,4,5,3,4]},{name:'Your brief',values:[5,5,4,4,3]}];

export function Homepage({navigate}){
  const [submitted,setSubmitted]=useState(''),[query,setQuery]=useState(example),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const start=()=>navigate('/app',{landingBrief:query});
  const extract=async()=>{
    if(busy)return;if(query.trim().length<10){setError('Describe an audience in at least 10 characters.');return;}
    setBusy(true);setError('');setResult(null);setSubmitted(query);
    try{const data=await request('/requirements/preview',{requirements:query,desired_count:10});setResult(data.list.criteria);}catch(error){setError(error.message);}finally{setBusy(false);}
  };
  const appLink=event=>{event.preventDefault();start();};
  return <div className="ora-site">
    <header className="ora-site-header"><div className="ora-container ora-site-bar"><Brand navigate={navigate}/>
      <nav aria-label="Website navigation"><a href="#product">Product</a><a href="#try">Try it</a><a href="#control">Control</a><a href="#faq">FAQ</a></nav>
      <ButtonLink href="/app" onClick={appLink} className="ora-ink-button">Open the app <Arrow/></ButtonLink></div></header>
    <main>
      <section className="ora-hero"><div className="ora-container ora-hero-grid">
        <div className="ora-hero-copy">
          <span className="ora-eyebrow"><span className="ora-eyebrow-dot"/>Open-source prospecting workspace</span>
          <h1>Find the right people. <em>Write emails they’ll read.</em></h1>
          <p>Describe an audience, review real leads with their evidence, and draft personal introductions you send from your own inbox.</p>
          <div className="ora-hero-actions"><Button onClick={start} trailingIcon={Arrow}>Start researching</Button><a className="ora-text-link" href="#try">Try the brief interpreter</a></div>
          <ul className="ora-hero-points"><li><Check/>Spending ceiling before every search</li><li><Check/>No mailbox access</li><li><Check/>Runs on your machine</li></ul>
        </div>
        <HeroCollage/>
      </div></section>

      <section className="ora-works-with" aria-label="Connects with"><div className="ora-container"><span>Connects with</span><ul>{['Treg','Gemini','OpenAI','Claude','Gmail','Outlook','CSV'].map(name=><li key={name}>{name}</li>)}</ul></div></section>

      <section id="product" className="ora-section"><div className="ora-container">
        <div className="ora-heading"><span className="ora-kicker">The workflow</span><h2>From a sentence to a shortlist to a first email.</h2><p>Each step shows you what it found and what it costs before anything is saved or sent.</p></div>
        <div className="ora-bento">
          <article className="ora-tile ora-tile-wide"><TileHead Icon={UserSearch} step="01" title="Find people that match" text="Treg searches with strict filters. Missing fields and partial matches stay visible."/>
            <div className="ora-mini-table" aria-label="Example results"><div className="ora-mini-row is-head"><span>Name</span><span>Company</span><span>Location</span><span>Email</span></div>
              {[['Aarav Mehta','Northwind Cloud','Bengaluru','Found'],['Sara Iyer','Ledgerline','Pune','Found'],['Dev Kapoor','Fieldnote','Mumbai','Not found']].map(row=><div className="ora-mini-row" key={row[0]}><span><span className="ora-initial">{row[0][0]}</span>{row[0]}</span><span>{row[1]}</span><span>{row[2]}</span><span className={row[3]==='Found'?'ora-pill is-good':'ora-pill'}>{row[3]}</span></div>)}
              <p className="ora-example-note">Example data</p></div></article>
          <article className="ora-tile"><TileHead Icon={Target} step="02" title="Check the fit" text="Optional Gemini qualification scores each lead against your brief."/>
            <div className="ora-radar-frame"><Suspense fallback={<div className="ora-radar"/>}><FitRadar indicators={radarAxes} series={radarSeries} label="Example fit profile comparing a lead with a brief across role, industry, location, company size and evidence"/></Suspense><p className="ora-example-note">Example fit profile</p></div></article>
          <article className="ora-tile"><TileHead Icon={Verified} step="03" title="Enrich only your shortlist" text="Email lookup is a separate, confirmed step with its own ceiling."/>
            <ul className="ora-enrich-list">{[['a.mehta@northwind.example','Found'],['sara@ledgerline.example','Found'],['Searching…','Working']].map(([email,state])=><li key={email}><Mail/><span>{email}</span>{state==='Working'?<RadarSpinner size={18} className="ora-accent-text"/>:<span className="ora-pill is-good">{state}</span>}</li>)}</ul></article>
          <article className="ora-tile ora-tile-wide ora-tile-draft"><TileHead Icon={MailEdit} step="04" title="Draft with the model you choose" text="OpenAI, Gemini, Claude, or a compatible local model. Every draft stays editable."/>
            <div className="ora-draft-card"><div className="ora-draft-meta"><AgentAvatar size={44} state="working"/><div><strong>Draft for Aarav Mehta</strong><small>Using reviewed company context</small></div><span className="ora-pill">Example</span></div>
              <p className="ora-draft-subject">Northwind’s move into mid-market</p><p>Hi Aarav, I saw Northwind just opened a Pune office for mid-market accounts. We help teams that size…</p></div></article>
        </div></div></section>

      <section id="try" className="ora-section ora-try"><div className="ora-container ora-try-grid">
        <div className="ora-heading"><span className="ora-kicker">Try it now</span><h2>Brief the Finder. See what it will search for.</h2><p>This runs the real interpreter on this server. No lookup happens and nothing is charged.</p></div>
        <div className="ora-chat">
          <div className="ora-chat-log" aria-live="polite">
            <div className="ora-msg is-agent"><AgentAvatar size={36} type="pebble"/><p>Hi, I’m the Finder. Tell me who you want to reach and I’ll turn it into search criteria you can edit.</p></div>
            {submitted&&<div className="ora-msg is-user"><p>{submitted}</p></div>}
            {busy&&<div className="ora-msg is-agent"><AgentAvatar size={36} type="pebble" state="working"/><AgentThinking variant="wave" label="Reading your brief" shimmer showTimer/></div>}
            {error&&<div className="ora-msg is-agent"><AgentAvatar size={36} type="pebble" state="sleeping"/><p>{error}</p></div>}
            {result&&!busy&&<div className="ora-msg is-agent"><AgentAvatar size={36} type="pebble"/><div><p>Here’s what I’ll look for. Anything I couldn’t tell, you add during review.</p>
              <dl className="ora-criteria">{[['Roles',result.roles,UserSearch],['Industry',result.industry,Building],['Location',result.geography,Location],['Company type',result.company_type,Target]].map(([label,value,Icon])=><div key={label}><dt><Icon/>{label}</dt><dd className={value?'':'is-empty'}>{value||'Add during review'}</dd></div>)}</dl>
              <Button variant="secondary" onClick={start} trailingIcon={Arrow}>Use this brief in the app</Button></div></div>}
          </div>
          <form className="ora-chat-composer" onSubmit={event=>{event.preventDefault();extract();}}>
            <ComposerLoader active={busy} colors={['#1F5E4B','#C8963E','#5E9A82','#1F5E4B']}>
              <div className="ora-chat-input"><label className="sr-only" htmlFor="ora-try-brief">Who do you want to reach?</label><input id="ora-try-brief" value={query} maxLength={4000} onChange={event=>{setQuery(event.target.value);setError('');}} placeholder="Who do you want to reach?"/><button type="submit" disabled={busy} aria-label="Send brief"><Arrow/></button></div>
            </ComposerLoader>
          </form>
        </div></div></section>

      <section className="ora-section ora-crew-section"><div className="ora-container">
        <div className="ora-heading"><span className="ora-kicker">Your research crew</span><h2>Four agents. One job each. You approve every hand-off.</h2><p>Each agent maps to a real step. Nothing moves to the next one until you confirm it.</p></div>
        <div className="ora-orb-row" aria-hidden="true">{[['searching','Search'],['solving','Score'],['connecting','Enrich'],['composing','Draft']].map(([state,label],index)=><React.Fragment key={state}>{index>0&&<span className="ora-orb-link"/>}<div className="ora-orb-step"><ThinkingOrb state={state} size={64} theme="light" color="#1F5E4B"/><span>{label}</span></div></React.Fragment>)}</div>
        <AgentCrew/>
      </div></section>

      <section id="control" className="ora-dark-band"><div className="ora-container">
        <div className="ora-heading is-inverse"><span className="ora-kicker">You stay in control</span><h2>Nothing is spent or sent without you.</h2></div>
        <div className="ora-control-grid">
          <ControlItem Icon={Coins} title="Ceilings, not surprises" text="Confirm a per-search maximum. The server enforces a total research budget and stores every receipt."/>
          <ControlItem Icon={Shield} title="Password before paid work" text="Reviewing a brief is free. Research, saved lists and settings sit behind the owner password."/>
          <ControlItem Icon={Sent} title="You press send" text="Copy, export to CSV, or open Gmail, Outlook or your mail app. No mailbox connection, no automation."/>
          <ControlItem Icon={Magic} title="Labelled demo mode" text="Try the whole flow with fictional people at .example domains. Demo and live are never mixed."/>
        </div></div></section>

      <section id="faq" className="ora-section"><div className="ora-container ora-faq-grid">
        <div className="ora-heading"><span className="ora-kicker">FAQ</span><h2>Before your first search.</h2></div>
        <div className="ora-faq">{[
          ['Where do the leads come from?','Treg supplies live search results and whatever evidence the source returns. Coverage varies by provider and region.'],
          ['Can I control the cost?','Yes. You confirm a ceiling before research or enrichment. Treg spending is tracked; AI provider billing is separate.'],
          ['Does it send emails?','No. You review editable drafts and send them from your own email application.'],
          ['Which AI models can draft?','OpenAI, Gemini, Claude, or any OpenAI-compatible endpoint, including a local model. Only the one you select is called.']
        ].map(([question,answer])=><details key={question}><summary>{question}<span className="ora-faq-plus" aria-hidden="true"/></summary><p>{answer}</p></details>)}</div></div></section>

      <section className="ora-cta"><div className="ora-container ora-cta-card"><div><h2>Start with one sentence.</h2><p>Describe who you want to reach. Review everything before research begins.</p></div><Button onClick={start} trailingIcon={Arrow}>Start researching</Button></div></section>
    </main>
    <footer className="ora-site-footer"><div className="ora-container"><Brand navigate={navigate}/><span>Find the people. Make the introduction.</span><a href="https://github.com/HarshithNayakaL/openreachout" target="_blank" rel="noopener noreferrer">GitHub <External/></a></div></footer>
  </div>;
}

function HeroCollage(){
  return <div className="ora-collage" aria-label="Illustration of a lead card, an audience brief and a draft" role="img">
    <div className="ora-collage-grid" aria-hidden="true"/>
    <div className="ora-float ora-float-brief"><Search/><span>Founders of B2B SaaS in India, 10–50 people</span><span className="ora-beam-line is-static"/></div>
    <div className="ora-float ora-float-lead">
      <div className="ora-lead-top"><span className="ora-avatar">AM</span><div><strong>Aarav Mehta</strong><small>Co-founder · Northwind Cloud</small></div><span className="ora-pill is-good">Strong fit</span></div>
      <ul><li><Mail/><span>a.mehta@northwind.example</span><Verified className="ora-accent-text"/></li><li><Building/><span>B2B SaaS · 34 people</span></li><li><Location/><span>Bengaluru, India</span></li></ul>
      <div className="ora-fit"><span>Fit</span><div className="ora-fit-bar"><span/></div><b>4.6</b></div>
    </div>
    <div className="ora-float ora-float-draft"><div className="ora-draft-meta"><AgentAvatar size={36} state="working"/><strong>Writing a draft</strong></div><span className="ora-skeleton-line"/><span className="ora-skeleton-line is-short"/></div>
    <div className="ora-float ora-float-stat"><Coins/><div><strong>$0.42</strong><small>of $1.00 ceiling</small></div></div>
    <span className="ora-collage-tag">Example</span>
  </div>;
}
function TileHead({Icon,step,title,text}){return <div className="ora-tile-head"><div className="ora-tile-step"><Icon/><span>{step}</span></div><h3>{title}</h3><p>{text}</p></div>;}
function ControlItem({Icon,title,text}){return <div className="ora-control-item"><Icon/><h3>{title}</h3><p>{text}</p></div>;}
