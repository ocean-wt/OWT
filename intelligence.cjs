'use strict';
const fs=require('node:fs'),path=require('node:path');
const {date,stamp,peers,keywords,feeds,parse,readWeb,details}=require('./sources.cjs');
const {dirs,csvRows}=require('./records.js');
function score(r,now=stamp()){
 const expired=!!r.time&&r.time<=now;
 const reference=/电力交易|售电公司|购电/.test(r.title)&&!/系统|平台|软件|数据|分析|技术服务/.test(r.title);
 const large=r.budget>=500000||/硬件|服务器|驻场|基础设施|算力中心|一体机|工程施工/.test(r.title);
 const fit=r.tags.length>0;
 const days=(Date.parse(now.slice(0,10))-Date.parse(r.published))/86400000;
 const reasons=[
  [r.scope?'有可核对的采购需求':'采购范围待核实',r.scope?20:0],
  [fit?'命中服务方向':'方向待判断',fit?25:0],
  [r.buyer?'采购主体明确':'采购主体待核实',r.buyer?10:0],
  [r.noSub||r.noJoint?'存在合作限制':r.checked?'已读详情，暂未识别合作限制':'合作限制待核实',r.checked&&!r.noSub&&!r.noJoint?10:0],
  [large?'大额或硬件等重交付项目':r.budget?'预算低于 50 万':'预算待核实',large?0:r.budget?15:5],
  [`发布 ${days} 天`,days<=7?10:days<=14?5:0],
  [expired?'已到公告时间':r.kind==='提交截止'?'提交时间明确且未到期':'提交时间待核实',!expired&&r.kind==='提交截止'?10:0]
 ];
 return {...r,score:expired||reference?0:reasons.reduce((s,x)=>s+x[1],0),reasons,expired,reference,large,
  action:expired?'仅供复盘':reference?'可能为购电需求，仅用于了解售电市场。':r.noSub?'文件限制分包，仅作同类需求研究。':large?'先核对资质、分包限制和现场交付范围。':!r.time||r.kind!=='提交截止'?'先查原文，确认提交时间、报名期限和资质。':'核实资质和报名期限，列出能独立验收的一项交付。'};
}
function write(file,data){
 const tmp=file+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify(data,null,2));
 fs.renameSync(tmp,file);
}
const recent=r=>r.published>=date(-29)&&r.published<=date();
const newest=(a,b)=>b.published.localeCompare(a.published);
const failure=e=>e.name==='TimeoutError'?'请求超时':e.message==='fetch failed'?'网络连接失败':e.message.slice(0,65);
function summary(cache){
 const bids=Object.values(cache.bids).filter(r=>recent(r)||r.mark).map(r=>score(r))
  .sort((a,b)=>b.score-a.score||newest(a,b));
 const news=Object.values(cache.news).filter(recent).sort(newest);
 const products=peers.map(p=>({...p,releases:Object.values(cache.releases[p.name]||{}).sort(newest).slice(0,12)}));
 const counts=dirs.map((name,i)=>{
  const list=bids.filter(r=>recent(r)&&r.tags.some(t=>t.i===i));
  return {name,i,terms:keywords[i],total:list.length,energy:list.filter(r=>r.energy).length,week:list.filter(r=>r.published>=date(-6)).length};
 });
 return {bids,news,products,counts,sources:cache.sources,updated:cache.updated,detailErrors:cache.detailErrors||0};
}
function brief(view,ledger){
 const invalid=[];let rows=[],warning='';
 try{
  const data=ledger();
  rows=data.records.concat(csvRows(data.csv,invalid));
  warning=data.warning||(invalid.length?`跟踪表有 ${invalid.length} 行异常`:'');
 }catch{warning='未能读取真实跟进记录'}
 const follow=rows.filter(r=>r.stage!==5&&r.follow&&r.follow<=date()).sort((a,b)=>a.follow.localeCompare(b.follow));
 const pool=view.bids.filter(r=>recent(r)&&!r.expired&&!r.reference&&!r.noSub&&r.mark!=='hide'&&!rows.some(x=>x.bidId===r.id));
 const failed=view.sources.filter(x=>x.error).map(x=>x.name);
 const top=pool.slice(0,3).map(({title,url,score,action,time,kind})=>({title,url,score,action,time,kind}));
 const releases=view.products.flatMap(p=>p.releases.filter(r=>r.published>=date(-6)).map(r=>({...r,title:p.name+' '+r.title}))).sort(newest).slice(0,5);
 const news=view.news.filter(recent).slice(0,3);
 return {day:date(),generated:stamp(),updated:view.updated,failed,warning,detailErrors:view.detailErrors,
  total:pool.length,energy:pool.filter(r=>r.energy).length,follow:follow.map(({name,follow,next})=>({name,follow,next})),
  top,news,releases,counts:view.counts.map(r=>[r.name,r.total,r.week]),
  plan:follow.length?`先跟进 ${follow[0].name}，${follow[0].next||'确认下一步安排'}。`:top.length?top[0].action:'找一位潜在客户复盘最近一次重复劳动，核实当前成本和付费意愿。'};
}
function create(dir,ledger,request=readWeb,priority=()=>null,runs){
 const file=path.join(dir,'intelligence.json'),archive=path.join(dir,'briefs');
 fs.mkdirSync(archive,{recursive:true});
 const gigs=require('./gigs.cjs').create(dir,request,Date.now,runs);
 let cache=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{bids:{},news:{},releases:{},sources:[]};
 let running=false,progress='',error='',started=0;
 const saveBrief=()=>{
  const finish=runs?.start('brief');
  try{
  const report=brief(summary(cache),ledger),first=priority();
  report.personal=gigs.view().rows.filter(x=>!x.stale&&!x.expired&&x.change&&!['不参与','已结束'].includes(x.record?.phase))
    .map(({title,url,kind,change})=>({title,url,kind,change}));
  if(first)report.plan=[first.name,first.reason,first.action].join(' · ');
  write(path.join(archive,date()+'.json'),report);
  finish?.('已生成简报');
  }catch(e){finish?.('生成失败','error','检查简报目录');throw e}
 };
 function view(day){
  const dates=fs.readdirSync(archive).filter(f=>/^\d{4}-\d\d-\d\d\.json$/.test(f)).map(f=>f.slice(0,10)).sort().reverse();
  const d=dates.includes(day)?day:dates[0];
  return {...summary(cache),gigs:gigs.view(),running,progress,error,dates,brief:d?JSON.parse(fs.readFileSync(path.join(archive,d+'.json'),'utf8')):null};
 }
 function ready(){return !running&&Date.now()-started>=60000}
 async function refresh(){
  if(!ready())return;
  running=true;started=Date.now();error='';
  const finish=runs?.start('market');
  const personal=runs?.paused('gigs')?null:gigs.refresh();
  try{
   const list=feeds(),next=structuredClone(cache);
   next.sources=[];
   let cursor=0;
   async function worker(){
    while(cursor<list.length){
     const feed=list[cursor++],prev=cache.sources.find(s=>s.name===feed.name);
     const status={...feed,success:prev?.success||''};
     next.sources.push(status);
     progress=`正在读取公开来源 ${cursor} / ${list.length}`;
     try{
      const {rows,valid}=parse(feed,await request(feed.url));
      status.valid=valid;status.success=stamp();
      for(const r of rows){
       if(feed.type==='news')next.news[r.url]=r;
       else if(feed.type==='releases')(next.releases[feed.name]??={})[r.url]=r;
       else if(recent(r))next.bids[r.id]={...next.bids[r.id],...r,seen:date()};
      }
     }catch(e){status.error=failure(e)}
     await new Promise(resolve=>setTimeout(resolve,450));
    }
   }
   await Promise.all([worker(),worker()]);
   for(const r of Object.values(next.bids))if(!recent(r)&&!r.mark)delete next.bids[r.id];
   for(const r of Object.values(next.news))if(!recent(r))delete next.news[r.url];
   for(const [name,rel] of Object.entries(next.releases))next.releases[name]=Object.fromEntries(Object.values(rel).sort(newest).slice(0,20).map(r=>[r.url,r]));
   const queue=Object.values(next.bids).filter(r=>recent(r)&&(!r.checked||r.scope===undefined)).sort((a,b)=>score(b).score-score(a).score||newest(a,b)).slice(0,80);
   next.detailErrors=0;
   for(const [i,r] of queue.entries()){
    progress=`正在核对公告详情 ${i+1} / ${queue.length}`;
    try{Object.assign(r,details(await request(r.url)),{checked:date()})}catch{next.detailErrors++}
    await new Promise(resolve=>setTimeout(resolve,350));
   }
   for(const r of Object.values(next.bids))r.mark=cache.bids[r.id]?.mark||'';
   await personal;
   next.updated=stamp();
   write(file,next);cache=next;
   const bad=next.sources.filter(x=>x.error);
   finish?.((next.sources.length-bad.length)+' / '+next.sources.length+' 个来源',bad.length===next.sources.length?'error':bad.length||next.detailErrors?'partial':'done',
    [...bad.map(x=>x.name+' · '+x.error),...(next.detailErrors?[next.detailErrors+' 条详情未读到']:[])].join('，'));
   if(!runs?.paused('brief'))saveBrief();
  }catch(e){if(runs?.active.has('market'))finish?.('采集未完成','error','检查数据目录');error='更新未完成，请检查本地数据目录。';console.error(e.message)}
  finally{running=false;progress=''}
 }
 function mark(id,value){
  if(!Object.hasOwn(cache.bids,id)||!['save','hide',''].includes(value))return false;
  cache.bids[id].mark=value;write(file,cache);return true;
 }
 function tick(){
  gigs.tick();
  const due=stamp()>=date()+' 09:00'&&(!cache.updated||cache.updated<date()+' 09:00');
  if(!runs?.paused('market')&&(!cache.updated||due))void refresh();
 }
 return {view,refresh,mark,saveBrief,tick,gigs,ready};
}
module.exports={create,score,brief};
