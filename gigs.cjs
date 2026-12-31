'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const {date,stamp,readWeb}=require('./sources.cjs');

// Only these public pages are requested. Personal dashboards and application links are never fetched.
const feeds=[
 ['mix','万象 AI 实验室','https://www.mixailab.com/activities'],
 ['contest','千问办公','https://poweroftaste.qwenwork.host/'],
 ['agatha','TalentsAI 作业说明','https://humanlaya.feishu.cn/wiki/JfSdwWKUnimVQOkZsAdc2OoTnQg'],
 ['talent','TalentsAI','https://www.talents-ai.com/jobs'],
 ['baidu','百度众测','https://test.baidu.com/mark/task/index'],
 ['epwk','一品威客','https://task.epwk.com/']
].map(([key,name,url])=>({key,name,url}));
const entry='https://www.talents-ai.com/expert/jobs';
const manual=[
 {name:'火山引擎众测',url:'https://ark.volcengine.com/crowdtest/region:cn-beijing/crowdtest/myprojects/2231?tab=tasks',note:'本人核查代码任务、资质与配额'},
 {name:'TalentsAI 项目大厅',url:entry,note:'本人核查资质、单价与剩余名额'}
];
const phases=['待核实','待申请','已申请','考核中','进行中','待结算','已结束','不参与'];
const digest=s=>createHash('sha256').update(s).digest('hex').slice(0,20);
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;|\u200b/g,' ').replace(/\s+/g,' ').trim();
const relevant=/数据标注|模型评测|模型测评|AI评测|模型训练|长文出题|专家出题|代码众测|代码评测|编程评测|阿加莎|语料标注|数据审核|[Rr]ubrics|Codex/i;
const filmLink='https://yunyinghui.feishu.cn/wiki/JgPywwvKSillWKkW5GhcnuvInjg';
const filmId=digest(filmLink);
const lastFilmDay='2027-01-22';
const defaults={
 agatha:{id:digest(feeds.find(x=>x.key==='agatha').url),title:'阿加莎三期 · 长文出题',kind:'资质待核实',info:'2026-12-30 核过作业说明，单价与名额请在项目大厅确认。',apply:entry},
 contest:{id:filmId,title:'千问办公 × 万象 · AI 短片灵感赛',url:filmLink,kind:'社区活动',until:lastFilmDay,info:'2026-12-30 核过规则 · 积分与实物奖励，投稿前复查。'}
};
function parse(feed,html){
 const {key,url}=feed,items=new Map();
 const body=html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
 const text=clean(body),compact=text.replace(/\s/g,'');
 let note='';
 function add(link,title,kind,info,extra={}){
  const id=digest(link);
  items.set(id,{id,url:link,title:title.slice(0,130),kind,info:info.slice(0,240),...extra});
 }
 if(key==='agatha'){
  const range=compact.match(/合计须在([\d,]+[–—-][\d,]+)字符/);
  if(!compact.includes('阿加莎')||!range)throw Error('说明待核对');
  add(url,'阿加莎三期 · 长文出题','资质待核实',range[1]+' 字符 · 封闭题与客观评分标准。单价、名额需登录确认。',{apply:entry,rule:digest(compact.split('本期收题要求').at(-1))});
 }else if(key==='contest'){
  const end=compact.match(/提交时间\d{4}年\d+月\d+日至(\d{4})年(\d+)月(\d+)日/);
  if(!end||!compact.includes('AI短片灵感赛'))throw Error('赛事日期待核对');
  const until=end[1]+'-'+end[2].padStart(2,'0')+'-'+end[3].padStart(2,'0');
  if(!Number.isFinite(Date.parse(until))||new Date(until).toISOString().slice(0,10)!==until)throw Error('赛事日期待核对');
  add(filmLink,'千问办公 × 万象 · AI 短片灵感赛','社区活动','积分及实物奖励 · 千问办公「创意」制作、录屏、公开发布、官网投稿后社区回填。',{until,apply:url,rule:digest(compact.slice(0,1400)),form:'https://yunyinghui.feishu.cn/share/base/form/shrcnref7xtWEUSMm9MJC1jQZPh'});
 }else{
  let cards=0;
  for(const match of body.matchAll(/<a\b[^>]*?\shref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
   const [,href,inner]=match;
   let u;
   try{u=new URL(href.replace(/&amp;/g,'&'),url)}catch{continue}
   if(u.protocol!=='https:'||u.username||u.password||u.port)continue;
   const label=clean(inner),name=clean(inner.match(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/i)?.[1]||inner);
   if(!name||name.length>160||u.href.length>600)continue;
   if(key==='mix'){
    if(!['www.mixailab.com','yunyinghui.feishu.cn'].includes(u.hostname)||!/<h3\b/i.test(inner))continue;
    cards++;
    if(!/去报名|立即报名|进行中|招募中/.test(label)||/已结束|已截止|线下活动|名额已满/.test(label))continue;
    u.searchParams.delete('from');
    const info=clean(inner.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1]||'');
    add(u.href,name,/大赛活动|共学课程|比赛|挑战赛/.test(label)?'社区活动':relevant.test(label)?'招募待核实':'社区活动',info||'资格及奖励见原文',u.href===filmLink?{until:lastFilmDay}:{});
    continue;
   }
   if(!relevant.test(label.replace(/\s/g,''))||/全职|已结束|已截止|已招满|暂停|历史案例|经典任务|攻略|服务商/.test(label))continue;
   if(key==='epwk'&&!/投标中|报名中|招募中/.test(clean(body.slice(match.index+match[0].length,match.index+match[0].length+1800).split(/<a\b/i,1)[0])))continue;
   if(key==='epwk'&&(u.hostname!=='task.epwk.com'||!/^\/\d+\/?$/.test(u.pathname)))continue;
   if(key==='baidu'&&(u.hostname!=='test.baidu.com'||!/^\/mark\/task\/(detail|view)/.test(u.pathname)))continue;
   if(key==='talent'&&(u.hostname!=='www.talents-ai.com'||!/^\/(?:expert\/)?jobs\/[^/]+/.test(u.pathname)))continue;
   add(u.href,name,'招募待核实','需核实大陆发包方、个人准入、单价与结算。');
  }
  if(key==='mix'&&!cards)throw Error('未识别活动卡片');
  if(key==='epwk'&&!body.includes('task.epwk.com/'))throw Error('未识别任务列表');
  if(!items.size&&['baidu','talent'].includes(key))note='动态列表 · 需本人核实';
 }
 return {items:[...items.values()].slice(0,40),note};
}
function validRecord(v){
 if(!v||!phases.includes(v.phase)||typeof v.title!=='string'||!v.title.trim()||v.title.length>130||
    typeof v.platform!=='string'||!v.platform.trim()||v.platform.length>60)return false;
 const nums=['price','quantity','pass','estimate','hours','cost','submitted','accepted','cash'];
 return nums.every(k=>Number.isFinite(v[k])&&v[k]>=0&&v[k]<=1e7&&Math.abs(v[k]*100-Math.round(v[k]*100))<1e-6)
  &&['quantity','submitted','accepted'].every(k=>Number.isInteger(v[k]))&&v.pass<=100&&v.accepted<=v.submitted;
}
function create(dir,request=readWeb,now=Date.now,runs){
 const file=path.join(dir,'personal.json');
 let data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{sources:{},records:{},rev:0};
 let running=false,lastStart=-Infinity,error='';
 function save(next){
  const temp=file+'.tmp';
  fs.writeFileSync(temp,JSON.stringify(next,null,2));fs.renameSync(temp,file);data=next;
 }
 function view(){
  const today=date(0,now()),rows=new Map(),sources=[];
  for(const feed of feeds){
   const s=data.sources[feed.key]||{};
   sources.push({...feed,success:s.success,note:s.error||s.note||(!s.success?'待检查':'已检查'),failed:!!s.error});
   const fallback=defaults[feed.key];
   const items=s.items||(fallback?[{url:feed.url,apply:feed.url,...fallback}]:[]);
   for(const item of items){
    const stale=!!s.error||s.success?.slice(0,10)!==today;
    const row={...item,platform:feed.name,stale,change:!stale&&item.changed===today?item.change:''};
    if(item.id===filmId&&feed.key==='contest'){
     const other=rows.get(item.id);
     if(other&&!other.stale&&stale){
      other.apply=feed.url;other.info+=' 赛事规则待复核。';continue;
     }
     rows.delete(item.id);
    }
    rows.set(item.id,row);
   }
  }
  for(const [id,r] of Object.entries(data.records)){
   if(!rows.has(id))rows.set(id,{id,title:r.title,platform:r.platform,kind:r.kind,until:r.until,stale:!id.startsWith('user-'),url:r.url});
   rows.get(id).record=r;
  }
  const list=[...rows.values()].map(row=>({...row,expired:!!row.until&&row.until<today}));
  return {sources,manual,rows:list.filter(x=>!x.expired||x.record),phases,rev:data.rev,running,error,checked:data.checked};
 }
 let inFlight;
 function refresh(){
  if(running)return inFlight;
  if(now()-lastStart<60000)return;
  inFlight=collect();
  return inFlight;
 }
 async function collect(){
  const finish=runs?.start('gigs');
  lastStart=now();running=true;error='';
  try{
   const sources={};
   await Promise.all(feeds.map(async feed=>{
    const prev=data.sources[feed.key]||{};
    try{
     const {items,note}=parse(feed,await request(feed.url)),success=stamp(now());
     for(const item of items){
      const old=prev.items?.find(x=>x.id===item.id),fingerprint=digest(JSON.stringify(item));
      item.fingerprint=fingerprint;
      item.changed=old?.fingerprint===fingerprint?old.changed:success.slice(0,10);
      item.change=old?.fingerprint===fingerprint?old.change:old?'规则有变':'首次发现';
     }
     sources[feed.key]={items,note,success};
    }catch(e){
     sources[feed.key]={...prev,error:e.name==='TimeoutError'?'超时 · 待复核':'未能读取 · 待复核'};
    }
   }));
   save({...data,sources,checked:stamp(now())});
  }catch{error='个人任务保存失败，请检查数据目录'}
  finally{
   running=false;
   if(finish){
    const g=view(),bad=g.sources.filter(x=>x.failed);
    finish(error||g.rows.filter(x=>x.change&&!x.stale&&!x.expired).length+' 条变化',error||bad.length===g.sources.length?'error':bad.length?'partial':'done',
     bad.map(x=>x.name+' · '+x.note).join('，'));
   }
  }
 }
 function record(v){
  if(!v||v.rev!==data.rev)return '记录已更新，请刷新';
  const current=v.id?view().rows.find(x=>x.id===v.id):null;
  if(v.id&&!current)return '任务已变动，请重新核对';
  const id=current?.id||'user-'+randomUUID();
  const item={title:current?.title??v.title,platform:current?.platform??v.platform,kind:current?.kind||'自行登记',url:current?.url,until:current?.until,phase:v.phase};
  for(const k of ['price','quantity','pass','estimate','hours','cost','submitted','accepted','cash'])item[k]=v[k];
  if(item.quantity&&item.price&&!item.pass)return '请填写预计通过率，未知可先只记录实际进度';
  if(!validRecord(item))return '请检查任务、金额和数量，通过数不能超过提交数';
  if(item.kind==='社区活动'&&(item.price||item.cash))return '社区积分和奖品不能记作现金';
  if(Object.entries(data.records).some(([k,r])=>k!==id&&r.title.trim()===item.title.trim()&&r.platform.trim()===item.platform.trim()))return '同平台同名任务已登记';
  save({...data,records:{...data.records,[id]:item},rev:data.rev+1});
 }
 function tick(){
  const at=stamp(now()),due=at.slice(0,10)+' 09:00';
  if(!runs?.paused('gigs')&&(!data.checked||(at>=due&&data.checked<due)))void refresh();
 }
 return {view,refresh,tick,record,ready:()=>!running&&now()-lastStart>=60000};
}
module.exports={create,feeds,parse};
