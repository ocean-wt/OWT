'use strict';
const industryList=['不限 / 待判断','软件与互联网','制造业','零售与电商','医疗健康','教育培训','金融与保险','物流与供应链','建筑与地产','专业服务','政府与公共事业','农业与食品','能源与环境','文旅与生活服务','其他'];
const opportunityStages=['待评估','已验证','已联系','已访谈','已报价','项目中','已交付','复购','关闭'];
const projectStatus=['待启动','进行中','待验收','已交付','暂停'];
let workData=null,workLoading=false,workError='',workSaving=false;
function refreshWork(){
 if(page===11)workRender();
 if(page===12)factoryRender();
 if(page===0&&$('factorySummary'))$('factorySummary').innerHTML=factorySummary();
}
async function workLoad(){
 if(workLoading||workSaving)return;workLoading=true;
 try{const r=await fetch('/api/workspace',{cache:'no-store'});if(!r.ok)throw Error('工作区读取失败');const x=await r.json();
  if($('dialog').open||workSaving||x.rev<(workData?.rev??-1))return;
  const changed=workError||x.rev!==workData?.rev||x.operationError!==workData?.operationError;workData=x;workError='';if(changed)refreshWork()}
 catch(e){workError=e.message;refreshWork()}
 finally{workLoading=false}
}
async function workSave(type,value,opportunityId){
 if(workSaving)return;workSaving=true;
 const payload={rev:workData?.rev||0,type,value,opportunityId};
 try{const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),x=await r.json();if(!r.ok)throw Error(x.error||'保存失败');workData=x;workError='';$('dialog').close();toast('已保存');refreshWork();return true}
 catch(e){const el=$('dialog').open&&$('workError');if(el)el.textContent=e.message;else toast(e.message)}
 finally{workSaving=false}
}
const workTop='<div class="top"><h1>机会与项目</h1></div>';
function workRender(){
 if(page!==11)return;
 if(!workData){if(!workLoading)void workLoad()}

 $('mode').innerHTML='';
 if(!workData){$('main').innerHTML=workTop+`<section class="card">${workError||'正在读取…'}</section>`;return}
 const ops=workData.opportunities,projects=workData.projects,events=workData.events;
 const active=ops.filter(x=>x.stage!=='关闭'),due=active.filter(x=>x.follow&&x.follow<=day()).length;
 const kpis=[['开放商机',active.length],['到期跟进',due],['进行中及待验收',projects.filter(x=>x.stage==='进行中'||x.stage==='待验收').length],['近 7 天动态',events.filter(x=>Date.now()-Date.parse(x.at)<7*864e5).length]];
 const board=`<div class="ow-board">${opportunityStages.map((s,i)=>{const list=ops.filter(x=>x.stage===s);return `<section class="ow-lane"><h3>${s}<span>${list.length}</span></h3>${list.map(x=>`<article class="ow-card"><div class="ow-cardhead"><b>${h(x.name)}</b><button class="link" data-work="edit" data-id="${h(x.id)}" aria-label="编辑商机" title="编辑商机">${svg('write',16)}</button></div><small>${h([x.industry===industryList[0]?'':x.industry,x.source].filter(Boolean).join(' · '))}</small>${x.pain?`<p>${h(x.pain)}</p>`:''}${x.follow?`<div class="${x.follow<=day()?'red':''}">跟进：${x.follow}${x.next?' · '+h(x.next):''}</div>`:''}<div class="ow-foot">${x.url?`<a href="${h(x.url)}" target="_blank" rel="noopener">查看来源 ↗</a>`:''}<button class="link" data-work="activity" data-id="${h(x.id)}">记跟进</button>${x.stage!=='关闭'&&x.stage!=='项目中'?`<button class="link" data-work="advance" data-id="${h(x.id)}" title="推进至${opportunityStages[i+1]}">推进 ${icon(7,14)}</button>`:''}${x.stage==='已报价'?`<button class="link" data-work="project" data-id="${h(x.id)}">转项目</button>`:''}</div></article>`).join('')}</section>`}).join('')}</div>`;
 const createButton=(project,empty)=>`<button class="${empty?'addTile':'plain'}" data-work="${project?'new-project':'new'}">${svg('plus',18)}新建${project?'项目':'商机'}</button>`;
 const pipeline=`<section class="card ow-section">${title('商机看板',ops.length?createButton(false,false):'')}${ops.length?board:createButton(false,true)}</section>`;
 const projectPanel=`<section class="card ow-section"><div class="ct"><h2>项目进度</h2>${projects.length?createButton(true,false):''}</div>${projects.length?`<div class="ow-projects">${projects.map(p=>`<article class="ow-project"><div><b>${h(p.name)}</b><small>${p.client?h(p.client)+' · ':''}${h(p.stage)}${p.due?' · 截止 '+p.due:''}</small></div><div class="ow-progress"><i style="width:${Math.max(0,Math.min(100,Number(p.progress)||0))}%"></i></div><small>${Math.max(0,Math.min(100,Number(p.progress)||0))}% 完成</small>${p.next?`<p>${h(p.next)}</p>`:''}<button class="link" data-work="edit-project" data-id="${h(p.id)}">更新进度</button></article>`).join('')}</div>`:createButton(true,true)}</section>`;
 const activity=`<section class="card ow-section"><h2>最近动态</h2>${events.slice(0,12).map(e=>`<div class="ow-event"><i></i><span><b>${h(e.kind.replaceAll('工厂',''))}</b> ${h(e.text)}<small>${new Date(e.at).toLocaleString('zh-CN',{hour12:false})}</small></span></div>`).join('')}</section>`;
 const stats=`<div class="kpis ow-kpis">${kpis.map(([label,n])=>`<div class="card k"><span>${label}</span><strong>${n}</strong></div>`).join('')}</div>`;
 $('main').innerHTML=workTop+(workError?`<p class="alert">${h(workError)}</p>`:'')+
  (!ops.length&&!projects.length?`<div class="ow-start">${pipeline}${projectPanel}</div>`:stats+pipeline+`<div class="ow-bottom">${projectPanel}${activity}</div>`);
 for(const b of document.querySelectorAll('[data-work="edit"],[data-work="edit-project"]')){
  const project=b.dataset.work==='edit-project',key=project?'projectId':'opportunityId';
  const count=outcomes().filter(x=>x[key]===b.dataset.id).length;
  if(count)(project?b.parentElement:b.closest('article').querySelector('.ow-foot')).insertAdjacentHTML('beforeend',factoryButton('focus','成果 · '+count,b.dataset.id));
 }
}
function workForm(type,item={}){
 const isProject=type.includes('project'),isEdit=!!item.id;
 const input=(k,label,placeholder='')=>`<label>${label}<input type="${['due','follow'].includes(k)?'date':'text'}" ${k==='name'?'required':''} name="${k}" value="${h(item[k]||'')}" maxlength="2000" placeholder="${placeholder}"></label>`;
 const select=(k,label,items)=>`<label>${label}<select name="${k}">${items.map(v=>`<option ${v===(item[k]||items[0])?'selected':''}>${h(v)}</option>`).join('')}</select></label>`;
 let content='';
 if(isProject)content=`${input('name','项目名称 *')}${input('client','客户')}${select('stage','项目阶段',projectStatus)}${input('due','截止日期')}<label>完成度（%）<input name="progress" type="number" min="0" max="100" step="1" value="${Number(item.progress)||0}"></label>${input('next','下一步')}<label>进度说明<textarea name="summary" rows="3">${h(item.summary||'')}</textarea></label>`;
 else content=`${input('name','机会 / 客户名称 *')}${select('industry','行业',industryList)}${select('stage','商机阶段',opportunityStages)}${input('source','线索来源')}${input('url','来源链接','https://')}${input('follow','下次跟进日期')}${input('next','下一步行动')}<label>证据 / 客户原话<textarea name="evidence" rows="2">${h(item.evidence||'')}</textarea></label><label>待验证痛点<textarea name="pain" rows="2">${h(item.pain||'')}</textarea></label><label>拟提供服务<textarea name="offer" rows="2">${h(item.offer||'')}</textarea></label>`;
 $('dialog').innerHTML=`<form id="workForm">${title(isProject?(isEdit?'更新项目':'新建项目'):(isEdit?'编辑商机':'新建商机'),btn('close',icon(12,20),'plain'))}<fieldset>${content}</fieldset><div id="workError" role="alert" class="red"></div><div class="foot">${btn('close','取消')}<button class="primary">保存</button></div></form>`;
 $('dialog').showModal();
 $('workForm').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));if(isEdit)v.id=item.id;if(isProject){v.progress=Number(v.progress||0);v.opportunityId=item.opportunityId||'';workSave('project',v)}else workSave('opportunity',v)};
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-work]');if(!b)return;
 const action=b.dataset.work,item=workData?.opportunities.find(x=>x.id===b.dataset.id),project=workData?.projects.find(x=>x.id===b.dataset.id);
 if(action==='new')return workForm('opportunity');
 if(action==='edit')return workForm('opportunity',item);
 if(action==='new-project')return workForm('project');
 if(action==='edit-project')return workForm('project',{...project,opportunityId:project?.opportunityId});
 if(action==='project'&&item)return workForm('project',{name:item.name,client:item.name,opportunityId:item.id,stage:'待启动',next:'确认项目范围、负责人和验收条件'});
 if(action==='activity'&&item){const text=prompt('写下这次跟进结果或下一步：');if(text?.trim())return workSave('activity',text,item.id)}
 if(action==='advance'&&item){const i=opportunityStages.indexOf(item.stage),v={...item,stage:opportunityStages[Math.min(i+1,opportunityStages.length-1)]};return workSave('opportunity',v)}
});
setInterval(()=>{if([0,11,12].includes(page)&&!$('dialog').open)void workLoad()},15000);
