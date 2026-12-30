'use strict';
const {randomUUID}=require('node:crypto');
const {csvRows}=require('./records.js');
const {date}=require('./sources.cjs');
const present=(x,n=500)=>typeof x==='string'&&!!x.trim()&&x.length<=n;
const numeric=n=>Number.isFinite(n)&&n>=0&&n<=1e9;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const money=n=>Math.round(n*100);
const key=x=>x.trim().toLowerCase();
const facts=(db,id)=>db.proofs.filter(x=>x.target===id);
function state(db,id){
 const rows=facts(db,id),last=kind=>rows.find(x=>x.kind===kind);
 const customer=last('客户反馈'),plan=last('验证计划'),result=plan&&rows.find(x=>x.planId===plan.id);
 const denied=customer?.answer==='拒绝',passed=customer?.answer==='确认'&&result?.pass===true;
 return {customer,plan,result,denied,passed,quote:last('报价'),order:last('订单'),acceptance:last('验收'),review:last('复盘')};
}
function addProof(db,o){
 const op=db.opportunities.find(x=>x.id===o?.target),project=db.projects.find(x=>x.id===o?.target);
 if(!op&&!project)return '找不到对应事项';
 const {plan,result,customer,quote,order,acceptance,review}=state(db,o.target);
 const {kind}=o,now=new Date().toISOString();
 const row={id:randomUUID(),kind,target:o.target,at:now};
 if(!present(o.note,2000))return '请记录原话、原始观察或判断依据';
 row.note=o.note.trim();
 if(o.file){
  const {name,size,sha256}=o.file;
  if(!present(name,300)||!Number.isInteger(size)||size<1||size>32*1024*1024||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))return '原件摘要无效';
  row.file={name,size,sha256};
  if(['订单','验收'].includes(kind)&&db.proofs.some(x=>x.kind===kind&&x.file?.sha256===sha256))return '同一份原件已登记，请核对';
 }
 if(!['验证计划','复盘','停止'].includes(kind)){
  if(!present(o.ref,300)||!present(o.party,100)||!day(o.day)||o.day>date())return '请填写来源、原件位置和实际发生日期';
  Object.assign(row,{ref:o.ref.trim(),party:o.party.trim(),day:o.day});
  if(db.proofs.some(x=>x.kind===kind&&x.party&&key(x.party)===key(row.party)&&key(x.ref)===key(row.ref)&&(['订单','验收'].includes(kind)||x.target===row.target&&x.note===row.note)))return '该凭证已登记，请核对来源或填写不同的原件位置';
 }
 if(op){
  if(op.stage==='关闭')return '请先重新打开商机';
  const linked=db.projects.some(p=>p.opportunityId===op.id);
  if(kind==='停止'){
   if(linked||order)return '已承诺交付的订单请先核对履约情况';
   op.stage='关闭';op.follow='';op.next='';
  }else if(kind==='客户反馈'){
   if(!['确认','拒绝','待定'].includes(o.answer))return '请选择客户态度';
   if(customer&&row.day<customer.day)return '请按时间顺序登记客户反馈';
   row.answer=o.answer;
   if(!linked&&!order&&!quote)op.stage='已访谈';
  }else if(kind==='验证计划'){
   if(plan&&!result)return '上一轮尚未记录结果';
   if(!['metric','unit','sample','stop','ref'].every(k=>present(o[k],300))||!day(o.due)||o.due<date()||!numeric(o.baseline)||!numeric(o.targetValue)||!['降低','提高'].includes(o.direction)||(o.direction==='降低'?o.targetValue>=o.baseline:o.targetValue<=o.baseline))return '请核对基线、目标方向、样本、停止条件和截止日';
   for(const k of ['metric','unit','sample','stop','ref','baseline','targetValue','direction','due'])row[k]=o[k];
  }else if(kind==='复测'){
   if(!plan||plan.id!==o.planId||result||!numeric(o.actual)||o.sample!==plan.sample||o.day<dateAt(plan.at))return '复测必须对应尚未完成的原计划、样本和时间';
   Object.assign(row,{planId:plan.id,sample:plan.sample,actual:o.actual,pass:plan.direction==='降低'?o.actual<=plan.targetValue:o.actual>=plan.targetValue});
  }else if(kind==='报价'||kind==='订单'){
   if(!numeric(o.amount)||o.amount<=0||money(o.amount)/100!==o.amount||money(o.amount)<1)return '请输入有效金额';
   if(order)return '已有确认订单，请为新订单另建商机';
   if(customer?.answer==='拒绝')return '最新反馈为拒绝，先核实客户是否改变决定';
   if(kind==='报价'&&customer?.answer!=='确认')return '请先登记客户确认需求的原话';
   row.cents=money(o.amount);op.stage=kind==='订单'?'已接单':'已报价';
  }else return '商机不支持此类凭证';
  db.proofs.unshift(row);
  if(!linked&&!order&&!quote&&['复测','客户反馈','验证计划'].includes(kind)){
   if(state(db,op.id).passed)op.stage='已验证';else if(op.stage==='已验证')op.stage='已访谈';
  }
  op.updatedAt=now;
 }else{
  if(kind==='验收'){
   const historical=project.stage==='已交付'&&!acceptance;
   if(historical){project.criteria=o.criteria;project.delivery=o.delivery}
   if(!historical&&project.stage!=='待验收'||!present(project.criteria)||!present(project.delivery,300)||!['通过','退回'].includes(o.answer))return '请在待验收阶段填写验收条件、交付版本和客户结论';
   Object.assign(row,{answer:o.answer,criteria:project.criteria,delivery:project.delivery});
   project.stage=o.answer==='通过'?'已交付':'进行中';
   if(o.answer==='通过'){project.progress=100;project.remaining=0}else project.progress=Math.min(project.progress,99);
   project.next=o.answer==='通过'?'核对回款与工时':row.note.slice(0,1000);
  }else if(kind==='复盘'){
   if(project.stage!=='已交付'||acceptance?.answer!=='通过'||review||!['继续','调整','停止'].includes(o.answer)||!present(o.next))return '需先有通过的验收记录，并填写结论与下一步';
   Object.assign(row,{answer:o.answer,next:o.next});project.next=o.next;
  }else return '项目不支持此类凭证';
  db.proofs.unshift(row);project.updatedAt=now;
  syncProject(db,project.opportunityId,now);
 }
 db.events.unshift({id:randomUUID(),opportunityId:op?.id||project?.opportunityId||'',projectId:project?.id,kind,text:(op||project).name+' · '+(row.answer??(kind==='复测'?(row.pass?'达标':'未达标'):row.note.slice(0,70))),at:now});
}
const dateAt=iso=>new Date(Date.parse(iso)+8*36e5).toISOString().slice(0,10);
function syncProject(db,id,now){
 const op=db.opportunities.find(x=>x.id===id);if(!op)return;
 const list=db.projects.filter(x=>x.opportunityId===id);
 if(!list.length)return;
 op.stage=list.every(p=>p.stage==='已交付'&&state(db,p.id).acceptance?.answer==='通过')?'已交付':'项目中';op.updatedAt=now;
}
function opportunityGuard(db,o,old){
 if(o.id&&!old)return '商机不存在';
 const s=state(db,old?.id);
 if(o.stage===old?.stage)return;
 if(o.stage==='关闭')return '请在核实中记录停止理由';
 if(o.stage==='已验证'&&!s.passed)return '需要客户确认和达标的同样本复测';
 if(o.stage==='已访谈'&&!s.customer)return '请通过「核实」记录客户反馈';
 if(o.stage==='已接单'&&!s.order)return '请登记订单信息';
 if(o.stage==='已报价'&&!s.quote&&!s.order)return '请通过「核实」登记报价或订单';
 if(['项目中','已交付','复购'].includes(o.stage)&&old?.stage!==o.stage)return '请从关联项目登记交付和验收，复购请另建订单';
 if(old&&db.projects.some(p=>p.opportunityId===old.id))return '项目阶段由实际验收情况决定';
}
function projectGuard(db,o,old){
 if(o.id&&!old)return '项目不存在';
 if(old&&(old.opportunityId||'')!==(o.opportunityId||''))return '不可更换项目所属商机';
 if(o.stage==='已交付'||old?.stage==='已交付')return '交付状态由客户验收回执决定，已交付项目保留原版';
 if(o.progress===100)return '验收通过后自动设为 100%';
 if(!o.opportunityId&&o.client&&!old?.client)return '客户项目请从已登记订单的商机转入';
 if(o.opportunityId&&!old){
  const s=state(db,o.opportunityId);
  if(!s.order||s.denied||db.opportunities.find(x=>x.id===o.opportunityId)?.stage==='关闭')return '请先核对订单和最新客户反馈';
  if(db.projects.some(p=>p.opportunityId===o.opportunityId))return '本单已建项目，请直接更新';
 }
 if(!present(o.criteria)||!numeric(o.remaining)||o.remaining>10000||!day(o.due))return '请明确验收条件、剩余工时和截止日';
 if(o.stage==='待验收'&&!present(o.delivery,300))return '请填写交付文件或版本位置';
}
function ledgerGuard(db,ledger,r,action){
 const old=ledger.records.find(x=>x.id===(action==='delete'?r:r.id));
 if(old?.projectId&&(action==='delete'||old.projectId!==r.projectId))return '项目账目请保留关联；退款请更新原记录';
 if(action==='delete'||!r.projectId)return;
 if(!db.projects.some(x=>x.id===r.projectId))return '关联项目不存在';
 if(r.again)return '复购请单独登记，避免混入本项目';
 if((r.cash||r.refund)&&!present(r.receipt,300))return '项目收款或退款请填写流水定位信息';
 if(ledger.records.some(x=>x.id!==r.id&&x.projectId===r.projectId))return '该项目已有累计账目，请更新原记录';
 if(r.receipt&&(!present(r.receipt,300)||ledger.records.some(x=>x.id!==r.id&&x.receipt&&key(x.receipt)===key(r.receipt))))return '请核对流水定位信息，不能重复入账';
}
function overview(db,ledger,music={}){
 const queue=[],projects={},ops={},today=date(),week=date(6),add=(priority,type,id,name,reason,action,due='')=>queue.push({priority,type,id,name,reason,action,due});
 let needed=0,missing=0;
 for(const p of db.projects){
  const s=state(db,p.id),order=state(db,p.opportunityId).order;
  const r=ledger.records.find(x=>x.projectId===p.id),paid=r?money(r.cash)-money(r.refund):null;
  const balance=order?order.cents-(paid??0):null;
  projects[p.id]={recordId:r?.id,contract:order?.cents??null,paid,balance,cost:r?money(r.cost):null,hours:r?.hours??null,net:r?paid-money(r.cost)-money(r.hours*ledger.rate):null,receipt:r?.receipt,rate:ledger.rate,refund:r?money(r.refund):null,gross:r?money(r.cash):null,acceptance:s.acceptance?.answer,review:s.review?.answer};
  if(p.stage==='暂停')continue;
  if(p.stage==='已交付'){
   if(!s.acceptance)add(2,'project',p.id,p.name,'历史交付缺少验收依据','补录验收');
   else if(balance!==null&&balance!==0)add(1,'project',p.id,p.name,(balance<0?'超收待核':'合同与实收差额')+' ¥'+Math.abs(balance)/100,'核对账目');
   else if(!r)add(3,'project',p.id,p.name,'尚未关联成本与工时','登记账目');
   else if(!s.review)add(4,'project',p.id,p.name,'验收通过 · 预估收益 ¥'+projects[p.id].net/100,'记录复盘');
   continue;
  }
  if(!p.due||p.due<=week){if(!p.due||!numeric(p.remaining))missing++;else needed+=p.remaining}
  const late=p.due&&p.due<today;
  add(late?0:p.stage==='待验收'?2:p.due&&p.due<=week?4:8,'project',p.id,p.name,late?'项目已逾期':s.acceptance?.answer==='退回'&&p.stage!=='待验收'?'客户退回':p.stage,p.stage==='待验收'?'登记验收':p.next||'更新进度',p.due);
 }
 for(const op of db.opportunities){
  const s=state(db,op.id),overdue=s.plan&&!s.result&&s.plan.due<today;
  ops[op.id]={passed:s.passed,denied:s.denied,plan:s.plan,result:s.result,customer:s.customer?.answer,order:s.order?.cents,quote:s.quote?.cents};
  if(op.stage==='关闭'||db.projects.some(x=>x.opportunityId===op.id))continue;
  const task=(priority,reason,action,due)=>add(priority,'op',op.id,op.name,reason,action,due||op.follow);
  if(s.denied)task(2,'客户明确拒绝','记录停止或重新核实');
  else if(s.order)task(3,'已登记订单 ¥'+s.order.cents/100,'安排交付');
  else if(s.result&&!s.result.pass)task(3,'复测未达标',s.plan.stop);
  else if(s.plan&&!s.result)task(overdue?2:5,overdue?'验证已超期':'待复测',s.plan.metric+' '+s.plan.direction+'至 '+s.plan.targetValue+s.plan.unit,s.plan.due);
  else if(s.quote)task(5,'已报价，未确认订单','核对客户决定');
  else if(s.passed)task(5,'客户确认且试验达标','记录报价');
  else task(op.follow&&op.follow<=today?4:7,s.customer?.answer==='确认'?'需求已确认':'需求待核实',s.customer?.answer==='确认'?'设定验证计划':op.next||'取得客户原话');
 }
 const invalid=[];let rows=ledger.records.slice();
 try{rows.push(...csvRows(ledger.csv||'',invalid))}catch(e){invalid.push(e.message)}
 for(const r of rows)if(!r.projectId&&r.follow&&r.follow<=today&&r.stage!==5)add(4,'ledger',r.id,r.name,'跟进到期',r.next||'确认下一步',r.follow);
 const orders=music.orders||[],tracks=music.tracks||[];
 for(const o of orders){if(o.status==='已取消')continue;
  if(o.status==='已交付'&&o.paid===o.quote)continue;
  add(o.status==='已交付'?1:5,'order',o.id,o.client,'音乐定制 · '+o.status,o.status==='已交付'?'核对差额 ¥'+(o.quote-o.paid)/100:'跟进定制需求');
 }
 for(const t of tracks.filter(x=>x.approval&&!x.archived))if(t.approval.channels.some(k=>!t.releases[k]||['审核中','退回'].includes(t.releases[k].status)))add(6,'track',t.id,t.title,'音乐发行','核对平台回执');
 const seen=new Set(db.opportunities.map(o=>o.url).filter(Boolean));
 for(const x of db.factories){
  if(x.archived||x.id!==x.runId||x.opportunityId||x.projectId||x.artifactUrl&&seen.has(x.artifactUrl))continue;
  if(x.deadline&&x.deadline.slice(0,10)<today)continue;
  add(x.origin==='经营目标'?8:9,'signal',x.id,x.title,x.origin+' · 未核实','核对原始需求',x.deadline?.slice(0,10));
 }
 const capacity=db.capacity??null;
 if(capacity!==null&&needed>capacity)add(0,'capacity','','本周交付超出可用时间','未来 7 天到期工作还差 '+Number((needed-capacity).toFixed(2))+' 小时','调整排期');
 queue.sort((a,b)=>a.priority-b.priority||(a.due||'9999').localeCompare(b.due||'9999')||a.id.localeCompare(b.id));
 return {today,capacity,needed:Number(needed.toFixed(2)),missing,queue,ops,projects,ledgerVersion:ledger.version,musicVersion:music.rev,warning:ledger.warning||invalid.length&&'跟踪表有异常记录'||'',
  streams:{ledger:rows.reduce((n,r)=>n+money(r.cash)+money(r.again)-money(r.refund),0),ledgerCount:rows.length,orders:orders.reduce((n,o)=>n+o.paid,0),orderCount:orders.length,settled:tracks.flatMap(t=>Object.values(t.reports||{})).reduce((n,r)=>n+r.cents,0),reports:tracks.reduce((n,t)=>n+Object.keys(t.reports||{}).length,0)}};
}
module.exports={addProof,state,syncProject,opportunityGuard,projectGuard,ledgerGuard,overview};
