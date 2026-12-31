'use strict';
const factoryMap={
 data:{name:'需求分析',kinds:['Competitors 竞争对手','Reviews 客户评价','Ads 广告活动','Market gaps 市场空白']},
 design:{name:'页面原型',kinds:['落地页','产品原型','品牌视觉','交互式原型']},
 software:{name:'试用工具',kinds:['内部工具','重复任务自动化','可用产品']},
 content:{name:'获客文稿',kinds:['研究洞察','开发教程','案例研究','多平台分发']}
};
const factoryStatus=['待开始','进行中','待反馈','已完成'];
const factoryButton=(a,label,id='',cls='link')=>`<button type="button" class="${cls}" data-factory="${a}" data-id="${h(id)}">${label}</button>`;
let focusId='',deskTab='pending',requestText='';
const taskBy=id=>workData?.factories?.find(x=>x.id===id);
const choices=(list,current)=>list.map(x=>`<option ${x===current?'selected':''}>${h(x)}</option>`).join('');
const linkTo=url=>url&&/^https?:\/\//i.test(url)?`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">原文 ↗</a>`:'';
const outcomes=()=> (workData?.factories||[]).filter(t=>!t.runId||t.runId===t.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
function groupFor(x){
 const op=workData?.opportunities.find(o=>o.id===x.opportunityId);
 const p=workData?.projects.find(p=>p.id===x.projectId||op&&p.opportunityId===op.id);
 if(x.archived||op?.stage==='关闭'||p&&workData.decisions?.projects[p.id]?.review)return 'archive';
 return x.opportunityId||x.projectId?'active':'pending';
}
function factorySummary(){
 if(demo)return '';
 const count=outcomes().filter(x=>groupFor(x)==='pending').length;
 return decisions.streams()+(count?`<section class="card ow-section reviewCount">${title('待决策 <sup>'+count+'</sup>',more(12))}</section>`:'');
}
function renderDesk(){
 if($('decisionDesk')){
  const expanded=$('decisionDesk').querySelector('details')?.open;$('decisionDesk').innerHTML=decisions.desk();
  if(expanded&&$('decisionDesk').querySelector('details'))$('decisionDesk').querySelector('details').open=true;
 }
 const all=outcomes(),focus=[...workData.opportunities,...workData.projects].find(x=>x.id===focusId);
 const items=all.filter(x=>focus?[x.opportunityId,x.projectId].includes(focusId):groupFor(x)===deskTab);
 const tabs=[['pending','待决策'],['active','跟进中'],['archive','已结束 / 归档']];
 $('deskTabs').innerHTML=focus?`<button data-tab="active" aria-pressed="true">${h(focus.name)} ${svg('close',15)}</button>`:tabs.map(([id,label])=>`<button data-tab="${id}" aria-pressed="${deskTab===id}">${label}${id==='pending'?`<sup>${all.filter(x=>groupFor(x)===id).length}</sup>`:''}</button>`).join('');
 $('deskBody').innerHTML=items.map(x=>factoryButton('open',`<span class="sourceIcon">${svg(x.projectId?'folder':x.opportunityId?'bubble':'spark')}</span><span class="outcomeText"><small>${h(x.origin||x.kind)} · ${h(new Date(x.createdAt).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}))}</small><b>${h(x.title)}</b><span>${h(x.recommendation||x.output||x.detail)}</span></span>${icon(15,17)}`,x.id,'outcomeRow')).join('')||'<p class="ow-empty">暂无记录</p>';
}
function openOutcome(x){
 if(!x.runId)return factoryForm(x.factory,x);
 const root=taskBy(x.runId),files=workData.factories.filter(t=>t.runId===root.id&&t!==root).reverse();
 const post=files.find(t=>t.factory==='content');
 const detail=$('dialog');
 detail.innerHTML=`<article class="resultSheet">${title(h(root.title),btn('close',icon(12,20),'plain'))}
 <div class="factory-actions">${h(root.origin)} ${h(root.published)} ${linkTo(root.artifactUrl)}${root.deadline?`<small>公告时间 ${h(root.deadline)}</small>`:''}</div>
 <p>待验证 · ${h(root.recommendation)}</p>${root.projectId||root.opportunityId?decisions.button('view',root.projectId||root.opportunityId,'查看经营记录'):''}<details><summary>依据与验证</summary><small>${root.model?h(root.model):'本地规则 · 试用模板'}</small><p>${h(root.output)}</p><p>${h(root.detail)}</p></details>
 <div class="deliverables">${files.map(t=>`<div><b>${svg(t.factory,17)}${h(t.tool&&t.factory==='software'?t.tool:factoryMap[t.factory].name)}</b>${t.factory==='content'?factoryButton('edit','编辑草稿',t.id):factoryButton('previewFile','预览',t.id)+factoryButton('downloadFile','下载',t.id)}</div>`).join('')}</div>
 <div class="foot">${factoryButton('archive',root.archived?'恢复':'归档',root.id,'plain')}${post?factoryButton('feedback','客户反馈',post.id,''):''}${!root.opportunityId&&!root.projectId&&!root.archived?factoryButton('convert','纳入商机',root.id,'primary'):''}</div><div class="red" id="workError" role="alert"></div></article>`;
 if(!detail.open)detail.showModal();
}
function factoryRender(){
 if(page!==12)return;
 $('mode').innerHTML=btn('page9',svg('book',16)+'每日简报','plain');
 if(!workData){if(!workLoading)void workLoad();$('main').innerHTML=`<p>${h(workError||'正在读取…')}</p>`;return}
 if(!$('composer')){
  $('main').innerHTML=`<section class="runHeading"><div><h1>今日工作台</h1><span id="runDate"></span></div>
   <button class="primary" id="openGoal" aria-expanded="false" aria-controls="goalBox">${svg('plus',17)}新增目标</button></section>
   <div id="goalBox" hidden>
   <form id="composer"><textarea id="request" rows="2" maxlength="6000" aria-label="经营目标" placeholder="补充一个经营目标或需求…"></textarea>
   <div class="composeBar"><button id="submitRequest" title="提交需求（Enter）" aria-label="提交需求">${svg('arrow',22)}</button></div></form></div>
   <div id="deskAlert"></div><div id="runNotice" role="status" aria-atomic="true"></div>
   <div id="runMetrics"></div><div class="runGrid"><section class="runBoard" aria-label="自动化运行中心"><div id="runBoard"></div></section>
    <div class="runSide"><div id="runAlbum"></div><div id="runInbox"></div><div id="decisionDesk"></div></div></div>
   <section class="feed"><div id="deskTabs" role="group" aria-label="工作进展"></div><div id="deskBody"></div></section>`;
  const input=$('request');input.value=requestText;
  $('openGoal').onclick=()=>{
   const box=$('goalBox');box.hidden=!box.hidden;
   $('openGoal').setAttribute('aria-expanded',String(!box.hidden));
   if(!box.hidden)input.focus();
  };
  if(requestText)$('openGoal').click();
  runDesk.open();
  input.oninput=()=>{requestText=input.value;$('submitRequest').disabled=!requestText.trim();input.style.height='auto';input.style.height=input.scrollHeight+'px'};
  input.oninput();
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();$('composer').requestSubmit()}};
  $('composer').onsubmit=async e=>{
   e.preventDefault();if(!requestText.trim()||workSaving)return;
   const detail=requestText;const submit=$('submitRequest');submit.disabled=true;
   if(await workSave('goal',{detail})){
    if(requestText===detail){requestText='';input.value='';if($('goalBox')&&!$('goalBox').hidden)$('openGoal').click()}
    focusId='';deskTab='pending';if(page===12)renderDesk();
   }
   if(input.isConnected)input.oninput();
  };
  $('deskTabs').onclick=e=>{const tab=e.target.closest('[data-tab]');if(tab){focusId='';deskTab=tab.dataset.tab;renderDesk();$('deskTabs').querySelector('[aria-pressed=true]').focus({preventScroll:true})}};
 }
 const error=workError||workData.operationError;
 $('deskAlert').innerHTML=error?`<p class="alert">${h(error)}</p>`:'';
 renderDesk();
}
function factoryForm(factory,item={}){
 const draftOnly=!!item.runId&&factory==='content';
 const f=factoryMap[factory],parent=taskBy(item.parentId),locked=!!item.childId;
 const visual=['design','software'].includes(factory),tools=factory==='design'?studio.themes:studio.tools;
 const project=workData.projects.find(p=>p.id===(item.projectId||(!item.id&&focusId)));
 const op=item.opportunityId||project?.opportunityId||(!item.id&&focusId);
 const picker=(list,current)=>list.map(x=>`<option value="${h(x.id)}" ${x.id===current?'selected':''}>${h(x.name)}</option>`).join('');
 const context=parent?`<details class="upstream"><summary>上游 · ${factoryMap[parent.factory].name} / ${h(parent.title)}</summary><p>${h(parent.output||parent.detail)}</p>${linkTo(parent.artifactUrl)}${factoryButton('parent','查看上游任务',parent.id)}</details>`:'';
 $('dialog').innerHTML=`<form id="factoryForm">${title((locked?'查看':item.id?'编辑':'新建')+f.name+'任务',btn('close',icon(12,20),'plain'))}${context}<fieldset ${locked?'disabled':''}>
 <label class="wide">任务名称 *<input name="title" required maxlength="160" value="${h(item.title||'')}"></label>
 <label>任务类型<select name="kind">${choices(f.kinds,item.kind)}</select></label><label>状态<select name="status">${choices(factoryStatus,item.status)}</select></label>
 ${workData.opportunities.length?`<label>关联商机<select name="opportunityId"><option value="">暂不关联</option>${picker(workData.opportunities,op)}</select></label>`:''}
 ${workData.projects.length?`<label>关联项目<select name="projectId"><option value="">暂不关联</option>${picker(workData.projects,project?.id)}</select></label>`:''}
 ${visual?`<label class="wide">${factory==='design'?'品牌配色':'可运行模板'}<select name="tool">${choices(tools,item.tool)}</select></label>`:''}
 <label class="wide">任务需求<textarea name="detail" maxlength="6000" rows="4">${h(item.detail||'')}</textarea><small id="materialTip"></small></label>
 <div class="factory-actions wide">${factoryButton('generate',factory==='data'?'本地分析':'生成初稿')}${factoryButton('ai','本机 AI 生成')}${factory==='data'?factoryButton('gaps','汇总商机信号'):''}</div>
 <label class="wide">交付成果<textarea name="output" maxlength="12000" rows="5">${h(item.output||'')}</textarea></label>
 <label class="wide">来源 / 产物链接<input name="artifactUrl" type="url" maxlength="2000" placeholder="https://" value="${h(item.artifactUrl||'')}"></label></fieldset>
 <div class="factory-actions">${factoryButton('package',visual?'导出工作说明':'导出文稿')}${visual?factoryButton('preview','交互预览')+factoryButton('html','下载 HTML'):''}${factory==='content'?factoryButton('clip','剪辑视频')+factoryButton('share','多平台分发'):''}</div>
 <div id="workError" class="red" role="alert"></div><div class="foot">${btn('close','关闭')}${locked?'':'<button class="primary">保存任务</button>'}</div></form>`;
 if(draftOnly)$('dialog').innerHTML=`<form id="factoryForm">${title('获客草稿',btn('close',icon(12,20),'plain'))}
  <label>标题<input name="title" required maxlength="160" value="${h(item.title)}"></label>
  <label>正文与脚本<textarea name="output" rows="12" maxlength="12000">${h(item.output)}</textarea></label>
  <div class="factory-actions">${factoryButton('ai','本机 AI 改写')}${factoryButton('package','导出')}${factoryButton('clip','剪辑视频')}${factoryButton('share','分发')}</div>
  <div id="workError" class="red" role="alert"></div><div class="foot">${btn('close','取消')}<button class="primary">保存草稿</button></div></form>`;
 if(!$('dialog').open)$('dialog').showModal();
 const form=$('factoryForm'),fields=form.elements;
 const read=()=>({...item,...Object.fromEntries(new FormData(form)),factory});
 function tips(){
  $('materialTip').textContent=({data:fields.kind.value.startsWith('Ads')?'每行：活动名,花费,曝光,点击,线索':'每行一条原文',design:'成果前四行：标题、说明、步骤、按钮',software:'HTML 仅导出所选模板',content:''})[factory];
 }
 if(!draftOnly){tips();fields.kind.onchange=tips;}
 form.onsubmit=async e=>{
  e.preventDefault();if(locked||!await workSave('factory',read()))return;
 };
 form.onclick=async e=>{
  const b=e.target.closest('[data-factory]');if(!b)return;
  const a=b.dataset.factory,x=read(),err=$('workError');
  if(a==='parent')return factoryForm(parent.factory,parent);
  if(a==='clip')return openClip(x.output);
  if(!x.title?.trim())return fields.title.focus();
  err.textContent='';
  if(a==='generate'){fields.output.value=studio.draft(x);return}
  if(a==='gaps'){
   const rows=workData.factories.filter(t=>t.id!==item.id&&t.factory==='data'&&(!x.opportunityId||t.opportunityId===x.opportunityId)&&(!x.projectId||t.projectId===x.projectId)&&t.detail);
   if(!rows.length){err.textContent='还没有其他匹配的数据任务。请先保存评价、竞品或广告记录。';return}
   const lines=rows.flatMap(t=>t.detail.split('\n').filter(Boolean).map(line=>`[${t.kind} · ${t.title}] ${line}`));
   fields.kind.selectedIndex=3;tips();fields.detail.value=lines.join('\n').slice(0,6000);
   fields.output.value=studio.draft(read());return;
  }
  if(a==='ai'){
   const original=fields.output.value;b.disabled=true;b.textContent='生成中…';
   try{
    const r=await fetch('/api/suggest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({factory,phase:x.kind,context:x.detail,offer:[x.title,x.tool].filter(Boolean).join(' · ')})});
    const data=await r.json();if(!r.ok)throw Error(data.error);
    if(original===fields.output.value)fields.output.value=data.reply;
    else err.textContent='编辑期间已修改原稿，保留你的改动。';
   }catch(ex){err.textContent=ex.message}
   finally{b.disabled=false;b.textContent=draftOnly?'本机 AI 改写':'本机 AI 生成'}
  }
  if(a==='package')studio.download(x.title+'.md',visual?`# ${x.title} / ${x.kind}\n${factory==='design'?'请依据以下需求设计高保真页面，给出桌面与移动交互。':'请实现以下工具，提供可运行源码、启动步骤和验收测试。'}\n${x.tool}\n${x.detail}\n${x.output||studio.draft(x)}`:x.output||studio.draft(x));
  if(a==='html')studio.download(x.title+'.html',studio.build(x).html,'text/html');
  if(a==='preview'){
   const p=studio.build(x),panel=popup('交互预览',`<style>${p.css}</style>${p.body}`);
   studio.run(panel.querySelector('.tryout'));
  }
  if(a==='share')return distribute(x);
 };
}
function popup(label,body){
 const el=document.createElement('dialog');
 el.innerHTML=title(label,'<button class="plain" aria-label="返回编辑">'+icon(12)+'</button>')+body;
 document.body.append(el);el.querySelector('button').onclick=()=>el.close();
 el.onclose=()=>el.remove();el.showModal();return el;
}
async function distribute(x){
 const el=popup('多平台分发',`<label>本次发布正文<textarea rows="9" maxlength="12000">${h((x.output||studio.draft(x)).split('\n\n剪辑脚本')[0])}</textarea></label>
 <div class="factory-actions"><button id="copyText">复制正文</button><button id="exportText">导出正文</button></div>
 <form><div id="targets"></div><p class="info" role="status">正在读取渠道…</p></form>`);
 const area=el.querySelector('textarea'),status=el.querySelector('p'),form=el.querySelector('form');
 el.querySelector('#copyText').onclick=async()=>{try{await navigator.clipboard.writeText(area.value);status.textContent='已复制'}catch{area.select();status.textContent='请手动复制选中的正文'}};
 el.querySelector('#exportText').onclick=()=>studio.download(x.title+'.txt',area.value);
 try{
  const r=await fetch('/api/channels');if(!r.ok)throw Error();
  const targets=await r.json();
  if(!targets.length){status.textContent='尚未连接 Postiz。可复制到公众号、小红书等平台，或按启动说明配置批量分发。';return}
  el.querySelector('#targets').innerHTML=`<div class="chips">${targets.map(t=>`<label class="check"><input type="checkbox" name="ids" value="${h(t.id)}">${h(t.type)} · ${h(t.id.slice(-6))}</label>`).join('')}</div><div class="foot"><button value="draft">提交草稿</button><button value="now" class="primary">立即发布</button></div>`;
  status.textContent='选择一个或多个渠道，只提交上方正文。';
 }catch{status.textContent='渠道读取失败，仍可导出正文。'}
 form.onsubmit=async e=>{
  e.preventDefault();
  const mode=e.submitter.value,ids=new FormData(form).getAll('ids');
  if(!ids.length||!area.value.trim()){status.textContent='请选择账号并填写正文';return}
  if(mode==='now'&&!confirm(`确认向选中的 ${ids.length} 个账号公开发布当前正文？`))return;
  const buttons=form.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
  status.textContent='提交中…';
  try{
   const r=await fetch('/api/channels',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids,content:area.value,mode})});
   const data=await r.json();if(!r.ok)throw Error(data.error);
   status.textContent=`Postiz 已接收${mode==='draft'?'草稿':'发布请求'}，请到平台核对状态。回执：${data.receipts.join('、')}`;
  }catch(ex){status.textContent=ex.message}
 };
}
function openClip(script){
 const el=popup('裁剪本地视频',`<input type="file" accept="video/*"><video controls playsinline style="width:100%;max-height:38vh"></video>
 <form><fieldset><label>开始（秒）<input type="number" min="0" step="any" name="start" value="0" required></label><label>结束（秒）<input type="number" min="0" step="any" name="end" required></label></fieldset>
 <details><summary>根据口播字幕推荐剪辑区间</summary><label>时间轴（秒）与字幕<textarea rows="3" maxlength="4500" placeholder="0–5 开场介绍&#10;5–15 关键演示"></textarea></label>
 <button type="button" id="cutAI">本机 AI 推荐片段</button></details>
 <p class="info">按播放速度在本机裁剪，请保持此页面打开。</p><button class="primary" disabled>导出 WebM</button></form>`);
 const video=el.querySelector('video'),form=el.querySelector('form'),file=el.querySelector('input'),info=el.querySelector('p'),button=form.querySelector('.primary');
 el.querySelector('#cutAI').onclick=async e=>{
  const transcript=form.querySelector('textarea').value.trim(),trigger=e.currentTarget;
  if(!transcript||!Number.isFinite(video.duration)){info.textContent='请先选视频并填写带时间的字幕。';return}
  trigger.disabled=true;info.textContent='正在根据字幕与成稿选择片段…';
  try{
   const r=await fetch('/api/suggest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({factory:'clip',phase:'视频时长 '+video.duration+' 秒',offer:script.slice(0,1400),context:transcript})});
   const result=await r.json();if(!r.ok)throw Error(result.error);
   const [from,to]=JSON.parse(result.reply);
   if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to>video.duration||to<=from)throw Error('未得到有效区间，请手动选择。');
   form.elements.start.value=from;form.elements.end.value=to;video.currentTime=from;
   info.textContent='已填入推荐区间，请预览后导出。';
  }catch(ex){info.textContent=ex instanceof SyntaxError?'未识别到区间，请手动选择。':ex.message}
  finally{trigger.disabled=false}
 };
 let url,rec,stream,timer;
 function finish(){
  clearInterval(timer);video.pause();if(rec?.state==='recording')rec.stop();
  stream?.getTracks().forEach(t=>t.stop());video.controls=true;file.disabled=false;button.disabled=false;
 }
 el.addEventListener('close',()=>{finish();if(url)URL.revokeObjectURL(url)});
 file.onchange=()=>{
  if(!file.files[0])return;
  if(url)URL.revokeObjectURL(url);
  video.src=url=URL.createObjectURL(file.files[0]);button.disabled=true;
 };
 video.onerror=()=>{info.textContent='无法解码这段视频，请换用浏览器支持的文件。'};
 video.onloadedmetadata=()=>{
  if(!video.captureStream||!window.MediaRecorder||!MediaRecorder.isTypeSupported('video/webm')){info.textContent='当前浏览器不支持录制 WebM，请使用桌面版 Edge 或 Chrome。';return}
  form.elements.end.value=video.duration;button.disabled=false;
 };
 form.onsubmit=async e=>{
  e.preventDefault();
  const start=+form.elements.start.value,end=+form.elements.end.value;
  if(!(start<end&&end<=video.duration)){info.textContent='请检查起止时间。';return}
  button.disabled=file.disabled=true;video.controls=false;video.pause();
  try{
   video.currentTime=start;
   if(video.seeking)await new Promise(resolve=>video.addEventListener('seeked',resolve,{once:true}));
   if(!el.open)return;
   const chunks=[];stream=video.captureStream();rec=new MediaRecorder(stream,{mimeType:'video/webm'});
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onstop=()=>{
    if(!el.open)return;
    if(chunks.length)studio.download('OWT-片段.webm',new Blob(chunks,{type:'video/webm'}));
    info.textContent=chunks.length?'已导出，请检查画面与声音。':'未录到画面。';
   };
   rec.start();await video.play();
   timer=setInterval(()=>{info.textContent=`正在裁剪 · ${video.currentTime.toFixed(1)} / ${end} 秒`;if(video.ended||video.currentTime>=end||!el.open)finish()},45);
  }catch{finish();info.textContent='录制失败，请检查视频格式。'}
 };
}
function factoryAction(label,body,submit,save){
 $('dialog').innerHTML=`<form id="factoryAction">${title(label,btn('close',icon(12,20),'plain'))}<fieldset>${body}</fieldset><div class="red" id="workError" role="alert"></div><div class="foot">${btn('close','取消')}<button class="primary">${submit}</button></div></form>`;
 if(!$('dialog').open)$('dialog').showModal();$('factoryAction').onsubmit=e=>{e.preventDefault();save(Object.fromEntries(new FormData(e.currentTarget)))};
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-factory]');if(!b)return;
 const action=b.dataset.factory,id=b.dataset.id,item=workData?.factories?.find(x=>x.id===id);
 if(action==='focus'){focusId=id;navigateTo(12);return}
 if(!item)return;
 if(action==='open')return openOutcome(item);
 if(action==='edit')return factoryForm(item.factory,item);
 if(action==='convert')return workSave(action,{id}).then(ok=>{if(ok)decisions.dossier(taskBy(id).opportunityId)});
 if(action==='archive')return workSave(action,{id});
 if(action==='previewFile'){
  const p=studio.build(item),panel=popup(item.factory==='design'?'页面原型':item.tool,`<style>${p.css}</style>${p.body}`);
  studio.run(panel.querySelector('.tryout'));return;
 }
 if(action==='downloadFile')return studio.download(item.title+'-'+(item.factory==='design'?'原型':item.tool)+'.html',studio.build(item).html,'text/html');
 if(action==='feedback')return factoryAction('客户反馈',`<label>客户代号<input name="customer" required maxlength="80"></label><label>获客渠道<input name="channel" required maxlength="60"></label><label class="wide">客户原话<textarea name="text" required rows="4" maxlength="2000"></textarea></label><small class="wide">保存后建立待评估商机。</small>`,'保存反馈',async v=>{if(await workSave('feedback',{id,...v})){focusId='';deskTab='active';factoryRender()}});
});
