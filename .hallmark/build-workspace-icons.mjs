import {writeFile} from 'node:fs/promises';
const names={grid:'DashboardCircleIcon',users:'UsersIcon',send:'SentIcon',inbox:'InboxIcon',settings:'Settings01Icon',arrow:'ArrowUpRight01Icon',right:'ArrowRight01Icon',upload:'Upload01Icon',download:'Download01Icon',plus:'Add01Icon',search:'Search01Icon',chevron:'ArrowRight01Icon',down:'ChevronUpIcon',check:'CheckIcon',x:'Cancel01Icon',shield:'Shield01Icon',globe:'GlobeIcon',clock:'Clock01Icon',mail:'Mail01Icon',file:'File01Icon',pause:'PauseIcon',play:'PlayIcon',logout:'Logout01Icon',sparkles:'SparklesIcon',info:'InformationSquareIcon',menu:'MenuIcon',reply:'ReplyIcon',folder:'Folder01Icon',link:'LinkIcon',more:'MoreIcon'};
const shapes={};
for(const [key,name] of Object.entries(names)){
  const {default:paths}=await import(`./vendor/node_modules/@hugeicons/core-free-icons/dist/esm/${name}.js`);
  shapes[key]=paths.map(([tag,props])=>`<${tag} ${Object.entries(props).filter(([k])=>k!=='key').map(([k,v])=>`${k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${v}"`).join(' ')} />`).join('');
}
await writeFile('web/icons.js',`/* Hugeicons core-free-icons 4.4.0, stroke-rounded. MIT. See THIRD_PARTY_LICENSES.md. */\nconst paths=${JSON.stringify(shapes)};\nexport const icon=name=>'<svg class="icon '+(name==='down'?'icon-down':'')+'" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">'+(paths[name]||paths.grid)+'</svg>';\n`);
