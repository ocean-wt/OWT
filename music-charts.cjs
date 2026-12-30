'use strict';
const {date,stamp}=require('./sources.cjs');
const sodaID='7036274230471712007';
const charts={
 qq:{name:'QQ 音乐热歌榜',url:'https://y.qq.com/n/ryqq/toplist/26',topId:26},
 soda:{name:'汽水音乐热歌榜',url:'https://www.qishui.com/'},
 dy:{name:'抖音热门 BGM',url:'https://open.douyin.com/'},
 dyRef:{name:'抖音热歌榜 · QQ 音乐',url:'https://y.qq.com/n/ryqq/toplist/60',topId:60,reference:true},
 net:{name:'网易云热歌榜',url:'https://music.163.com/discover/toplist?id=3778678'},
 cn:{name:'Apple Music 中国区',url:'https://rss.marketingtools.apple.com/api/v2/cn/music/most-played/50/songs.json'}
};
const keys=Object.keys(charts);
const {research,history}=require('./music-research.cjs');
function check(v){if(!v)throw Error('榜单格式异常')}
function clean(value){
 check(typeof value==='string'&&value.trim()&&value.length<=300);
 return value.trim();
}
function unique(rows){
 const seen=new Set(),result=[];
 for(const row of rows){
  check(row.id&&(typeof row.id==='string'||Number.isSafeInteger(row.id)));
  const id=String(row.id);
  if(seen.has(id))continue;
  seen.add(id);
  result.push({...row,id,title:clean(row.title),artist:row.artist?clean(row.artist):''});
 }
 return result;
}
async function body(request,url,options={}){
 const r=await request(url,{...options,signal:AbortSignal.timeout(11000),redirect:'error'});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.text();
}
function ranked(list){
 check(Array.isArray(list));
 list.sort((a,b)=>a.rank-b.rank);
 check(list.every((x,i)=>Number(x.rank)===i+1));
 return list;
}
function prior(rank,up,delta){
 const n=Number(delta);
 if(up&&Number.isSafeInteger(n)&&n>0&&n<10000)return Number(rank)+n;
}
async function qq(request,topid){
 const data={detail:{module:'musicToplist.ToplistInfoServer',method:'GetDetail',param:{topid,offset:0,num:100}}};
 const url='https://u.y.qq.com/cgi-bin/musicu.fcg?data='+encodeURIComponent(JSON.stringify(data));
 const res=JSON.parse(await body(request,url)),d=res.detail?.data?.data;
 check(res.code===0&&res.detail.code===0&&d.topId===topid&&d.title===(topid===26?'热歌榜':'抖音热歌榜'));
 return {published:d.updateTime,rows:ranked(d.song).map(t=>({id:t.songId,title:t.title,artist:t.singerName,previous:prior(t.rank,t.rankType===1,t.rankValue)}))};
}
async function soda(request){
 const {chart}=JSON.parse(await body(request,'https://api.qishui.com/luna/pc/charts/'+sodaID));
 check(chart.id===sodaID&&chart.title==='热歌榜');
 return {published:date(0,Number(chart.release_time)*1000),rows:chart.track_ranks.map(({track,rank},i)=>{
  check(!rank?.track_id||rank.track_id===track.id);
  return {id:track.id,title:track.name,previous:prior(i+1,rank?.rank_type==='up',rank?.rank_delta),artist:track.artists?.map(a=>a.name).join(' / ')};
 })};
}
const configured=env=>!!(env.OWT_DOUYIN_CLIENT_KEY&&env.OWT_DOUYIN_CLIENT_SECRET);
async function douyin(request,env){
 const payload={client_key:env.OWT_DOUYIN_CLIENT_KEY,client_secret:env.OWT_DOUYIN_CLIENT_SECRET,grant_type:'client_credential'};
 const auth=JSON.parse(await body(request,'https://open.douyin.com/oauth/client_token/',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
 }));
 const token=auth.data?.access_token;
 if(!token||auth.data.error_code)throw Error('请核对抖音应用授权');
 const {data}=JSON.parse(await body(request,'https://open.douyin.com/data/extern/billboard/music/hot/',{headers:{'access-token':token}}));
 if(data?.error_code)throw Error('请核对抖音榜单权限');
 return {rows:ranked(data.list).map(t=>{
  const uses=Number(t.use_count);
  check(t.use_count!=null&&Number.isSafeInteger(uses)&&uses>=0);
  return {id:t.share_url?.match(/\/music\/[^/?]*?(\d{10,})/)?.[1]||JSON.stringify([t.title,t.author]),title:t.title,artist:t.author,uses};
 })};
}
async function collect(k,request,env){
 const source=charts[k];
 if(source.topId)return qq(request,source.topId);
 if(k==='soda')return soda(request);
 if(k==='dy')return douyin(request,env);
 const raw=await body(request,source.url);
 if(k==='net')return {rows:[...raw.matchAll(/<a href="\/song\?id=(\d+)">([^<]+)<\/a>/g)].map(m=>({id:m[1],title:m[2]}))};
 return {rows:JSON.parse(raw).feed.results.map(x=>({id:x.id,title:x.name,artist:x.artistName,genre:x.genres.find(g=>g.name!=='音乐')?.name||'其他'}))};
}
function active(m,k){
 const chart=m[k];
 return !!chart?.rows?.length&&!chart.failed&&!chart.blocked&&chart.at?.slice(0,10)===date();
}
function summarize(m){
 const sources=keys.filter(k=>!charts[k].reference&&active(m,k)).map(key=>({key,name:charts[key].name,chart:m[key]}));
 Object.assign(m,research(sources),{summaryDay:date(),researchVersion:1});
 return m;
}
function pending(m,env=process.env){
 return keys.filter(k=>{
  const c=m[k];
  if(c?.manual&&active(m,k))return false;
  if(k==='dy'&&!configured(env))return !c?.blocked;
  if(!c||c.blocked)return true;
  return c.failed&&(!c.attempt||Date.now()-Date.parse(c.attempt.replace(' ','T')+':00+08:00')>=3600000);
 });
}
async function market(previous={},request=fetch,env=process.env,selected=keys){
 const next={...previous,attempt:stamp(),day:date()};
 await Promise.all(selected.map(async k=>{
  const last=previous[k],attempt=next.attempt;
  if(last?.manual&&active(previous,k))return;
  if(k==='dy'&&!configured(env)){
   next[k]={...last,attempt,blocked:true,failed:false};
   return;
  }
  try{
   const {rows,published}=await collect(k,request,env);
   const list=unique(rows.slice(0,k==='cn'?50:100));
   check(list.length>=10);
   if(published!==undefined){
    check(/^\d{4}-\d{2}-\d{2}$/.test(published));
    if(published<date(charts[k].reference?-8:-2)||published>date())throw Error('榜期异常');
   }
   next[k]={at:stamp(),attempt,published,rows:list,history:history(last,next.day)};
  }catch(e){
   const reason=/^(HTTP \d{3}|榜期异常|榜单格式异常|请核对抖音应用授权|请核对抖音榜单权限)$/.test(e.message)?e.message:'更新失败';
   next[k]={...last,attempt,failed:true,blocked:false,reason};
  }
 }));
 return summarize(next);
}
function importList(m,key,rows){
 if(!['soda','dy','qq'].includes(key)||!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('请选择榜单并导入 1–100 首歌曲');
 let list;
 try{
  list=unique(rows.map(({title,artist,rank},i)=>{
   check(rank===i+1);
   const name=clean(title),author=artist?clean(artist):'';
   return {id:JSON.stringify([name,author]),title:name,artist:author};
  }));
  check(list.length===rows.length);
 }catch{throw Error('检查空歌名、重复歌曲、超长字段或不连续的名次')}
 m[key]={at:stamp(),manual:true,rows:list,history:history(m[key],date())};
 return summarize(m);
}
function current(m){
 if(m.researchVersion===1&&m.summaryDay===date()||!m.day&&!m.summaryDay)return m;
 return summarize({...m});
}
function summary(m){
 const {attempt,day,themes,sample,summaryDay,shared,rising,sourceCount}=current(m);
 return {attempt,day,themes,sample,summaryDay,shared,rising,sourceCount,charts:keys.map(key=>{
  const {url,name,reference}=charts[key],c=m[key]||{};
  return {key,name,url,reference,at:c.at,published:c.published,manual:c.manual,failed:c.failed,blocked:c.blocked,reason:c.reason,
   cached:!!c.rows&&!active(m,key),count:c.rows?.length||0,top:c.rows?.slice(0,5)||[]};
 })};
}
function list(m,key){
 if(!Object.hasOwn(charts,key))throw Error('未知榜单');
 return m[key]?.rows||[];
}
module.exports={market,pending,summary,list,importList,current,active};
