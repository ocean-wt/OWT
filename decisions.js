'use strict';
const decisions=(()=>{
 const button=(action,id,label,style='link')=>`<button type="button" class="${style}" data-case="${action}" data-key="${h(id)}">${h(label)}</button>`;
 const yuan=n=>n==null?'—':money(n/100);
 const project=id=>workData.projects.find(p=>p.id===id),op=id=>workData.opportunities.find(x=>x.id===id);
 const rows=id=>(workData.proofs||[]).filter(x=>x.target===id);
 function capacity(d){return button('capacity','',`未来 7 天 · 待做 ${d.needed}h / 可用 ${d.capacity==null?'未设':d.capacity+'h'}${d.missing?' · '+d.missing+' 项待估':''}`)}
 function desk(){
  const d=workData?.decisions;if(!d)return '';
  const render=(x,i)=>`<button class="priorityRow" data-case="queue" data-key="${i}"><span><small>${h(x.reason)}${x.due?' · '+h(x.due):''}</small><b>${h(x.name)}</b></span><span>${h(x.action)} ${icon(15,16)}</span></button>`;
  return `<section class="firstWork"><div class="ct"><h2>优先处理</h2>${capacity(d)}</div>${d.queue.length?render(d.queue[0],0):'<small>暂无待处理事项</small>'}${d.queue.length>1?`<details><summary>其余 ${d.queue.length-1} 项</summary>${d.queue.slice(1).map((x,i)=>render(x,i+1)).join('')}</details>`:''}${d.warning?`<small>${h(d.warning)}</small>`:''}</section>`;
 }
 function streams(){
  const d=workData?.decisions;if(!d||demo)return '';
  const x=d.streams;
  return `<details class="streamNote"><summary>按来源核对 · 全部期间</summary><div class="streamList">${[['业务账本净收',x.ledger,x.ledgerCount],['音乐定制实收',x.orders,x.orderCount],['音乐平台结算',x.settled,x.reports]].map(([label,n,count])=>`<span>${label}<b>${count?yuan(n):'—'}</b><small>${count} 条</small></span>`).join('')}</div><small>来源可能重叠，分列不相加。下方指标仅含所选期间的业务账本与跟踪表。</small></details>`;
 }
 function condition(x){return `${x.metric} · ${x.baseline} → ${x.targetValue} ${x.unit} · ${x.due} 前`}
 async function fingerprint(file){
  if(!file.size||file.size>32*1024*1024)throw Error('请选择 32 MiB 以内的非空原件');
  const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return {name:file.name,size:file.size,sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')};
 }
 document.addEventListener('change',async e=>{
  const el=e.target;if(!el.matches('[data-check-file]')||!el.files[0])return;
  const out=el.parentElement.querySelector('output');
  try{const f=await fingerprint(el.files[0]);out.textContent=f.sha256===el.dataset.checkFile?'内容一致':'内容不同，请复核原件'}catch(err){out.textContent=err.message}
 });
 function history(id){
  const list=rows(id);return list.map(x=>`<article class="proofItem"><div class="ct"><b>${h(x.kind)}${x.answer?' · '+h(x.answer):''}${x.cents?' · '+yuan(x.cents):''}${x.kind==='复测'?' · '+(x.pass?'达标':'未达标'):''}</b><small>${h(x.day||new Date(x.at).toLocaleDateString('zh-CN'))}</small></div>
   ${x.kind==='验证计划'?`<p>${h(condition(x))}<br>${h(x.sample)} · 停止条件：${h(x.stop)}</p>`:''}
   ${x.kind==='复测'?`<p>${h(x.sample)} · 实测 ${x.actual} ${h(list.find(p=>p.id===x.planId)?.unit)}</p>`:''}
   ${x.delivery?`<p>${h(x.delivery)} · ${h(x.criteria)}</p>`:''}
   <p>${h(x.note)}${x.next?'<br>'+h(x.next):''}</p><small>${h(x.party)} ${h(x.ref)}</small>${x.file?`<details><summary>核对原件 · ${h(x.file.name)}</summary><small>SHA-256 · ${x.file.sha256}</small><label>重新选择本地原件<input type="file" data-check-file="${x.file.sha256}"><output role="status"></output></label></details>`:''}</article>`).join('');
 }
 function items(list){return `<div class="streamList">${list.map(([k,v])=>`<span>${k}<b>${h(v)}</b></span>`).join('')}</div>`}
 function dossier(id){
  const p=project(id),o=op(id),d=workData.decisions,subject=p||o;if(!subject)return;
  const s=p?d.projects[id]:d.ops[id],linked=p?op(p.opportunityId):workData.projects.find(x=>x.opportunityId===id);
  const actions=[];
  const add=(key,label=key)=>actions.push(button(key,id,label,actions.length?'':'primary'));
  let body='';
  if(o){
   body=`<p>${h(o.pain||o.next||o.offer||'待核对原始需求')}</p>${o.evidence?`<small>原始备注 · ${h(o.evidence)}</small>`:''} ${linkTo(o.url)}${o.original?`<details><summary>采集时的公告摘录</summary><p>${h(o.original.title)} · ${h(o.original.published)}<br>${h(o.original.scope||'未取得正文')}</p></details>`:''}
    ${s.plan?`<article class="trial"><b>${h(s.plan.note)}</b><p>${h(condition(s.plan))}</p><small>${h(s.plan.sample)} · ${h(s.plan.stop)}</small><p>${s.result?`实测 ${s.result.actual} ${h(s.plan.unit)} · ${s.result.pass?'达标':'未达标'}`:'待复测'}</p></article>`:''}`;
   if(o.stage!=='关闭'&&!linked){
    if(s.order&&!s.denied)add('project','转项目');
    if(s.plan&&!s.result)add('复测','登记复测');
    if(s.customer==='确认'&&!s.order&&!s.quote)add('报价','记录报价');
    add('客户反馈');
    if(!s.plan||s.result)add('验证计划',s.plan?'另开验证':'设定验证');
    if(!s.order&&!s.denied)add('订单','已获订单');
    if(!s.order)add('停止','停止投入');
   }
   add('edit',o.stage==='关闭'?'编辑 / 重开':'编辑商机');
  }else{
   body=items([['合同额',yuan(s.contract)],['已录净收',yuan(s.paid)],['合同差额',yuan(s.balance)],['直接支出',yuan(s.cost)],['投入工时',s.hours==null?'—':s.hours+' h'],['预估收益',yuan(s.net)]])+`<p>${h(p.criteria||'缺少验收标准')}</p><small>${h(p.delivery||'')} ${s.receipt?' · 流水 '+h(s.receipt):''}${s.recordId?` · 退款 ${yuan(s.refund)} · 工时成本 ${money(s.hours*s.rate)}`:''}</small>`;
   if(p.stage==='待验收'||p.stage==='已交付'&&!s.acceptance)add('验收','登记验收');
   if(p.stage!=='已交付')add('edit','更新进度');
   add('ledger',s.recordId?'核对账目':'登记收支');
   if(s.acceptance==='通过'&&!s.review)add('复盘');
  }
  const sources=outcomes().filter(t=>t.opportunityId===id||t.projectId===id);
  const events=workData.events.filter(e=>(e.opportunityId===id||e.projectId===id)&&e.kind==='跟进');
  const dialog=$('dialog');
  dialog.innerHTML=`<article class="caseSheet">${title(h(subject.name),btn('close',icon(12,20),'plain'))}<small>${h(subject.stage)} · ${p?h(p.client||'内部项目'):h(s.denied?'客户拒绝':s.passed?'客户确认 · 复测达标':s.customer||'尚无客户证据')}</small>${body}<div class="caseActions">${actions.join('')}</div>
  ${linked?button('view',linked.id,(o?'关联项目':'来源商机')+' · '+linked.name):''}
  ${sources.length?`<details><summary>来源与产物 · ${sources.length}</summary>${sources.map(x=>factoryButton('open',h(x.title),x.id)).join('')}</details>`:''}
  ${history(id)}${events.map(e=>`<p>${h(e.text)} · ${h(e.at.slice(0,10))}</p>`).join('')}
  ${button('export',id,'导出核对记录')}</article>`;
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
 }
 const input=(k,label,type='text',extra='')=>`<label>${label}<input required name="${k}" type="${type}" ${type==='number'?'min="0" step="0.01"':'maxlength="300"'} ${extra}></label>`;
 const select=(k,label,options)=>`<label>${label}<select name="${k}">${options.map(x=>`<option>${x}</option>`).join('')}</select></label>`;
 function proof(kind,id){
  const plan=workData.decisions.ops[id]?.plan;
  const details={
   '停止':'','验证计划':input('metric','衡量指标')+input('unit','单位')+input('baseline','当前值','number')+input('targetValue','达标值','number')+select('direction','改善方向',['降低','提高'])+input('due','验证期限','date',`min="${day()}"`)+input('sample','固定样本 / 版本')+input('ref','基线原件位置')+input('stop','何时停止或换方案'),
   '客户反馈':select('answer','客户态度',['待定','确认','拒绝']),
   '复测':plan?`<p class="wide">${h(condition(plan))} · ${h(plan.sample)}</p>`+input('actual','同一样本实测值','number'):'',
   '验收':select('answer','客户结论',['通过','退回'])+(project(id)?.stage==='已交付'?input('criteria','历史验收条件')+input('delivery','原交付版本'):''),
   '报价':input('amount','报价（元）','number'),'订单':input('amount','确认金额（元）','number'),
   '复盘':select('answer','下一次',['继续','调整','停止'])+input('next','可复用做法或停止条件')
  };
  if(!Object.hasOwn(details,kind))return;
  const origin=['验证计划','复盘','停止'].includes(kind)?'':input('party',kind==='复测'?'复测人 / 工具':'客户或确认人代号')+input('day','发生日期','date',`max="${day()}" value="${day()}"`)+input('ref','原件位置 / 编号');
  const label=({'停止':'停止原因与重新考虑的条件','验证计划':'要验证的判断','复测':'观察与反例','复盘':'决策依据','订单':'约定交付范围','报价':'报价范围'})[kind]||'客户原话';
  factoryAction(kind,details[kind]+origin+`<label class="wide">${label}<textarea name="note" required rows="3" maxlength="2000"></textarea></label><details class="wide"><summary>核对原件 · 可选</summary><label>仅在本机计算文件摘要，最大 32 MiB<input name="original" type="file"></label></details>`,'保存记录',async v=>{
   const f=v.original;delete v.original;
   if(f?.name){try{v.file=await fingerprint(f)}catch(err){$('workError').textContent=err.message;return}}
   for(const k of ['baseline','targetValue','actual','amount'])if(k in v)v[k]=Number(v[k]);
   if(kind==='复测')Object.assign(v,{planId:plan.id,sample:plan.sample});
   if(await workSave('proof',{target:id,kind,...v}))dossier(id);
  });
 }
 async function action(a,id){
  if(a==='queue'){
   const x=workData.decisions.queue[Number(id)];if(!x)return;
   if(x.type==='capacity')return navigateTo(11);
   if(x.type==='signal')return openOutcome(taskBy(x.id));
   if(x.type==='ledger'){demo=false;navigateTo(4);if(real().some(r=>r.id===x.id))edit(x.id);return}
   if(x.type==='order'||x.type==='track'){location.hash='#music/'+(x.type==='order'?'order/':'')+x.id;return}
   return dossier(x.id);
  }
  if(a==='capacity')return factoryAction('交付排期',input('hours','未来 7 天可用于交付的小时数','number',`max="168" value="${workData.decisions.capacity??''}"`),'保存',v=>workSave('capacity',Number(v.hours)));
  const p=project(id),o=op(id);if(!o&&!p)return;
  if(a==='view')return dossier(id);
  if(a==='edit')return workForm(p?'project':'opportunity',p||o);
  if(a==='project')return workForm('project',{name:o.name,client:o.name,stage:'待启动',opportunityId:id,next:'确认交付样本'});
  if(a==='ledger'){
   const s=workData.decisions.projects[id];$('dialog').close();demo=false;
   if(db.version!==workData.decisions.ledgerVersion)await sync();
   if(s.recordId&&!db.records.some(r=>r.id===s.recordId))return toast('账目已变动，请刷新');
   if(s.recordId)return edit(s.recordId);
   const create=()=>edit(null,{name:(p.client||p.name).slice(0,80),projectId:id,quote:(s.contract||0)/100,stage:p.stage==='已交付'?4:3,dir:-1});
   const available=db.records.filter(r=>!r.projectId&&!r.again);
   if(!available.length)return create();
   return factoryAction('关联项目账目',`<label class="wide">已有账目<select name="record"><option value="">新建累计账目</option>${available.map(r=>`<option value="${h(r.id)}">${h(r.name)} · ${r.day} · ${money(r.cash-r.refund)}</option>`).join('')}</select></label>`,'继续',v=>{
    $('dialog').close();if(v.record)edit(v.record,{projectId:id});else create();
   });
  }
  if(a==='export'){
   const ids=new Set([id,p?.opportunityId,...workData.projects.filter(t=>t.opportunityId===id).map(t=>t.id)].filter(Boolean));
   const pick=x=>ids.has(x.id),linked=x=>ids.has(x.opportunityId)||ids.has(x.projectId);
   const report={at:new Date().toISOString(),rev:workData.rev,opportunities:workData.opportunities.filter(pick),projects:workData.projects.filter(pick).map(t=>({...t,account:workData.decisions.projects[t.id]})),proofs:workData.proofs.filter(x=>ids.has(x.target)),events:workData.events.filter(linked),sources:outcomes().filter(linked).map(x=>({id:x.id,origin:x.origin,url:x.artifactUrl,raw:x.detail,hypothesis:x.recommendation}))};
   return studio.download((p||o).name+'-核对记录.json',JSON.stringify(report,null,2),'application/json');
  }
  proof(a,id);
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-case]');if(b&&!workSaving)action(b.dataset.case,b.dataset.key).catch(e=>toast(e.message))});
 return {button,desk,streams,dossier,capacity};
})();
