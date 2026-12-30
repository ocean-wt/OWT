'use strict';
const personalDesk=(()=>{
 let tab='兼职',expanded=false;
 const tabs=['兼职','社区活动','我的进度'];
 const rates=r=>({
  estimate:r?.estimate&&r.price&&r.quantity&&r.pass?(r.price*r.quantity*r.pass/100-r.cost)/r.estimate:null,
  actual:r?.hours?(r.cash-r.cost)/r.hours:null
 });
 const fmtRate=v=>v==null?'—':money(round(v))+'/时';
 function panel(g){
  if(!g)return '';
  const visible=g.rows.filter(r=>tab==='我的进度'?r.record:
   !r.expired&&!['不参与','已结束'].includes(r.record?.phase)&&(tab==='社区活动')===(r.kind==='社区活动'));
  visible.sort((a,b)=>Number(a.stale)-Number(b.stale)||
   (rates(b.record).estimate??-Infinity)-(rates(a.record).estimate??-Infinity)||Number(!!b.change)-Number(!!a.change));
  const controls=tabs.map(t=>`<button class="link" aria-pressed="${tab===t}" data-gtab="${t}">${t}</button>`).join('');
  const sources=[...g.manual,...g.sources];
  return `<section class="card gigdesk">
   ${title('个人任务',`<div class="actions"><button class="link" data-gig="refresh" ${g.running?'disabled':''}>${g.running?'检查中…':'检查更新'}</button><button class="plain" data-gig="new">登记任务</button></div>`)}
   <div class="gig-tabs">${controls}</div>
   ${g.error?'<p class="red">'+h(g.error)+'</p>':''}
   ${visible.map(row).join('')||'<p class="info">'+(tab==='我的进度'?'尚未登记':g.running?'正在读取公开来源…':'暂无可展示记录，受限来源请在平台核实')+'</p>'}
   <div class="gig-gates">${g.manual.map(r=>outside(r,r.name)).join('')}<small>本人登录核实</small></div>
   <details id="gigSources" ${expanded?'open':''}><summary>来源与状态　${h(g.checked||'等待首次检查')}　${g.sources.filter(r=>r.failed).length} 项未读到</summary>
   ${sources.map(s=>`<div class="sourceRow">${outside(s,s.name)}<span class="${s.failed?'red':''}">${h(s.note)}</span><small>${h(s.success||'')}</small></div>`).join('')}</details></section>`;
 }
 function row(x){
  const r=x.record,rate=rates(r);
  const info=[x.platform,x.expired?'已过期':x.stale?'上次记录 · 需复核':x.change,x.kind,x.until?'截止 '+x.until:'',r?.phase==='待核实'&&x.kind.endsWith('待核实')?'':r?.phase].filter(Boolean);
  return `<article class="gig-item"><div><b>${x.url?outside(x):h(x.title)}</b><small>${h(info.join(' · '))}</small>
   ${x.info?'<small>'+h(x.info)+'</small>':''}
   ${r?`<small>提交 ${r.submitted} · 通过 ${r.accepted}${x.kind==='社区活动'?'':` · 预计 ${fmtRate(rate.estimate)} · 实际 ${fmtRate(rate.actual)} · 到账 ${money(r.cash)}${rate.estimate>=50?' · 预计达 ¥50/时':''}`}</small>`:''}</div>
   <div class="actions">${x.form&&!x.expired?outside({url:x.form},'社区回填'):''}${x.apply&&!x.expired?outside({url:x.apply},x.kind==='社区活动'?'赛事官网':'项目大厅'):''}<button class="link" data-gig="${h(x.id)}">${r?'更新进度':'记录进度'}</button></div></article>`;
 }
 function edit(x){
  const g=intel.gigs,rev=g.rev,r=x?.record||{},event=x?.kind==='社区活动';
  const field=(key,label,max=1e7,step='0.01',defaultValue=0)=>`<label>${label}<input type="number" name="${key}" min="0" max="${max}" step="${step}" value="${h(r[key]??defaultValue)}" required></label>`;
  const name=(k,l,n)=>`<label>${l}<input name="${k}" required maxlength="${n}"></label>`;
  $('dialog').innerHTML=`<form id="gig-form">${title(h(x?.title||'登记个人任务'),btn('close',icon(12,20),'plain'))}
   <fieldset>${x?'':name('platform','平台',60)+name('title','任务名称及轮次',130)}
   <label>进度<select name="phase">${g.phases.map(s=>`<option ${s===r.phase?'selected':''}>${s}</option>`).join('')}</select></label>
   ${field('submitted','已提交',1e7,1)}${field('accepted','审核通过',1e7,1)}
   ${event?'':field('price','每件单价（元）')+field('quantity','预计件数',1e7,1)+field('pass','预计通过率（%）',100,'0.01',0)+field('estimate','预计总工时')+field('cash','累计到账（元）')}
   ${field('hours','实际总工时')}${field('cost','另付成本（元）')}</fieldset>
   <p id="gig-rate"></p><small>${event?'活动积分与实物不计入现金。':'工时含学习、考核、返修。此处仅复盘，周结按到账流水核对。'}</small>
   <div class="red" id="gig-error" role="alert"></div><div class="foot">${btn('close','取消')}<button class="primary">保存</button></div></form>`;
  const form=$('gig-form');
  const value=()=>{
   const data=new FormData(form),v={rev,id:x?.id,phase:data.get('phase'),title:data.get('title')?.trim(),platform:data.get('platform')?.trim()};
   for(const k of ['price','quantity','pass','estimate','submitted','accepted','hours','cost','cash'])v[k]=Number(data.get(k));
   return v;
  };
  form.oninput=()=>{
   if(event)return;
   const p=rates(value());
   $('gig-rate').textContent='预计净时薪 '+fmtRate(p.estimate)+'　实际净时薪 '+fmtRate(p.actual);
  };
  form.oninput();
  form.onsubmit=async e=>{
   e.preventDefault();if(form.busy)return;form.busy=true;
   try{
    const response=await fetch('/api/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'gig',value:value()})});
    const result=await response.json();if(!response.ok)throw Error(result.error||'保存失败');
    if(form.isConnected)$('dialog').close();
    tab='我的进度';await loadIntel();toast('已保存进度');
   }catch(e){if(form.isConnected)$('gig-error').textContent=e.message}
   finally{form.busy=false}
  };
  $('dialog').showModal();
 }
 document.addEventListener('toggle',e=>{if(e.target.id==='gigSources'&&e.target.isConnected)expanded=e.target.open},true);
 document.addEventListener('click',e=>{
  const button=e.target.closest('[data-gtab],[data-gig]');
  if(!button||page!==6)return;
  if(button.dataset.gtab){tab=button.dataset.gtab;drawIntel();return}
  const id=button.dataset.gig;
  if(id==='refresh'){
   const before=intel.gigs.checked;
   loadIntel({type:'gigs'}).then(()=>{if(!intel.gigs.running&&before===intel.gigs.checked)toast('请间隔一分钟再检查')});
   return;
  }
  edit(intel.gigs.rows.find(x=>x.id===id));
 });
 return {panel,rates};
})();
