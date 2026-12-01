import {writeFile} from 'node:fs/promises';
const names={search:'Search01Icon',filter:'FilterIcon',mail:'Mail01Icon',download:'Download01Icon',shield:'Shield01Icon',sparkles:'SparklesIcon',menu:'MenuIcon',check:'CheckIcon',arrow:'ArrowRight01Icon',diagonal:'ArrowUpRight01Icon'};
const shapes={};
for(const [key,name] of Object.entries(names)){
  const {default:paths}=await import(`./vendor/node_modules/@hugeicons/core-free-icons/dist/esm/${name}.js`);
  shapes[key]=paths.map(([tag,props])=>`<${tag} ${Object.entries(props).filter(([k])=>k!=='key').map(([k,v])=>`${k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${v}"`).join(' ')} />`).join('');
}
await writeFile('web/landing/icons.js',`/* Hugeicons core-free-icons 4.4.0, stroke-rounded. MIT. See THIRD_PARTY_LICENSES.md. */\nconst paths=${JSON.stringify(shapes,null,2)};\nexport const icon=name=>'<svg class="rl-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">'+(paths[name]||paths.arrow)+'</svg>';\n`);
