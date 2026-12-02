import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
const server=await createServer({server:{middlewareMode:true},appType:'custom'});
try{
 const {ListsTable}=await server.ssrLoadModule('/src/app/lists-table.jsx');
 const lists=Array.from({length:12},(_,i)=>({id:'list-'+i,name:'Audience '+i,mode:'live',state:'ready',count:10,draft_count:2,created_at:100+i,desired_count:10}));
 const full=renderToStaticMarkup(React.createElement(ListsTable,{lists,navigate:()=>{}}));
 const compact=renderToStaticMarkup(React.createElement(ListsTable,{lists,navigate:()=>{},compact:true}));
 assert.equal((full.match(/class="font-medium hover:underline"/g)||[]).length,10);
 assert.equal((compact.match(/class="font-medium hover:underline"/g)||[]).length,5);
 assert.match(full,/Page 1 of 2/);
 assert.ok(full.indexOf('Audience 11')<full.indexOf('Audience 10'));
 assert.match(full,/Search lists/);
 console.log('PASS: Table 9 renders sorted rows, 10-row pagination and 5-row compact mode.');
}finally{await server.close();}
