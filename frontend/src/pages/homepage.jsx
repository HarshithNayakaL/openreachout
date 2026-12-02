import React,{Suspense,lazy,useState} from 'react';
import {Button,ButtonLink} from '../ui/primitives';
import {Search,Arrow,Mail,Shield,External,Verified,Building,Location,Coins,Sent,MailEdit,Target,UserSearch,Magic,Dashboard,ListIcon,Settings,Folder,People} from '../ui/icons';
import {Brand} from '../ui/brand';
import {request} from '../legacy/controllers';
import {AgentThinking} from '../components/application/agent-thinking/agent-thinking';
import '../components/application/boardui-agent.css';

const FitRadar=lazy(()=>import('../components/charts/radar-chart'));
const example='Founders of B2B software startups in India with teams of 10–50 people.';
const radarAxes=['Role','Industry','Location','Company size','Evidence'];
const radarSeries=[{name:'Example lead',values:[5,4,5,3,4]},{name:'Your brief',values:[5,5,4,4,3]}];
const exampleLeads=[['Aarav Mehta','Co-founder','Northwind Cloud','Bengaluru','Found'],['Sara Iyer','CEO','Ledgerline','Pune','Found'],['Dev Kapoor','Founder','Fieldnote','Mumbai','Not found'],['Nisha Rao','Co-founder','Brightpath','Hyderabad','Found']];
const initials=name=>name.split(' ').map(part=>part[0]).join('');

