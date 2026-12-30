'use strict';
const marketRoutes=['research','bids','peers','brief','assistant','workspace','home'];
pathsForAssistant();
function pathsForAssistant(){document.addEventListener('DOMContentLoaded',()=>{paths[16]='M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7z'})}
const routes=['overview','directions','clients','finance','calendar','settings',...marketRoutes,'music'];
function marketRoute(){if(['#music/export','#music/release','#music/market'].includes(location.hash))return 13;if(/^#music\/(?:order\/)?[0-9a-f-]{36}$/.test(location.hash))return 13;if(location.hash==='#factories')history.replaceState(null,'','#home');const i=routes.indexOf(location.hash.slice(1));return i<0?12:i}
let intel,marketSerial=0,poll,archiveDay='',bidDir=-1,bidMode=0,bidQuery='',bidLimit=12;
const outside=(r,label=r.title)=>`<a target="_blank" rel="noopener noreferrer" href="${h(r.url)}">${h(label)} ↗</a>`;
const thisMonth=r=>r.published>=day(-29)&&r.published<=day();
const converted=r=>r.id&&(db.records.find(x=>x.bidId===r.id)||workData?.opportunities.find(x=>x.bidId===r.id||r.url&&r.url===x.url));
const activeBid=r=>thisMonth(r)&&!r.noSub&&!r.reference&&!r.expired&&r.mark!=='hide'&&!converted(r);
const storyList=rows=>rows.length?rows.map(r=>`<div class="story"><small>${h(r.published)}</small>${outside(r)}</div>`).join(''):'<p class="info">暂无匹配记录</p>';
const waiting='正在读取公开数据…';
async function loadIntel(action){
 const seq=++marketSerial;
 clearTimeout(poll);
 try{
  const response=action?await fetch('/api/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)}):await fetch('/api/intel'+(archiveDay?'?day='+archiveDay:''));
  if(!response.ok)throw Error();
  const result=await response.json();
  if(seq!==marketSerial)return;
  intel=result;
  if(page<6||page>=10)return;
  if(action?.type==='refresh'&&!intel.running)toast('请间隔一分钟再更新');
  if(action?.type==='brief')toast('已用本地数据重新生成今日简报');
  if(!$('dialog').open&&document.activeElement!==$('bidQuery'))drawIntel();
  if(intel.running||intel.gigs?.running||$('dialog').open||document.activeElement===$('bidQuery'))poll=setTimeout(()=>loadIntel(),2200);
  else poll=setTimeout(()=>loadIntel(),60000);
 }catch{
  if(page>=6&&seq===marketSerial){
   if($('marketStatus'))$('marketStatus').innerHTML='连接失败，请检查服务。'+btn('mi-retry','重试','link');
   else if($('market'))$('market').innerHTML=btn('mi-retry','连接失败，点击重试');
  }
 }
}
function marketPage(){
 $('mode').innerHTML=page===9?'':btn('page9',svg('book',16)+'每日简报','plain');
 $('main').innerHTML=`<div class="top"><div><h1>${pages[page]}</h1><small id="marketStatus">${waiting}</small></div><div class="actions" id="marketActions"></div></div><div id="market"></div>`;
 if(intel)drawIntel();
 loadIntel();
}
function drawIntel(){
 const bad=intel.sources.filter(s=>s.error),open=$('sources')?.open;
 $('marketStatus').textContent=intel.running?intel.progress||waiting:`${intel.updated?'更新于 '+intel.updated:'尚未采集'}`;
 $('marketActions').innerHTML=intel.running?'<span class="badge">采集中</span>':btn('mi-refresh',icon(11)+'立即采集','primary');
 const sourceBox=`<details class="card sources" id="sources" ${open?'open':''}><summary>采集记录　${intel.sources.length-bad.length} / ${intel.sources.length} 项成功</summary><p class="info">每天 09:00（上海）采集，离线时当天补采。采购公告按关键词抽样，采集失败时保留上次结果。</p>${intel.sources.map(s=>`<div class="sourceRow">${outside(s,(s.type==='search'?'招标 · ':'')+s.name)}<span class="${s.error?'red':'green'}">${h(s.error||'读取 '+s.valid+' 条')}</span><small>上次成功　${s.success||'暂无'}</small></div>`).join('')}</details>`;
 const warn=[intel.error,bad.length?'本轮读取失败，可能包含历史数据 · '+bad.map(s=>s.name).join('、'):'',intel.detailErrors?`${intel.detailErrors} 条详情读取失败`:''].filter(Boolean);
 $('market').innerHTML=(warn.length?`<p class="alert">${h(warn.join('　'))}</p>`:'')+[research,bids,peersPage,briefPage][page-6]()+sourceBox;
 if(page===7)showBids();
}
function research(){
 const rows=intel.bids.filter(thisMonth),max=Math.max(...intel.counts.map(x=>x.total),1);
 const metrics=[['采购样本',rows.length,'近 30 天 · 按公告去重'],['已读详情',rows.filter(r=>r.checked).length,'已取得原始公告详情'],['待筛选商机',rows.filter(activeBid).length,'含提交时间待核实项目'],['行业动态',intel.news.length,'国家能源局 · 近 30 天']];
 return personalDesk.panel(intel.gigs)+`<div class="kpis">${metrics.map(([label,n,hint],i)=>`<button class="card k" data-act="mi-stat${i}"><span><em class="ic c${i}">${icon([13,8,9,4][i],17)}</em>${label}</span><strong>${n}</strong><small>${hint}</small></button>`).join('')}</div>
 <div class="grid"><section class="card">${title('采购需求',more(7))}
 <div class="rank head"><span>业务方向</span><span>近 30 天</span><span>近 7 天</span><span>已核对</span></div>
 ${intel.counts.slice().sort((a,b)=>b.total-a.total).map(r=>btn('mi-dir'+r.i,`<span>${dot(r.i)}${r.name}</span><span><i style="width:${r.total/max*100}%;background:${colors[r.i]}"></i><b>${r.total}</b></span><span>${r.week}</span><span>${rows.filter(x=>x.checked&&x.tags.some(t=>t.i===r.i)).length}</span>`,'rank')).join('')}
 <small class="caption">按标题抽样，同一公告可匹配多个方向。</small></section>
 <section class="card" id="energyNews">${title('能源行业动态','<small>国家能源局</small>')}${storyList(intel.news.slice(0,5))}<details><summary>更多动态</summary>${storyList(intel.news.slice(5))}</details></section></div>`;
}
const modes=['待筛选','全部样本','能源相关','宁夏地区','已收藏','已忽略','已到期','已转线索','仅供参考','已读详情'];
function bids(){
 return `<section class="card"><div class="filters"><input id="bidQuery" aria-label="搜索公告" value="${h(bidQuery)}" placeholder="搜索公告、采购人或地区"><select id="bidDir" aria-label="方向"><option value="-1">全部方向</option>${opts(dirs,bidDir)}</select><select id="bidMode" aria-label="状态">${opts(modes,bidMode)}</select>${btn('mi-reset','重置')}</div>
 <div id="bidList"></div></section>`;
}
function showBids(){
 const rows=intel.bids.filter(r=>[activeBid(r),thisMonth(r),thisMonth(r)&&r.energy,thisMonth(r)&&r.region.includes('宁夏'),r.mark==='save',r.mark==='hide',r.expired,!!converted(r),r.reference||r.noSub,thisMonth(r)&&r.checked][bidMode]
 &&(bidDir<0||r.tags.some(t=>t.i===bidDir))&&[r.title,r.buyer,r.region].join(' ').toLowerCase().includes(bidQuery.trim().toLowerCase()));
 $('bidList').innerHTML=`<p class="info">${rows.length} 条　·　期限和资质以原文为准</p>`+
 (rows.length?rows.slice(0,bidLimit).map(bidRow).join(''):'<div class="empty">暂无匹配公告</div>')+
 (rows.length>bidLimit?btn('mi-more','再看 12 条'):'');
}
function bidRow(r){
 const done=converted(r),tags=r.tags.map(t=>h(t.word)).join(' · ');
 return `<article class="bid"><div class="score ${!r.score?'off':''}"><strong>${r.score||'—'}</strong><small>${r.expired?'已到期':r.reference?'参考':'匹配分'}</small></div><div>
 <h3>${outside(r)}</h3><small>${h(r.region||'地区未知')}　·　${h(r.buyer||'采购人待核实')}　·　${r.published} 发布</small>
 <div class="chips">${r.energy?'<em class="tag ok">能源</em>':''}<em class="tag">${tags}</em><span>预算 ${r.budget?money(r.budget):'待核实'}</span><span>${r.time?r.kind+' '+r.time:'提交时间待核实'}</span>${r.seen!==day()?`<span>上次检索命中 ${r.seen}</span>`:''}</div>
 <details><summary>${r.score?'评分依据　·　':''}${h(r.action)}</summary>${r.score?r.reasons.map(([t,v])=>`<small>${h(t)}　+${v}</small>`).join(''):''}<small>预算不计入收入或报价。</small></details>
 <div class="actions">${btn('assist-'+r.id,r.noSub?'研究同类需求':'分析商机','link')}${done?'<span class="badge">已转线索</span>':r.score&&!r.noSub?btn('mi-lead'+r.id,'纳入商机','link'):''}${btn('mi-save'+r.id,r.mark==='save'?'取消收藏':'收藏','link')}${btn('mi-hide'+r.id,r.mark==='hide'?'恢复':'忽略','link')}</div></div></article>`;
}
function peersPage(){
 return `<div class="peerGrid">${intel.products.map(p=>{
  const r=p.releases[0];
  return `<section class="card">${title(p.name,`<em class="tag">${dirs[p.dir]}</em>`)}<p>${p.focus}</p>
  <div class="idea"><small>服务假设</small>${h(p.idea)}</div>
  ${r?`<p>${outside(r)}　${r.published}</p><small>${h(r.note||'')}</small><details><summary>历史版本</summary>${storyList(p.releases.slice(1))}</details>`:'<small>暂无正式版本信息</small>'}</section>`;
 }).join('')}</div><p class="info">版本来源：GitHub Releases · 服务假设为预设内容</p>`;
}
function briefPage(){
 const b=intel.brief;
 if(!b)return `<div class="card empty">首次采集后自动生成简报${btn('mi-brief','用现有数据生成')}</div>`;
 const warnings=[b.warning,b.failed.length?'未能更新 '+b.failed.join('、'):'',b.detailErrors?'详情读取失败 '+b.detailErrors+' 条':''].filter(Boolean);
 return `<div class="filters briefTools"><select id="archive" aria-label="简报日期">${intel.dates.map(d=>`<option ${d===b.day?'selected':''}>${d}</option>`).join('')}</select>${btn('mi-brief','重算今日简报')}${btn('mi-download',icon(10)+'下载简报')}</div>
 <section class="card report" id="report"><small>OWT　/　${b.day}　·　${b.generated.slice(-5)} 生成</small>
 <h2>今日先做这件事</h2><p>${h(b.plan)}</p>
 <p>近 30 天待筛选 ${b.total} 条。含提交时间待核实项目。真实账本待跟进 ${b.follow.length} 项。</p>
 ${warnings.length?`<p class="alert">${h(warnings.join('　'))}</p>`:''}
 ${b.personal?.length?'<h3>个人任务与活动</h3>'+b.personal.map(r=>`<div class="story">${outside(r)}<small>${h(r.kind)} · ${h(r.change)}</small></div>`).join(''):''}
 <h3>优先核对的采购公告</h3>${b.top.map(r=>`<div class="story">${outside(r)}<small>${r.score} 分　·　${r.time?r.kind+' '+r.time:'提交时间待核实'}　·　${r.action}</small></div>`).join('')||'暂无候选'}
 <h3>真实客户跟进</h3>${b.follow.map(r=>`<p>${h(r.follow)}　${h(r.name)}　${h(r.next||'确认下一步')}</p>`).join('')||'没有到期的跟进记录'}
 <h3>行业动态</h3>${storyList(b.news)}
 <h3>近七天产品发布</h3>${storyList(b.releases)}
 <h3>采购样本 · 近 30 天 / 近 7 天</h3><div class="chips">${b.counts.map(([name,total,week])=>`<span>${name}　${total} / ${week}</span>`).join('')}</div>
 <small class="caption">采集时间 ${b.updated||'暂无'}　·　按标题匹配，可跨方向重复。仅覆盖部分公开公告。</small></section>`;
}
function goBids(dir,mode){
 bidDir=dir;bidMode=mode;bidQuery='';bidLimit=12;
 document.querySelector('nav [data-act="page7"]').click();
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-act]')?.dataset.act;
 if(!a?.startsWith('mi-'))return;
 if(a==='mi-retry')return loadIntel();
 if(a==='mi-refresh'||a==='mi-brief'){archiveDay='';return loadIntel({type:a.slice(3)})}
 if(a.startsWith('mi-dir'))return goBids(+a.slice(6),1);
 if(a.startsWith('mi-stat'))return a.endsWith('3')?$('energyNews').scrollIntoView():goBids(-1,[1,9,0][+a.at(-1)]);
 if(a==='mi-more'){bidLimit+=12;return showBids()}
 if(a==='mi-reset')return goBids(-1,0);
 if(a==='mi-download'){
  const copy=$('report').cloneNode(true);
  copy.querySelectorAll('a').forEach(x=>x.append(' '+x.href));
  copy.querySelectorAll('p,div,h2,h3,small,span,a').forEach(x=>x.append('\n'));
  const link=document.createElement('a');
  link.download='创业简报-'+intel.brief.day+'.txt';link.href=URL.createObjectURL(new Blob(['\ufeff'+copy.textContent],{type:'text/plain;charset=utf-8'}));link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);return;
 }
 const r=intel.bids.find(x=>x.id===a.slice(7));if(!r)return;
 if(a.startsWith('mi-lead')&&!converted(r)){
  return workForm('opportunity',{bidId:r.id,name:(r.buyer||r.title).slice(0,120),source:'公开采购',url:r.url,follow:day(),next:r.action,pain:r.scope||r.title});
 }
 const mark=a.slice(3,7);
 if(['save','hide'].includes(mark))loadIntel({type:'mark',id:r.id,value:r.mark===mark?'':mark});
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='archive'){archiveDay=el.value;loadIntel()}
 if(['bidDir','bidMode'].includes(el.id)){bidDir=+$('bidDir').value;bidMode=+$('bidMode').value;bidLimit=12;showBids()}
});
document.addEventListener('input',e=>{if(e.target.id==='bidQuery'){bidQuery=e.target.value;bidLimit=12;showBids()}});
