import React,{useEffect,useState} from 'react';
import {KeyRound,Coins,PenLine,FlaskConical,Radio,Database,CircleCheck,CircleDashed,ExternalLink,Save,Trash2} from 'lucide-react';
import {Card,CardContent,CardDescription,CardFooter,CardHeader,CardTitle} from '@/components/ui/card';
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {Item,ItemActions,ItemContent,ItemDescription,ItemGroup,ItemMedia,ItemSeparator,ItemTitle} from '@/components/ui/item';
import {Field,FieldDescription,FieldGroup,FieldLabel,FieldSet,FieldLegend} from '@/components/ui/field';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Dropdown} from '../ui/dropdown';
import {Switch} from '@/components/ui/switch';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Progress} from '@/components/ui/progress';
import {Spinner} from '@/components/ui/spinner';
import {request} from '../legacy/controllers';

const money=value=>`$${((value||0)/1e6).toFixed(2)}`;
const envFor={treg:'TREG_TOKEN',openai:'OPENAI_API_KEY + OPENAI_MODEL',gemini:'GEMINI_API_KEY + GEMINI_MODEL',claude:'ANTHROPIC_API_KEY + CLAUDE_MODEL',compatible:'AI_COMPATIBLE_BASE_URL + AI_COMPATIBLE_MODEL + AI_COMPATIBLE_API_KEY'};

