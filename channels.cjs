'use strict';
// Only explicitly configured Postiz accounts may be selected by the browser.
const allowed=['threads','bluesky','mastodon','telegram','linkedin','facebook','linkedin-page'];
function list(){
 if(!process.env.OWT_POSTIZ_KEY)return [];
 return (process.env.OWT_POSTIZ_CHANNELS||'').split(',').flatMap(entry=>{
  const [type,id]=entry.trim().split(':');
  return allowed.includes(type)&&/^[\w-]+$/.test(id)?[{type,id}]:[];
 });
}
async function submit({ids,content,mode}){
 const targets=list().filter(t=>Array.isArray(ids)&&ids.includes(t.id));
 if(!targets.length||targets.length!==ids.length||!['draft','now'].includes(mode)||typeof content!=='string'||!content.trim()||content.length>12000)throw Error('请检查账号和成稿');
 const posts=targets.map(({type,id})=>({integration:{id},value:[{content,image:[]}],settings:{__type:type}}));
 try{
  const r=await fetch('https://api.postiz.com/public/v1/posts',{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:process.env.OWT_POSTIZ_KEY,'Content-Type':'application/json'},body:JSON.stringify({type:mode,date:new Date().toISOString(),shortLink:false,tags:[],posts})});
  const data=await r.json();
  if(r.ok&&Array.isArray(data)&&data.length===targets.length&&data.every(x=>x.postId))return {receipts:data.map(x=>x.postId)};
 }catch{}
 throw Error('没有收到完整回执，请先在 Postiz 核对，避免重复提交。');
}
module.exports={list,submit};
