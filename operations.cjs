'use strict';
const {randomUUID:id,createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const {date}=require('./sources.cjs');
const {csvRows,dirs}=require('./records.js');
const studio=require('./studio.js');

// A source is a business input, not four separate jobs for the owner to assign.
function candidates(db,view,ledger){
 const seen=new Set(db.factories.map(t=>t.signal).filter(Boolean));
 const linked=(key,value)=>db.factories.some(t=>t[key]===value);
 const sources=[];
 const add=s=>{if(!seen.has(s.signal)){sources.push(s);seen.add(s.signal)}};
 for(const p of db.projects){
  if(!['待启动','进行中','待验收'].includes(p.stage)||linked('projectId',p.id))continue;
  const op=db.opportunities.find(o=>o.id===p.opportunityId);
  add({signal:'project:'+p.id,origin:'项目',title:p.name,detail:[p.summary,p.next,op?.offer,op?.pain].filter(Boolean).join('\n')||p.name,projectId:p.id,opportunityId:p.opportunityId});
 }
 for(const o of db.opportunities){
  if(['关闭','已交付','项目中'].includes(o.stage)||linked('opportunityId',o.id)||db.projects.some(p=>p.opportunityId===o.id))continue;
  add({signal:'op:'+o.id,origin:'商机',title:o.name,detail:[o.pain,o.evidence,o.offer,o.next].filter(Boolean).join('\n')||o.name,opportunityId:o.id,url:o.url});
 }
 let records=ledger.records;
 try{records=records.concat(csvRows(ledger.csv||'',[]))}catch{/* The ledger UI reports malformed CSV separately. */}
 for(const r of records){
  if(r.stage===5||r.projectId||!r.note?.trim()||r.day<date(-29)||r.day>date()||r.bidId)continue;
  add({signal:'note:'+r.id+':'+createHash('sha256').update(r.note).digest('hex'),origin:'访谈记录',title:dirs[r.dir]+' · '+r.day,detail:r.note,kind:1});
 }
 if(view.running||!view.updated)return sources;
 const sampled=origin=>db.factories.some(t=>t.origin===origin&&t.sampleDay===date());
 const valid=url=>/^https?:\/\//i.test(url)&&url.length<=2000&&!seen.has(url)&&!db.opportunities.some(o=>o.url===url);
 if(!sampled('公开需求')){
  const r=view.bids.find(b=>b.score>=65&&b.checked&&b.tags?.length&&!b.noSub&&!b.large&&!b.expired&&!b.reference&&b.mark!=='hide'&&b.published>=date(-29)&&b.published<=date()&&b.seen===date()&&!/数字人社/.test(b.title)&&!records.some(x=>x.bidId===b.id)&&valid(b.url));
  if(r)add({signal:r.url,url:r.url,bidId:r.id,origin:'公开需求',title:r.title,detail:[r.title,r.scope,r.action].filter(Boolean).join('\n'),published:r.published,deadline:r.time,topic:dirs[r.tags[0].i]});
 }
 if(!sampled('竞品动态')){
  const latest=view.products.map(p=>({p,r:p.releases[0]})).filter(({r})=>r&&r.published>=date(-13)&&r.published<=date()&&valid(r.url)).sort((a,b)=>b.r.published.localeCompare(a.r.published))[0];
  if(latest){const {p,r}=latest;add({signal:r.url,url:r.url,origin:'竞品动态',title:p.name+' · '+p.focus,detail:`${p.name} ${r.title} · ${r.published}\n${r.note||''}`,published:r.published,topic:p.focus,idea:p.idea,kind:0})}
 }
 return sources;
}

function plan(s){
 const text=s.title+'\n'+s.detail;
 const cases=[
  [/去重|重复录入|数据清洗|数据治理|标准化/, '数据清洗','同一条记录是否反复录入？','批量去重','粘贴多行样本，检查重复项和空行。','保留首次出现的记录，核对清洗前后的行数。'],
  [/报价|核价|毛利|工时成本/, '报价核算','人工报价是否漏算了工时或直接成本？','报价计算','输入工时、费率、直接成本和加价率。','用一笔已有订单交叉核对计算结果。'],
  [/客服|售后|工单|退款/, '客户跟进','转人工时是否需要客户重复描述问题？','跟进清单','登记问题、历史沟通和处理责任人。','抽查一次转交，确认接手人能直接处理。'],
  [/知识库|检索|合同|引用/, '资料核对','查到的结论能否追溯到具体原文？','跟进清单','选三条常见问题，记录答案和原文位置。','由另一人核对页码、数字和单位。'],
  [/广告|投放|曝光/, '广告复盘','点击是否真正带来有效咨询？','跟进清单','按活动核对花费、曝光、点击和线索。','对比相同周期的单条线索成本。'],
  [/部署|内网|模型运行/, '本地部署验证','现有机器能否在可接受的时间内响应？','跟进清单','用脱敏样本记录机器配置、耗时和错误。','用同一批样本复测并对比结果。']
 ];
 const [,topic,question,tool,step,check]=cases.find(([re])=>re.test(text))||[null,s.topic||'流程优化','哪一步最耗时，能否用一次小试验验证改善？','跟进清单','选一件真实任务，记录现有步骤和耗时。','用同一份样本再试一次，对照耗时和遗漏。'];
 return {topic,question,tool,step,check,idea:s.idea||step};
}

// Prepare the complete package in memory. The caller commits it in one workspace revision.
function prepare(db,s,types,existing){
 const now=new Date().toISOString();
 const text=s.detail.trim().slice(0,6000),title=s.title.trim().slice(0,160);
 const kind=s.kind??(/^[^,，\n]+[,，]\s*\d+(?:\.\d+)?[,，]\s*\d+[,，]\s*\d+[,，]\s*\d+\s*$/m.test(text)?2:/评论|评价|反馈/.test(text)?1:3);
 const p=plan({...s,title,detail:kind===2?'广告投放\n'+text:text});
 const shared={title,createdAt:now,updatedAt:now,artifactUrl:s.url||'',opportunityId:s.opportunityId||'',projectId:s.projectId||'',status:'待反馈'};
 const root=existing||{...shared,id:id(),factory:'data',kind:types.data[kind],signal:s.signal,detail:text};
 const analysis=studio.draft({factory:'data',kind:root.kind,detail:text});
 if(kind===2&&analysis.startsWith('每行按'))throw Error('广告数据格式不正确');
 const recommendation=`${p.topic} · ${p.question}`;
 Object.assign(root,{origin:s.origin,sampleDay:date(),published:s.published,deadline:s.deadline,bidId:s.bidId,runId:root.id,updatedAt:now,status:'待反馈',recommendation,output:`${recommendation}\n${p.idea}\n\n${analysis}`});
 const page={...shared,id:id(),runId:root.id,parentId:root.id,factory:'design',kind:types.design[0],tool:'靛蓝',detail:root.output,output:`${p.topic}试用\n${p.question}\n${p.idea}\n申请试用`};
 const app={...shared,id:id(),runId:root.id,parentId:page.id,factory:'software',kind:types.software[0],tool:p.tool,detail:page.output,steps:[p.question,p.step,p.check]};
 app.output=studio.draft(app)+'\n'+p.check;
 const post={...shared,id:id(),runId:root.id,parentId:app.id,factory:'content',kind:types.content[0],status:'待反馈',detail:app.output};
 post.output=`${p.topic}：${p.question}\n\n先做一个小实验：${p.step}\n${p.check}\n\n你现在怎么做？欢迎分享最费时间的一步。\n\n剪辑脚本\n00–05 秒：${p.question}\n05–25 秒：演示${app.tool}。${p.step}\n25–35 秒：${p.check}`;
 root.childId=page.id;page.childId=app.id;app.childId=post.id;
 db.factories.unshift(post,app,page);if(!existing)db.factories.unshift(root);
 db.events.unshift({id:id(),kind:'成果待审',opportunityId:root.opportunityId,at:now,text:title});
 return root;
}
// Persist local, runnable drafts. The manifest is written last, so an interrupted export is retried.
function exportResults(dir,db){
 const groups=new Map();
 for(const t of db.factories){
  if(!t.runId||!/^[-a-f0-9]{36}$/i.test(t.runId))continue;
  if(!groups.has(t.runId))groups.set(t.runId,{});
  groups.get(t.runId)[t.factory]=t;
 }
 for(const [key,files] of groups){
  const {data,design,software,content}=files;
  if(!data||!design||!software||!content)continue;
  const folder=path.join(dir,'outputs',key),manifest=path.join(folder,'index.json');
  const version=JSON.stringify({title:data.title,source:data.artifactUrl,updated:[data,design,software,content].map(t=>t.updatedAt)});
  if(fs.existsSync(manifest)&&fs.readFileSync(manifest,'utf8')===version)continue;
  fs.mkdirSync(folder,{recursive:true});
  const put=(name,value)=>{const file=path.join(folder,name);fs.writeFileSync(file+'.tmp',value);fs.renameSync(file+'.tmp',file)};
  put('研究.md',[data.title,data.artifactUrl,data.output,data.detail].join('\n\n'));
  put('原型.html',studio.build(design).html);
  put('工具.html',studio.build(software).html);
  put('获客草稿.md',content.output);
  put('index.json',version);
 }
}
function parseReview(reply){
 try{
  const fields=JSON.parse(reply.trim().replace(/^```(?:json)?\s*|\s*```$/g,''));
  for(const [key,max] of Object.entries({headline:65,hypothesis:140,test:220,copy:2000,script:1800})){
   const v=fields[key];if(typeof v!=='string'||!v.trim()||v.length>max)return;
   fields[key]=['copy','script'].includes(key)?v.trim():v.trim().replace(/\s+/g,' ');
  }
  return fields;
 }catch{return}
}
module.exports={prepare,candidates,exportResults,parseReview};