// Settings after shadcndashboard Account Setting 01 (API keys, integrations, billing tabs).
export function SettingsPage({settings,refresh,notify}){
  const [form,setForm]=useState(()=>({ai_provider:settings.ai_provider,budget:((settings.budget_micro||0)/1e6).toFixed(2),brief:{...settings.brief},policy:{...settings.qualification_policy}}));
  const [saving,setSaving]=useState(false),[cache,setCache]=useState(null);
  useEffect(()=>{request('/cache').then(setCache).catch(()=>{});},[]);
  const set=patch=>setForm(previous=>({...previous,...patch}));
  const setBrief=(key,value)=>set({brief:{...form.brief,[key]:value}});
  const setPolicy=(key,value)=>set({policy:{...form.policy,[key]:value}});
  const save=async()=>{setSaving(true);try{await request('/settings',{ai_provider:form.ai_provider,budget_micro:Math.round(Number(form.budget)*1e6),brief:form.brief,qualification_policy:{...form.policy,min_match_probability:Number(form.policy.min_match_probability),min_fit_score:Number(form.policy.min_fit_score),min_confidence:Number(form.policy.min_confidence)}},'PUT');notify?.('Settings saved');refresh();}catch(problem){notify?.(problem.message,'error');}finally{setSaving(false);}};
  const setMode=async mode=>{try{await request('/mode',{mode});notify?.(mode==='demo'?'Switched to labelled demo':'Switched to live research');refresh();}catch(problem){notify?.(problem.message,'error');}};
  const clearCache=async()=>{try{await request('/cache',undefined,'DELETE');setCache(await request('/cache'));notify?.('Lookup cache cleared');}catch(problem){notify?.(problem.message,'error');}};
  const used=(settings.spent_micro||0)+(settings.reserved_micro||0),budget=settings.budget_micro||0;
  const services=[
    {id:'treg',name:'Treg',description:'People search and business email finding',ok:settings.treg_configured,docs:'https://treg.to/integrate.md'},
    {id:'decisions',name:'Gemini Decision 1',description:'Fit scoring before paid enrichment',ok:settings.decisions_configured,env:'GEMINI_API_KEY'},
    {id:'agent',name:'Company research agent',description:`Managed agent ${settings.agent_id||''}`,ok:settings.agent_configured,env:'GEMINI_API_KEY'},
    ...(settings.ai_providers||[]).map(provider=>({id:provider.id,name:provider.name,description:provider.model?`Drafting model · ${provider.model}${provider.fallback_models?.length?' · Fallback: '+provider.fallback_models.join(', '):''}`:'Drafting · choose a model available to your account',ok:provider.configured,active:provider.id===settings.ai_provider})),
  ];
  return <Card className="gap-0 py-0">
    <CardHeader className="gap-1 border-b py-5"><CardTitle className="text-base font-medium">Workspace settings</CardTitle><CardDescription>Provider connections, your research budget and the offer you introduce.</CardDescription></CardHeader>
    <CardContent className="py-6"><Tabs defaultValue="connections">
      <TabsList className="mb-6 w-full sm:w-fit"><TabsTrigger value="connections" className="flex-1 px-1.5 text-xs sm:flex-none sm:px-2 sm:text-sm">Connections</TabsTrigger><TabsTrigger value="budget" className="flex-1 px-1.5 text-xs sm:flex-none sm:px-2 sm:text-sm">Budget<span className="hidden sm:inline">&nbsp;&amp; usage</span></TabsTrigger><TabsTrigger value="drafting" className="flex-1 px-1.5 text-xs sm:flex-none sm:px-2 sm:text-sm">Drafting</TabsTrigger><TabsTrigger value="workspace" className="flex-1 px-1.5 text-xs sm:flex-none sm:px-2 sm:text-sm">Workspace</TabsTrigger></TabsList>

      <TabsContent value="connections" className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{settings.hosting==='cloudflare'?'Set the provider and model in Cloudflare runtime variables, and the API key as a runtime Secret. Keys are never shown here.':'Keys are read from the server environment and never shown here. Update your local .env file and restart.'}</p>
        <Card className="py-0"><ItemGroup className="gap-0">{services.map((service,index)=><React.Fragment key={service.id}>
          <Item className="p-4">
            <ItemMedia variant="icon"><KeyRound className="text-muted-foreground"/></ItemMedia>
            <ItemContent className="min-w-52"><ItemTitle className="gap-2">{service.name}{service.active&&<Badge variant="secondary">Selected for drafts</Badge>}</ItemTitle><ItemDescription>{service.description}</ItemDescription>{(envFor[service.id]||service.env)&&<ItemDescription className="font-mono text-xs">{service.active&&settings.ai_provider_managed?'AI_PROVIDER + AI_MODEL + AI_API_KEY':service.env==='GEMINI_API_KEY'&&settings.ai_provider==='gemini'&&settings.ai_provider_managed?'AI_API_KEY':envFor[service.id]||service.env}</ItemDescription>}</ItemContent>
            <ItemActions>{service.docs&&<Button variant="ghost" size="sm" render={<a href={service.docs} target="_blank" rel="noopener noreferrer"/>}>Docs<ExternalLink/></Button>}{service.ok?<Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700"><CircleCheck/>Configured</Badge>:<Badge variant="outline" className="text-muted-foreground"><CircleDashed/>Not set</Badge>}</ItemActions>
          </Item>{index<services.length-1&&<ItemSeparator/>}
        </React.Fragment>)}</ItemGroup></Card>
      </TabsContent>

      <TabsContent value="budget" className="flex flex-col gap-6">
        <Card className="flex flex-col gap-2 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">Treg research spending</p><span className="text-sm tabular-nums text-muted-foreground">{money(used)} / {money(budget)}</span></div><Progress value={budget?Math.min(100,used/budget*100):0} className="h-1.5"/><p className="text-xs text-muted-foreground">Includes {money(settings.reserved_micro)} reserved for requests with an uncertain outcome.</p></Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{[['Spent',money(settings.spent_micro)],['AI input tokens',(settings.input_tokens||0).toLocaleString()],['AI output tokens',(settings.output_tokens||0).toLocaleString()]].map(([label,value])=><Card key={label} className="gap-1 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold tabular-nums">{value}</p></Card>)}</div>
        <Field className="max-w-sm"><FieldLabel htmlFor="budget">Total research budget (USD)</FieldLabel><Input id="budget" type="number" min="0" step="0.01" value={form.budget} onChange={event=>set({budget:event.target.value})}/><FieldDescription>A lifetime ceiling for this local database. AI provider billing is separate.</FieldDescription></Field>
      </TabsContent>

      <TabsContent value="drafting"><FieldGroup>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2"><Field><FieldLabel htmlFor="provider">AI provider for drafts</FieldLabel>{settings.ai_provider_managed?<Input id="provider" readOnly value={(settings.ai_providers||[]).find(provider=>provider.id===form.ai_provider)?.name||form.ai_provider}/>:<Dropdown id="provider" className="w-full" value={form.ai_provider} onChange={value=>set({ai_provider:value})} options={(settings.ai_providers||[]).map(provider=>({value:provider.id,label:`${provider.name}${provider.configured?'':' (setup required)'}`}))}/>}<FieldDescription>{settings.ai_provider_managed?'Managed by AI_PROVIDER in Cloudflare. Change the provider and model there.':'Only the selected provider is called. Existing drafts keep their original model.'}</FieldDescription></Field></div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field><FieldLabel htmlFor="product">Product or service</FieldLabel><Input id="product" value={form.brief.product||''} onChange={event=>setBrief('product',event.target.value)}/></Field>
          <Field><FieldLabel htmlFor="sender">Your name / sign-off</FieldLabel><Input id="sender" value={form.brief.sender||''} onChange={event=>setBrief('sender',event.target.value)}/></Field>
        </div>
        <Field><FieldLabel htmlFor="value">Value proposition</FieldLabel><Textarea id="value" value={form.brief.value_proposition||''} onChange={event=>setBrief('value_proposition',event.target.value)}/><FieldDescription>Describe what you actually offer. Avoid unsupported performance claims.</FieldDescription></Field>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field><FieldLabel htmlFor="tone">Tone</FieldLabel><Dropdown id="tone" className="w-full" value={form.brief.tone||'Professional'} onChange={value=>setBrief('tone',value)} options={['Professional','Friendly','Direct','Warm','Concise']}/></Field>
          <Field><FieldLabel htmlFor="cta">Call to action</FieldLabel><Input id="cta" value={form.brief.cta||''} placeholder="Would a 15-minute conversation be useful?" onChange={event=>setBrief('cta',event.target.value)}/></Field>
        </div>
        <div className="rounded-lg border p-4"><FieldSet><FieldLegend variant="label" className="mb-3">Gemini Decision 1 qualification</FieldLegend>
          <Field orientation="horizontal"><Switch id="qualify" checked={!!form.policy.enabled} onCheckedChange={value=>setPolicy('enabled',value)}/><FieldLabel htmlFor="qualify" className="font-normal">Score audience fit before paid email enrichment</FieldLabel></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{[['min_match_probability','Min. match probability'],['min_fit_score','Min. fit score (0–3)'],['min_confidence','Min. confidence']].map(([key,label])=><Field key={key}><FieldLabel htmlFor={key}>{label}</FieldLabel><Input id={key} type="number" step="0.05" value={form.policy[key]??''} onChange={event=>setPolicy(key,event.target.value)} disabled={!form.policy.enabled}/></Field>)}</div>
        </FieldSet></div>
      </FieldGroup></TabsContent>

      <TabsContent value="workspace" className="flex flex-col gap-4">
        <Card className="py-0"><ItemGroup className="gap-0">
          <Item className="p-4"><ItemMedia variant="icon">{settings.mode==='demo'?<FlaskConical/>:<Radio/>}</ItemMedia><ItemContent><ItemTitle>{settings.mode==='demo'?'Labelled demo mode':'Live research'}</ItemTitle><ItemDescription>Demo makes no API calls and uses fictional people at .example domains. Lists keep the mode they were created in.</ItemDescription></ItemContent><ItemActions><Button variant="outline" size="sm" onClick={()=>setMode(settings.mode==='demo'?'live':'demo')}>{settings.mode==='demo'?'Switch to live':'Switch to demo'}</Button></ItemActions></Item>
          <ItemSeparator/>
          <Item className="p-4"><ItemMedia variant="icon"><Database/></ItemMedia><ItemContent><ItemTitle>Email lookup cache</ItemTitle><ItemDescription>{cache?`${cache.entries} fresh entries · ${cache.cache_hits} reused lookups · keeps results ${Math.round(cache.ttl_seconds/60)} min, misses ${Math.round(cache.miss_ttl_seconds/60)} min`:'Loading…'}</ItemDescription></ItemContent><ItemActions><Button variant="outline" size="sm" onClick={clearCache}><Trash2/>Clear</Button></ItemActions></Item>
        </ItemGroup></Card>
      </TabsContent>
    </Tabs></CardContent>
    <CardFooter className="justify-end gap-2 border-t bg-muted/30 py-4"><Button onClick={save} disabled={saving}>{saving?<Spinner/>:<Save/>}Save settings</Button></CardFooter>
  </Card>;
}
