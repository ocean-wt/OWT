'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');

const operations=require('./operations.cjs');
const industries=['不限 / 待判断','软件与互联网','制造业','零售与电商','医疗健康','教育培训','金融与保险','物流与供应链','建筑与地产','专业服务','政府与公共事业','农业与食品','能源与环境','文旅与生活服务','其他'];
const stages=['待评估','已验证','已联系','已访谈','已报价','项目中','已交付','复购','关闭'];
const projectStages=['待启动','进行中','待验收','已交付','暂停'];
const factories=['data','design','software','content'];
const factoryTypes={
 data:['Competitors 竞争对手','Reviews 客户评价','Ads 广告活动','Market gaps 市场空白'],
 design:['落地页','产品原型','品牌视觉','交互式原型'],
 software:['内部工具','重复任务自动化','可用产品'],
 content:['研究洞察','开发教程','案例研究','多平台分发']
};
const factoryStatus=['待开始','进行中','待反馈','已完成'];
const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const id=()=>crypto.randomUUID();
function validDate(v,optional=true){return optional&&v===''||typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v}
function str(v,max=2000){return typeof v==='string'&&v.length<=max}
function create(dir){
 const file=path.join(dir,'workspace.json');
 if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify({rev:0,opportunities:[],projects:[],events:[],factories:[]},null,2));
 const read=()=>{const value=JSON.parse(fs.readFileSync(file,'utf8'));return {...value,factories:value.factories||[]}};
 const write=data=>{const tmp=file+'.'+crypto.randomUUID()+'.tmp';fs.writeFileSync(tmp,JSON.stringify(data,null,2));fs.renameSync(tmp,file)};
 function automate(view,ledger){
  const db=read();
  const sources=operations.candidates(db,view,ledger).slice(0,8);
  if(!sources.length)return;
  for(const source of sources)operations.prepare(db,source,factoryTypes);
  db.rev++;write(db);
 }
 function refine(snapshot,reply,model){
  const db=read(),parts=db.factories.filter(t=>t.runId===snapshot.id);
  const root=parts.find(t=>t.id===snapshot.id),page=parts.find(t=>t.factory==='design'),post=parts.find(t=>t.factory==='content');
  if(!root||root.archived||root.model||root.updatedAt!==snapshot.updatedAt||!page||!post||post.updatedAt!==post.createdAt)return;
  const result=operations.parseReview(reply);if(!result)return;
  const now=new Date().toISOString();
  root.model=model;root.recommendation=result.hypothesis;root.output=result.test+'\n\n'+root.output;root.updatedAt=now;
  page.output=[result.headline,result.hypothesis,result.test,'申请试用'].join('\n');page.updatedAt=now;
  post.output=result.copy+'\n\n剪辑脚本\n'+result.script;post.updatedAt=now;
  db.rev++;write(db);
 }
 function apply(action){
  const d=read();
  if(!action||action.rev!==d.rev)return {status:409,error:'工作区刚刚更新，请刷新后重试'};
  const n={...d,rev:d.rev+1,opportunities:[...d.opportunities],projects:[...d.projects],events:[...d.events],factories:[...d.factories]};
  const event=(opportunityId,kind,text)=>n.events.unshift({id:id(),opportunityId,kind,text,at:new Date().toISOString()});
  const o=action.value;
  if(action.type==='opportunity'&&o&&str(o.name,120)&&o.name.trim()&&industries.includes(o.industry)&&stages.includes(o.stage)&&['source','url','evidence','pain','offer','next'].every(k=>str(o[k]||'',2000))&&validDate(o.follow)&& (o.url===''||/^https?:\/\//i.test(o.url))){
   const i=n.opportunities.findIndex(x=>x.id===o.id),old=i>=0?n.opportunities[i]:null;
   const item={...o,id:old?.id||id(),updatedAt:new Date().toISOString(),createdAt:old?.createdAt||new Date().toISOString()};
   if(i<0)n.opportunities.unshift(item);else n.opportunities[i]=item;
   event(item.id,old?.stage===item.stage?'更新记录':'阶段变更',old&&old.stage!==item.stage?`${old.stage} → ${item.stage}`:'更新了商机信息');
   return persist(n);
  }
  if(action.type==='activity'&&n.opportunities.some(x=>x.id===action.opportunityId)&&str(action.value,1000)&&action.value.trim()){
   event(action.opportunityId,'跟进',action.value.trim());return persist(n);
  }
  if(action.type==='project'&&o&&str(o.name,120)&&o.name.trim()&&projectStages.includes(o.stage)&&str(o.next||'',1000)&&validDate(o.due)&&Number.isInteger(o.progress)&&o.progress>=0&&o.progress<=100){
   const linked=o.opportunityId?n.opportunities.find(x=>x.id===o.opportunityId):null;
   if(o.opportunityId&&!linked)return {status:400,error:'找不到关联商机'};
   const i=n.projects.findIndex(x=>x.id===o.id),old=i>=0?n.projects[i]:null;
   const item={...o,id:old?.id||id(),updatedAt:new Date().toISOString(),createdAt:old?.createdAt||new Date().toISOString()};
   if(i<0)n.projects.unshift(item);else n.projects[i]=item;
   if(linked){const oi=n.opportunities.indexOf(linked);n.opportunities[oi]={...linked,stage:n.projects.filter(p=>p.opportunityId===linked.id).every(p=>p.stage==='已交付')?'已交付':'项目中',updatedAt:item.updatedAt}}
   event(linked?.id||'',old?'项目更新':'项目启动',item.name+' · '+item.stage+(item.next?' · '+item.next:''));
   return persist(n);
  }
  const now=new Date().toISOString();
  const task=key=>n.factories.find(x=>x.id===key);
  const fail=error=>({status:400,error});
  if(action.type==='goal'){
   if(!str(o?.detail,6000)||!o.detail.trim())return fail('请填写需求');
   const detail=o.detail.trim(),title=detail.split('\n')[0];
   if(n.factories.some(x=>x.origin==='经营目标'&&x.detail===detail&&!x.archived))return fail('相同需求已生成，请在工作台查看');
   operations.prepare(n,{origin:'经营目标',title,detail,signal:'goal:'+id()},factoryTypes);
   return persist(n);
  }
  if(action.type==='archive'){
   const root=task(o?.id);
   if(!root||root.runId!==root.id)return fail('未找到成果');
   root.archived=!root.archived;return persist(n);
  }
  if(action.type==='factory'&&o&&factories.includes(o.factory)&&factoryTypes[o.factory].includes(o.kind)&&str(o.title,160)&&o.title.trim()&&factoryStatus.includes(o.status)){
   const old=task(o.id);
   if(o.id&&(!old||old.factory!==o.factory))return fail('任务不存在或任务类型已变更');
   if(old?.childId)return fail('已交接的任务保留原始版本');
   const item={...old,id:old?.id||id(),factory:o.factory,kind:o.kind,title:o.title.trim(),status:o.status,createdAt:old?.createdAt||now,updatedAt:now};
   for(const [key,max] of Object.entries({detail:6000,output:12000,artifactUrl:2000,opportunityId:36,projectId:36,tool:40})){
    const v=o[key]??old?.[key]??'';
    if(!str(v,max))return fail('请检查文本长度');
    item[key]=v.trim();
   }
   if(item.artifactUrl&&(!/^https?:\/\//i.test(item.artifactUrl)||!URL.canParse(item.artifactUrl)))return fail('请输入有效的 HTTP 或 HTTPS 链接');
   const project=n.projects.find(p=>p.id===item.projectId);
   if(item.projectId&&!project)return fail('项目不存在');
   if(project?.opportunityId){
    if(item.opportunityId&&item.opportunityId!==project.opportunityId)return fail('商机与项目不匹配');
    item.opportunityId=project.opportunityId;
   }
   if(item.opportunityId&&!n.opportunities.some(x=>x.id===item.opportunityId))return fail('商机不存在');
   if(old?.parentId&&old.opportunityId&&item.opportunityId!==old.opportunityId)return fail('请保留上游关联商机');
   if(!old&&o.signal){
    if(!str(o.signal,2000)||n.factories.some(x=>x.signal===o.signal))return fail('该信号已处理');
    item.signal=o.signal;
   }
   const i=n.factories.indexOf(old);
   if(i<0)n.factories.unshift(item);else n.factories[i]=item;
   event(item.opportunityId||'',factoriesLabel(item.factory),`${item.title} · ${item.status}`);
   return persist(n);
  }
  if(action.type==='handoff'||action.type==='feedback'||action.type==='convert'){
   const current=task(typeof o==='string'?o:o?.id);
   if(!current)return {status:404,error:'找不到任务'};
   if(action.type==='convert'){
    if(current.factory!=='data'||current.opportunityId||current.projectId||(current.childId&&!current.runId))return fail('请从未关联的数据任务创建商机');
    current.opportunityId=id();current.updatedAt=now;
    if(current.runId)for(const t of n.factories)if(t.runId===current.runId)t.opportunityId=current.opportunityId;
    n.opportunities.unshift({id:current.opportunityId,name:current.title.slice(0,120),industry:industries[0],stage:stages[0],source:current.origin||current.kind,url:current.artifactUrl,evidence:current.detail.slice(0,2000),pain:(current.output||'').slice(0,2000),offer:'',follow:today(),next:'访谈潜在客户，验证付费意愿',createdAt:now,updatedAt:now});
    event(current.opportunityId,'新增商机','建立待评估商机：'+current.title);
    return persist(n);
   }
   const feedback=action.type==='feedback';
   if(feedback!==(current.factory==='content'))return fail('内容回流需要实际客户反馈');
   if(!feedback&&(current.childId||n.factories.some(x=>x.parentId===current.id)))return fail('任务已交接');
   if(!feedback&&!(current.output||current.artifactUrl||current.detail?.trim()))return fail('先填写交付说明或生成产物');
   if(feedback&&(!str(o.customer,80)||!o.customer.trim()||!str(o.text,2000)||!o.text.trim()||!str(o.channel,60)||!o.channel.trim()))return fail('请填写客户代号、渠道和原话');
   const nextFactory=factories[(factories.indexOf(current.factory)+1)%factories.length];
   const nextKind=feedback?factoryTypes.data[1]:o.kind||factoryTypes[nextFactory][0];
   if(!factoryTypes[nextFactory].includes(nextKind))return fail('请选择下游产物类型');
   const nextItem={id:id(),parentId:current.id,opportunityId:current.opportunityId,projectId:current.projectId||'',title:current.title,factory:nextFactory,kind:nextKind,status:'待开始',detail:(current.output||current.detail||'').slice(0,6000),artifactUrl:'',output:'',createdAt:now,updatedAt:now};
   if(feedback){
    const customer=o.customer.trim(),channel=o.channel.trim(),text=o.text.trim();
    if(n.factories.some(x=>x.parentId===current.id&&x.customer===customer&&x.channel===channel&&x.feedback===text))return fail('这条反馈已经记录');
    Object.assign(nextItem,{customer,channel,feedback:text,title:`${customer} · ${current.title}`.slice(0,160),detail:text,opportunityId:id(),projectId:''});
    n.opportunities.unshift({id:nextItem.opportunityId,industry:n.opportunities.find(x=>x.id===current.opportunityId)?.industry||industries[0],name:customer,stage:stages[0],source:`内容 · ${channel}`,url:current.artifactUrl,evidence:text,pain:'',offer:'',follow:today(),next:'联系客户核实需求',createdAt:now,updatedAt:now});
    event(nextItem.opportunityId,'客户反馈',`${customer} · ${channel} · ${current.title}`);
   }else current.childId=nextItem.id;
   current.status='已完成';current.updatedAt=now;
   n.factories.unshift(nextItem);
   if(feedback)operations.prepare(n,{origin:'客户反馈',title:nextItem.title,detail:nextItem.detail,kind:1,opportunityId:nextItem.opportunityId,url:nextItem.artifactUrl},factoryTypes,nextItem);
   event(current.opportunityId||'', '任务交接', `${factoriesLabel(current.factory)} → ${factoriesLabel(nextFactory)}：${current.title}`);
   return persist(n);
  }
  return {status:400,error:'信息不完整或格式不正确'};
  function persist(x){write(x);return {status:200,data:x}}
 }
 return {read,apply,automate,refine};
}
function factoriesLabel(id){return {data:'需求分析',design:'原型',software:'试用工具',content:'文稿'}[id]||id}
module.exports={create,industries,stages,projectStages,factories,factoryTypes,factoryStatus,today};
