// Preserve existing, tested research/drafting controllers while replacing their page shell.
import {parse} from '@babel/parser';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..');
let source=await readFile(resolve(root,'web/app.js'),'utf8');
const ast=parse(source,{sourceType:'module'}).program;
const remove=new Set(['publicPage','shell','newResearch','workspaceAccess','render']);
const edits=[];
for(const node of ast.body){
  if(node.type==='FunctionDeclaration'&&remove.has(node.id?.name))edits.push([node.start,node.end,'']);
  if(node.type==='ImportDeclaration'){
    const path=node.source.value;
    if(path==='./workspace.js')edits.push([node.start,node.end,"\nimport {researchCards} from '../../../web/workspace.js';"]);
    else if(path==='./landing/landing.js')edits.push([node.start,node.end,'']);
    else if(path==='./icons.js')edits.push([node.start,node.end,"\nimport {icon} from '../../../web/icons.js';"]);
  }
}
for(const [start,end,value] of edits.sort((a,b)=>b[0]-a[0]))source=source.slice(0,start)+value+source.slice(end);
source=source.replace("const app=document.querySelector('#app'),modalRoot=document.querySelector('#modal-root');","const modalRoot=document.querySelector('#modal-root');");
source=source.replace("history.pushState(state,'',path);render();window.scrollTo(0,0);","hostNavigate(path,state);");
source=source.replace("const a=event.target.closest('a[href]');","const a=event.target.closest('[data-legacy-root] a[href],#modal-root a[href]');");
source=source.replace("addEventListener('popstate',()=>{dirty=false;render();});",'');
source=source.replace(/\nrender\(\);\s*$/,'\n');
source=source.replaceAll('New research','Research an audience');
source+=`
let hostNavigate=()=>{},hostRefresh=()=>{};
function render(){hostRefresh();}
export function configureLegacy(navigate,refresh){hostNavigate=navigate;hostRefresh=refresh;}
export const request=api;
export const guardedNavigate=navigate;
export const authorize=unlockAction;
export function stageRequirements(data){pendingRequirements=data;}
export function clearLegacyDirty(){dirty=false;}
export function disposeLegacy(){clearTimeout(poll);}
export async function renderLegacy(root,path,settings,lists){
  clearTimeout(poll);closeModal();dirty=false;config=settings;allLists=lists;
  if(path==='/app/review'){if(pendingRequirements)return reviewRequirements(root,pendingRequirements);hostNavigate('/app');return;}
  if(path==='/app/lists')return savedLists(root);
  if(path==='/app/drafts')return savedDrafts(root);
  if(path==='/app/settings')return settingsPage(root);
  if(/^\\/app\\/lists\\/[^/]+\\/drafts$/.test(path))return draftsPage(root,path.split('/')[3]);
  if(/^\\/app\\/lists\\/[^/]+$/.test(path))return listPage(root,path.split('/')[3]);
  root.innerHTML=empty('Page not found','Return to your research.','search','<a href="/app" class="btn primary">Research</a>');
}
`;
await mkdir(resolve(root,'frontend/src/legacy'),{recursive:true});
await writeFile(resolve(root,'frontend/src/legacy/controllers.js'),source);
await writeFile(resolve(root,'frontend/src/legacy/access.js'),await readFile(resolve(root,'web/access.js')));
