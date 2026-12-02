import React,{useState} from 'react';
import {Button,ButtonLink,Textarea,Tabs,TabList,Tab,TabPanel} from '../ui/primitives';
import {Search,Arrow,Mail,Filter,Shield,Sparkles,Check,External} from '../ui/icons';
import {Brand,ProductMark} from '../ui/brand';
import {AgentDocument} from '../ui/agent-document';
import {IntegrationBeam} from '../components/affect/integration-beam';
import {request} from '../legacy/controllers';

const example='Find founders of B2B software startups in India with teams of 10–50 people.';
const providerCopy={gemini:'Use your configured Gemini model to turn reviewed facts into a personal introduction.',openai:'Use OpenAI to prepare a subject and introduction from your offer and the available context.',claude:'Use Claude for the same reviewable drafting workflow, with your chosen tone and call to action.',compatible:'Connect a compatible provider or a local model through your server configuration.'};

export function Homepage({navigate}){
  const [query,setQuery]=useState(example),[stage,setStage]=useState('brief'),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const extract=async()=>{
    if(busy)return;if(query.trim().length<10){setError('Describe an audience in at least 10 characters.');return;}
    setBusy(true);setError('');
    try{const data=await request('/requirements/preview',{requirements:query,desired_count:10});setResult(data.list.criteria);setStage('criteria');}catch(error){setError(error.message);}finally{setBusy(false);}
  };
  const start=()=>navigate('/app',{landingBrief:query});
  return <div className="ora-site">
    <header className="ora-site-header ora-container"><Brand navigate={navigate}/><nav aria-label="Website navigation"><a href="#workflow">How it works</a><a href="#models">AI models</a><ButtonLink href="/app" onClick={event=>{event.preventDefault();start();}}>Open the app <Arrow/></ButtonLink></nav></header>
    <main>
      <section className="ora-hero ora-container"><div className="ora-hero-copy"><h1>Research people.<br/>Write like a person.</h1><p>B2B lead research and personal email drafts, connected by context.</p><div className="ora-hero-actions"><Button onClick={start} trailingIcon={Arrow}>Start researching</Button><a href="#workflow">See the workflow</a></div><div className="ora-hero-assurance"><Shield/><span>Review your brief first.<br/>Password before paid research.</span></div></div>
      <div className="ora-product-stage"><div className="ora-stage-edge"><Search/><span>From an audience to useful context</span></div><div className="ora-product-surface"><Tabs selectedKey={stage} onSelectionChange={setStage} className="ora-preview-tabs"><TabList aria-label="Explore the research workflow"><Tab id="brief" icon={Search}>Brief</Tab><Tab id="criteria" icon={Filter}>Criteria</Tab><Tab id="draft" icon={Mail}>Draft</Tab></TabList>
        <TabPanel id="brief"><div className="ora-product-panel"><Textarea label="Try an audience" value={query} onChange={value=>{setQuery(value);setResult(null);setError('');}} rows={3} maxLength={4000} isInvalid={!!error} hint={error||'This preview interprets criteria without making a live lookup.'}/><Button onClick={extract} disabled={busy} aria-busy={busy} trailingIcon={Arrow}>{busy?'Interpreting…':'See the criteria'}</Button></div></TabPanel>
        <TabPanel id="criteria"><div className="ora-product-panel">{result?<><h2>Your audience, structured.</h2><dl className="ora-result-fields">{[['Industry',result.industry],['Location',result.geography],['Roles',result.roles]].map(([label,value])=><div key={label}><dt>{label}</dt><dd><Check/>{value||'Add during review'}</dd></div>)}</dl><p>Suggested from your wording. You can edit every field before researching.</p><Button onClick={start} trailingIcon={Arrow}>Use your brief</Button></>:<><h2>Keep the useful details.</h2><p>Turn your audience description into editable criteria.</p><Button onClick={extract} disabled={busy}>{busy?'Interpreting…':'Interpret the brief'}</Button></>}</div></TabPanel>
        <TabPanel id="draft"><div className="ora-product-panel ora-example-draft"><span>Example introduction</span><h2>Research before the introduction</h2><p>Hi there,</p><p>OpenReachOut brings research and personal drafts together. Review each introduction, then send from your own inbox.</p><p>Would you like to see the workflow?</p><Button variant="secondary" onClick={start}>Start with your audience <Arrow/></Button></div></TabPanel>
      </Tabs></div><div className="ora-stage-foot"><span><Check/>Editable criteria</span><span><Check/>Your review</span><span><Check/>Your inbox</span></div></div></section>

      <section id="workflow" className="ora-workflow-band"><div className="ora-container"><div className="ora-story-heading"><h2>A shortlist with<br/>a reason to reach out.</h2><p>The useful work happens between finding a name and writing the introduction.</p></div><div className="ora-workflow-grid">
        <WorkflowStep number="01" Icon={Search} title="Find the people" text="Describe your audience. Confirm the criteria and ceiling before Treg researches the list."/>
        <WorkflowStep number="02" Icon={Filter} title="Check the fit" text="Use Gemini qualification and review the evidence. Enrich only your confirmed shortlist."/>
        <WorkflowStep number="03" Icon={Mail} title="Make it personal" text="Add your offer and reviewed context. Edit the draft until it sounds like you."/>
      </div><a className="ora-story-action" href="/app" onClick={event=>{event.preventDefault();start();}}>Build your lead list <Arrow/></a></div></section>

      <section className="ora-agent-section ora-container"><div className="ora-story-heading"><h2>Keep the context.<br/>Shape the introduction.</h2><p>An illustrated look at the review behind an introduction.</p></div><AgentDocument/></section>
      <section id="models" className="ora-model-section ora-container"><div className="ora-story-heading"><h2>Choose the AI.<br/>Keep your own voice.</h2><p>Draft with the provider you want to use. Every introduction stays editable.</p></div><Tabs defaultSelectedKey="gemini" className="ora-model-tabs"><TabList aria-label="Drafting providers"><Tab id="gemini" icon={Sparkles}>Gemini</Tab><Tab id="openai">OpenAI</Tab><Tab id="claude">Claude</Tab><Tab id="compatible">Your model</Tab></TabList>{Object.entries(providerCopy).map(([id,copy])=><TabPanel id={id} key={id}><div className="ora-model-body"><p>{copy}</p><Button variant="secondary" onClick={()=>navigate('/app/settings')}>Choose in settings <External/></Button></div></TabPanel>)}</Tabs><div className="ora-integration-example"><IntegrationBeam left={[{name:"Audience brief",logo:<Search/>},{name:"Selected leads",logo:<Filter/>},{name:"Reviewed context",logo:<Check/>}]} right={[{name:"Editable drafts",logo:<Mail/>},{name:"CSV export",logo:<Arrow/>},{name:"Your email app",logo:<External/>}]} center={{name:"OpenReachOut",logo:<ProductMark/>}} label="Illustrated research-to-draft flow"/><p>Illustrated workflow. You authorize research and decide what gets sent.</p></div></section>

      <section className="ora-send-band"><div className="ora-container ora-send-grid"><div><h2>The last click<br/>is yours.</h2><p>Copy, export, or open a compose window. You review and send from the email app you already use.</p></div><div className="ora-send-destinations"><span>Gmail <Arrow/></span><span>Outlook <Arrow/></span><span>Your email app <Arrow/></span><span>CSV export <Arrow/></span><p><Shield/>No mailbox connection. No automatic sending.</p></div></div></section>

      <section className="ora-faq ora-container"><h2>Before your first search.</h2><div>{[
        ['When do I need the password?','Prepare and review your audience freely. The owner password protects paid research and saved work.'],
        ['Where do the leads come from?','Treg supplies live research results and available evidence. Coverage and completeness vary by provider.'],
        ['Can I control the cost?','Confirm a ceiling before research or enrichment. Treg spending is tracked; AI provider billing is separate.'],
        ['Does the app send emails?','No. You review editable drafts and send them from your own email application.']
      ].map(([question,answer])=><details key={question}><summary>{question}<Arrow/></summary><p>{answer}</p></details>)}</div></section>
    </main><footer className="ora-site-footer"><div className="ora-container"><Brand navigate={navigate}/><span>Find the people. Make the introduction.</span><a href="https://github.com/HarshithNayakaL/openreachout" target="_blank" rel="noopener noreferrer">GitHub <External/></a></div></footer>
  </div>;
}

function WorkflowStep({number,Icon,title,text}){return <article className="ora-workflow-step"><div className="ora-workflow-step-head"><span>{number}</span><Icon/></div><h3>{title}</h3><p>{text}</p></article>;}
