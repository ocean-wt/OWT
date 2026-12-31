'use strict';
const fs=require('node:fs'),path=require('node:path');
const {stamp,date}=require('./sources.cjs');
const {save}=require('./music-files.cjs');
const {csvRows}=require('./records.js');
const jobs={
 charts:['音乐榜单','#music/market'],lyrics:['每日词稿','#music'],sample:['电子样歌','#music/export'],
 gigs:['兼职与社区活动','#research'],market:['招标与竞品采集','#bids'],brief:['每日简报','#brief'],work:['经营机会整理','#workspace']
};
function create(dir){
 const file=path.join(dir,'automation.json');
 const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{paused:{},history:[]};
 const active=new Set();
 let warning='';
 function persist(){
  try{save(file,JSON.stringify(data));warning=''}
  catch{warning='运行记录未写入，请检查数据卷和磁盘空间'}
 }
 function paused(key){return data.paused[key]===true}
 function pause(key,value){
  const was=paused(key);
  data.paused[key]=value;persist();
  if(warning){data.paused[key]=was;throw Error(warning)}
 }
 // One final record per attempt, even across a server restart.
 for(const e of data.history)if(e.status==='running')Object.assign(e,{status:'error',result:'服务重启，未记录完成'});
 function start(key){
  const row={key,at:stamp(),status:'running',result:'执行中'};
  active.add(key);
  data.history.unshift(row);
  data.history=data.history.filter(e=>e.status==='running'||e.at.slice(0,10)>=date(-29)).slice(0,500);
  persist();
  return (result,status='done',reason='')=>{
   active.delete(key);
   Object.assign(row,{at:stamp(),result,status,reason});
   persist();
  };
 }
 function history(key){return data.history.filter(r=>(!key||r.key===key)&&r.at.slice(0,10)>=date(-29)).slice(0,60)}
 function view(m,i,work,ledger){
  const now=stamp(),today=date(),morning=today+' 09:00',daily=m.tracks.filter(t=>t.daily);
  const created=daily.find(t=>t.daily.day===today),song=created||daily.find(t=>!t.archived);
  const sample=song?.sample,hasSong=!!created||m.planned===today;
  const monday=date(-((new Date(today).getUTCDay()+6)%7));
  const excluded=[];let records=ledger.records;
  try{records=records.concat(csvRows(ledger.csv||'',excluded))}catch{excluded.push('CSV')}
  const week=records.filter(r=>r.day>=monday&&r.day<=today);
  const net=week.reduce((n,r)=>n+Math.round(r.cash*100)+Math.round(r.again*100)-Math.round(r.refund*100)-Math.round(r.cost*100),0);
  const totals=work.factories.filter(t=>t.id===t.runId&&t.sampleDay===today&&t.origin!=='经营目标');
  const charts=m.market.charts.filter(c=>!c.blocked);
  const checked=charts.filter(c=>c.at?.startsWith(today)&&!c.failed);
  const g=i.gigs,personal=g.rows.filter(r=>!r.stale&&!r.expired&&r.change&&!['已结束','不参与'].includes(r.record?.phase));
  const tasks=Object.entries(jobs).map(([key,[label,route]])=>{
   const previous=data.history.find(x=>x.key===key);
   const disabled=key==='lyrics'?!m.enabled:key==='sample'?!m.autoPreview:paused(key);
   let at=previous?.at||'',result='',reason='',status='',busy=active.has(key),next=now<morning?morning:date(1)+' 09:00';
   if(key==='charts'){
    at=m.market.attempt||at;busy||=m.refreshing;
    result=checked.length+' / '+charts.length+' 个榜单';
    reason=m.market.charts.filter(c=>c.blocked||c.failed).map(c=>c.name+' · '+(c.blocked?'待授权':c.reason||'读取失败')).join('，');
    if(charts.some(c=>c.failed)){
     status=checked.length?'partial':'error';
     const retry=m.retry;
     if(retry&&retry<next)next=retry<=now?'下次分钟检查':retry;
    }
   }else if(key==='lyrics'){
    at=created?.created||previous?.at||daily[0]?.created||m.planned||'';
    if(hasSong){result=created?created.title:'今日已建稿';status='done'}
    else if(m.error&&now>=morning){status='error';reason=m.error}
    if(!hasSong&&status!=='error')status='waiting';
    if(created)route='#music/'+created.id;
    if(!hasSong&&now>=morning)next='下次分钟检查';
   }else if(key==='sample'){
    if(song)route='#music/'+song.id;
    next='随下次建稿';
    if(!m.enabled)next='等待恢复建稿';
    if(sample){
     if(sample.state==='ready'&&m.exports&&!m.exports.has(sample.key)){
      status='error';reason='样歌文件未找到，请重新制作';
     }
     if(sample.at)at=sample.at;
     busy||=sample.state==='queued'&&!song.archived&&!song.approval&&!song.external;
     if(sample.state==='ready'&&!status){result=song.title;status='done'}
     if(sample.state==='failed'){status='error';reason=sample.message}
    }
   }else if(key==='gigs'||key==='market'){
    const source=key==='gigs'?g:i;
    at=(key==='gigs'?g.checked:i.updated)||at;busy||=source.running;
    const bad=source.sources.filter(s=>s.failed||s.error);
    reason=source.error||bad.map(s=>s.name+' · '+(s.error||s.note)).join('，');
    if(key==='market'&&i.detailErrors)reason+=(reason?'，':'')+i.detailErrors+' 条公告详情读取失败';
    if(reason)status=source.error||bad.length===source.sources.length?'error':'partial';
    result=key==='gigs'?personal.length+' 条变化':(source.sources.length-bad.length)+' / '+source.sources.length+' 个来源';
    if(busy&&source.progress)result=source.progress;
    if(now>=morning&&(!at||at<morning))next='下次分钟检查';
   }else if(key==='brief'){
    at=i.brief?.generated||at;result=i.brief?'已生成简报':'';
    next=paused('market')?'等待恢复采集':'市场采集后';
   }else{
    at=work.at||at;result=totals.length+' 条新机会';reason=work.error;
    if(reason)status='error';
    next='每分钟';
   }
   if(previous?.status==='error'&&previous.at>=at){
    at=previous.at;status='error';reason=previous.reason||previous.result;
   }
   if(!at.startsWith(today)&&!(key==='lyrics'&&hasSong)&&!(key==='sample'&&created&&sample)){
    status='waiting';result='';reason='';
   }
   if(!status)status=at?'done':'waiting';
   if(key==='gigs'&&status==='done')reason=g.sources.filter(s=>s.note?.includes('本人核实')).map(s=>s.name+' · '+s.note).join('，');
   if(key==='sample'&&(!created||!sample)&&!busy){status='waiting';result=created?'尚未制作':'等待新稿'}
   if(busy){at=previous?.status==='running'?previous.at:at;status='running';if(!i.progress||key!=='market')result='执行中';reason=''}
   else if(disabled){status='paused';next='已暂停'}
   if(status==='error'&&!result)result='查看原因';
   if(disabled&&!result)result='—';
   const blocked=key==='lyrics'&&hasSong?'今日已生成':key==='sample'&&(!created||created.external||created.archived||created.approval)?'暂无可制作词稿':'';
   return {key,label,route,at,result,reason,status,disabled,next,blocked};
  });
  return {today,now,tasks,warning,week:{monday,net,count:week.length,incomplete:!!(excluded.length||ledger.warning)},
   song:song&&{id:song.id,title:song.title,day:song.daily.day,language:song.language,genre:song.genre,archived:song.archived,
    sample:sample?.state==='ready'&&m.exports&&!m.exports.has(sample.key)?'failed':sample?.state,
    preview:!m.exports||m.exports.has(sample?.key)?sample?.key:undefined,external:song.external},
   catalog:{total:m.tracks.length,archived:m.tracks.filter(x=>x.archived).length,planned:m.planned,language:['zh','en','ko'][daily.length%3]},
   added:{drafts:created?1:0,gigs:personal.filter(x=>x.change==='首次发现').length,opportunities:totals.length},
   personal:personal.length,opportunities:totals.length};
 }
 return {view,history,start,pause,paused,active};
}
module.exports={create,jobs};
