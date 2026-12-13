import { resources as casesAndProfiles, questionsForSearch } from '../data/investigation-discovery';
import type { APIRoute } from 'astro';
import { referenceDocuments } from '../lib/referenceDocuments.mjs';
import { resourceGroups } from '../lib/navigation';
export const GET:APIRoute=async()=>{
 const resources=resourceGroups.flatMap(group=>group.resources.map(item=>({title:item.title,url:item.url,category:group.title,text:`${item.title} ${item.description}`})));
 const documents=(await referenceDocuments()).map((doc:{title:string,path:string,historical:boolean,text:string})=>({title:doc.title,url:doc.path,category:doc.historical?'Historical reference document':'Reference document',text:doc.text}));
 return new Response(JSON.stringify([...casesAndProfiles, ...questionsForSearch.map(({id,title,category,url,text})=>({id,title,category,url,text})), ...resources,...documents]),{headers:{'Content-Type':'application/json; charset=utf-8'}});
};