export function Homepage({navigate}){
  const [submitted,setSubmitted]=useState(''),[query,setQuery]=useState(example),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const start=()=>navigate('/app',{landingBrief:query});
  const appLink=event=>{event.preventDefault();start();};
  const extract=async()=>{
    if(busy)return;if(query.trim().length<10){setError('Describe an audience in at least 10 characters.');return;}
    setBusy(true);setError('');setResult(null);setSubmitted(query);
    try{const data=await request('/requirements/preview',{requirements:query,desired_count:10});setResult(data.list.criteria);}catch(error){setError(error.message);}finally{setBusy(false);}
  };
  return <div className="ora-site">
    <header className="ora-site-header"><div className="ora-container ora-site-bar"><Brand navigate={navigate}/>
      <nav aria-label="Website navigation"><a href="#product">Product</a><a href="#try">Try it</a><a href="#control">Control</a><a href="#faq">FAQ</a></nav>
      <div className="ora-site-actions"><a className="ora-ghost-link" href="https://github.com/HarshithNayakaL/openreachout" target="_blank" rel="noopener noreferrer">GitHub</a><ButtonLink href="/app" onClick={appLink}>Open the app</ButtonLink></div></div></header>
    <main>
      <section className="ora-hero"><div className="ora-container">
        <ul className="ora-badges" aria-label="Highlights"><li>Open source</li><li>Runs on your machine</li><li>No mailbox access</li></ul>
        <h1>Find the right people and write the first email they’ll read</h1>
        <p>Describe an audience, review real leads with their evidence, and draft personal introductions you send from your own inbox.</p>
        <div className="ora-hero-actions"><Button onClick={start}>Start researching</Button><a className="ora-outline-link" href="#try">Try the brief interpreter</a></div>
        <AppPreview/>
      </div></section>

      <section className="ora-logos" aria-label="Connects with"><div className="ora-container"><span>Connects with</span><ul>{['Treg','Gemini','OpenAI','Claude','Gmail','Outlook','CSV'].map(name=><li key={name}>{name}</li>)}</ul></div></section>

      <section id="product" className="ora-section"><div className="ora-container">
        <SectionHead kicker="Workflow" title="From a sentence to a shortlist to a first email" text="Each step shows what it found and what it costs before anything is saved or sent."/>
        <div className="ora-feature-grid">
          <Card Icon={UserSearch} title="Find people that match" note="Example" className="is-wide"><p className="ora-card-text">Treg searches with strict filters. Missing fields and partial matches stay visible.</p>
            <table className="ora-table"><thead><tr><th>Name</th><th>Company</th><th>Location</th><th>Email</th></tr></thead><tbody>{exampleLeads.slice(0,3).map(row=><tr key={row[0]}><td><span className="ora-person"><span className="ora-initials">{initials(row[0])}</span>{row[0]}</span></td><td>{row[2]}</td><td>{row[3]}</td><td><span className={`ora-badge ${row[4]==='Found'?'is-positive':''}`}>{row[4]}</span></td></tr>)}</tbody></table></Card>
          <Card Icon={Target} title="Check the fit" note="Example"><p className="ora-card-text">Optional Gemini qualification scores each lead against your brief.</p><Suspense fallback={<div className="ora-radar"/>}><FitRadar indicators={radarAxes} series={radarSeries} label="Example fit profile comparing a lead with a brief"/></Suspense></Card>
          <Card Icon={Verified} title="Enrich only your shortlist" note="Example"><p className="ora-card-text">Email lookup is a separate, confirmed step with its own ceiling.</p>
            <ul className="ora-rows">{[['a.mehta@northwind.example','Found'],['sara@ledgerline.example','Found'],['dev@fieldnote.example','Not found']].map(([email,state])=><li key={email}><Mail/><span>{email}</span><span className={`ora-badge ${state==='Found'?'is-positive':''}`}>{state}</span></li>)}</ul></Card>
          <Card Icon={MailEdit} title="Draft with the model you choose" note="Example" className="is-wide"><p className="ora-card-text">OpenAI, Gemini, Claude, or a compatible local model. Every draft stays editable.</p>
            <div className="ora-mail"><div className="ora-mail-row"><span>To</span>a.mehta@northwind.example</div><div className="ora-mail-row"><span>Subject</span><strong>Northwind’s move into mid-market</strong></div><p>Hi Aarav, I saw Northwind just opened a Pune office for mid-market accounts. We help teams that size keep outbound personal without adding headcount…</p></div></Card>
        </div></div></section>

      <section id="try" className="ora-section ora-band"><div className="ora-container ora-split">
        <SectionHead kicker="Try it now" title="See how your brief becomes search criteria" text="This runs the real interpreter on this server. No lookup happens and nothing is charged."/>
        <div className="ora-card ora-chat">
          <div className="ora-card-head"><Magic/><span>Brief interpreter</span><span className="ora-badge">Free</span></div>
          <div className="ora-chat-log" aria-live="polite">
            <div className="ora-msg is-agent"><p>Tell me who you want to reach and I’ll turn it into search criteria you can edit.</p></div>
            {submitted&&<div className="ora-msg is-user"><p>{submitted}</p></div>}
            {busy&&<div className="ora-msg is-agent"><AgentThinking variant="wave" label="Reading your brief" shimmer showTimer/></div>}
            {error&&<div className="ora-msg is-agent"><p>{error}</p></div>}
            {result&&!busy&&<div className="ora-msg is-agent"><div>
              <dl className="ora-criteria">{[['Roles',result.roles,UserSearch],['Industry',result.industry,Building],['Location',result.geography,Location],['Company type',result.company_type,Target]].map(([label,value,Icon])=><div key={label}><dt><Icon/>{label}</dt><dd className={value?'':'is-empty'}>{value||'Add during review'}</dd></div>)}</dl>
              <Button variant="secondary" onClick={start} trailingIcon={Arrow}>Use this brief in the app</Button></div></div>}
          </div>
          <form className="ora-chat-input" onSubmit={event=>{event.preventDefault();extract();}}><label className="sr-only" htmlFor="ora-try-brief">Who do you want to reach?</label><input id="ora-try-brief" value={query} maxLength={4000} onChange={event=>{setQuery(event.target.value);setError('');}} placeholder="Who do you want to reach?"/><button type="submit" disabled={busy} aria-label="Send brief"><Arrow/></button></form>
        </div></div></section>

      <section id="control" className="ora-section"><div className="ora-container">
        <SectionHead kicker="Control" title="Nothing is spent or sent without you"/>
        <div className="ora-control-grid">
          <ControlItem Icon={Coins} title="Ceilings, not surprises" text="Confirm a per-search maximum. The server enforces a total research budget and stores every receipt."/>
          <ControlItem Icon={Shield} title="Password before paid work" text="Reviewing a brief is free. Research, saved lists and settings sit behind the owner password."/>
          <ControlItem Icon={Sent} title="You press send" text="Copy, export to CSV, or open Gmail, Outlook or your mail app. No mailbox connection."/>
          <ControlItem Icon={Magic} title="Labelled demo mode" text="Try the whole flow with fictional people at .example domains. Demo and live never mix."/>
        </div></div></section>

      <section id="faq" className="ora-section ora-band"><div className="ora-container ora-split">
        <SectionHead kicker="FAQ" title="Before your first search"/>
        <div className="ora-faq">{[
          ['Where do the leads come from?','Treg supplies live search results and whatever evidence the source returns. Coverage varies by provider and region.'],
          ['Can I control the cost?','Yes. You confirm a ceiling before research or enrichment. Treg spending is tracked; AI provider billing is separate.'],
          ['Does it send emails?','No. You review editable drafts and send them from your own email application.'],
          ['Which AI models can draft?','OpenAI, Gemini, Claude, or any OpenAI-compatible endpoint, including a local model. Only the one you select is called.']
        ].map(([question,answer])=><details key={question}><summary>{question}<span className="ora-faq-plus" aria-hidden="true"/></summary><p>{answer}</p></details>)}</div></div></section>

      <section className="ora-section"><div className="ora-container"><div className="ora-cta"><div><h2>Start with one sentence</h2><p>Describe who you want to reach. Review everything before research begins.</p></div><Button onClick={start} trailingIcon={Arrow}>Start researching</Button></div></div></section>
    </main>
    <footer className="ora-site-footer"><div className="ora-container"><Brand navigate={navigate}/><span>Find the people. Make the introduction.</span><a href="https://github.com/HarshithNayakaL/openreachout" target="_blank" rel="noopener noreferrer">GitHub <External/></a></div></footer>
  </div>;
}

function AppPreview(){
  return <div className="ora-preview" role="img" aria-label="Illustration of the OpenReachOut research workspace with example data">
    <div className="ora-preview-side" aria-hidden="true"><div className="ora-preview-brand"><span/>openreachout</div><small>Workspace</small>{[[Dashboard,'Research',true],[ListIcon,'Lists'],[MailEdit,'Drafts'],[Settings,'Settings']].map(([Icon,label,on])=><div key={label} className={on?'is-on':''}><Icon/>{label}</div>)}</div>
    <div className="ora-preview-main" aria-hidden="true">
      <div className="ora-preview-top"><div className="ora-preview-search"><Search/>Search…</div><span className="ora-badge">Example data</span></div>
      <div className="ora-preview-body">
        <div className="ora-preview-title"><strong>Founders of B2B SaaS in India</strong><small>10–50 people · 24 leads</small></div>
        <div className="ora-strip">{[[Folder,'Saved lists','6'],[People,'Leads kept','142'],[MailEdit,'Drafts ready','38'],[Coins,'Budget left','$0.58']].map(([Icon,label,value])=><div key={label}><span><Icon/>{label}</span><strong>{value}</strong></div>)}</div>
        <table className="ora-table"><thead><tr><th>Name</th><th>Role</th><th>Company</th><th>Location</th><th>Email</th></tr></thead><tbody>{exampleLeads.map(row=><tr key={row[0]}><td><span className="ora-person"><span className="ora-initials">{initials(row[0])}</span>{row[0]}</span></td><td>{row[1]}</td><td>{row[2]}</td><td>{row[3]}</td><td><span className={`ora-badge ${row[4]==='Found'?'is-positive':''}`}>{row[4]}</span></td></tr>)}</tbody></table>
      </div>
    </div>
  </div>;
}
function SectionHead({kicker,title,text}){return <div className="ora-section-head"><span className="ora-kicker">{kicker}</span><h2>{title}</h2>{text&&<p>{text}</p>}</div>;}
function Card({Icon,title,note,className='',children}){return <article className={`ora-card ${className}`}><div className="ora-card-head"><Icon/><span>{title}</span>{note&&<span className="ora-badge">{note}</span>}</div><div className="ora-card-body">{children}</div></article>;}
function ControlItem({Icon,title,text}){return <div className="ora-control-item"><span className="ora-icon-box"><Icon/></span><h3>{title}</h3><p>{text}</p></div>;}
