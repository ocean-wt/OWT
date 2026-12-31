'use strict';
const runDesk=(()=>{
 const icons={lyrics:'write',charts:'data',sample:'music',gigs:'target',market:'signal',brief:'book',work:'columns'};
 const labels={done:'已完成',waiting:'待执行',partial:'部分失败',error:'失败',paused:'已暂停',running:'运行中'};
 const lang={zh:'中文',en:'英语',ko:'韩语'};
 let data,filter='all',serial=0,history=[],saving=false,selected='',albumKey='';
 const issue=t=>['error','partial'].includes(t.status);
 const play='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><path d="M3 2v12l10-6z"/></svg>试听';
 const status=t=>`<span class="runState rs-${t.status}"><i></i>${labels[t.status]}</span>`;
 const link=(url,name)=>`<a href="${h(url)}" data-run-link>${h(name)}${svg('out',15)}</a>`;
 const format=at=>!at?'—':at.startsWith(data.today)&&at.length>10?at.slice(11):at.slice(5);
 const task=key=>data.tasks.find(t=>t.key===key);
 const compact=(key,label,value,icon,sub='')=>`<button class="runStat" data-run="${key}"><span>${label}</span><b>${value}${sub}</b>${icon}</button>`;
 function metrics(){
  const {tasks,week,added}=data,total=tasks.length,done=tasks.filter(t=>t.status==='done').length;
  const ring=`<svg class="runRing" width="40" height="40" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="17" fill="none" stroke="var(--rim)" stroke-width="4"/><circle cx="21" cy="21" r="17" fill="none" stroke="currentColor" stroke-width="4" pathLength="100" stroke-linecap="round" stroke-dasharray="${100*done/total} 100" transform="rotate(-90 21 21)"/></svg>`;
  const faults=tasks.filter(issue).length;
  return compact('all','今日完成',done,ring,`<small>/ ${total}</small>`)+
   compact('added','今日新增',Object.values(added).reduce((a,b)=>a+b,0),svg('spark',21))+
   compact('fault','运行异常',faults,svg('signal',22))+
   compact('cash','本周业务净收',week.count?money(week.net/100):'—',svg('data',21));
 }
 function board(){
  const items=data.tasks.filter(t=>filter==='all'||(filter==='fault'?issue(t):filter===t.status));
  return `<div class="runTitle"><h2>自动化运行</h2><button data-run="history">${svg('clock',16)}运行历史</button></div>
   <div class="runTabs" role="group" aria-label="按任务状态筛选">${[['all','全部'],['running','运行中'],['fault','异常'],['paused','暂停']].map(([id,name])=>`<button aria-pressed="${filter===id}" data-run="${id}">${name}</button>`).join('')}</div>
   <div class="runCols"><span>任务</span><span>最近执行</span><span>结果</span><span>状态</span></div>
   ${items.map(t=>`<button data-run="${t.key}" class="runRow"><span class="runName"><i>${svg(icons[t.key],18)}</i>${h(t.label)}</span><time>${h(format(t.at))}</time><span class="runResult">${h(t.result||t.reason||t.next)}</span>${status(t)}${icon(15,15)}</button>`).join('')||'<p class="runEmpty">当前没有匹配的任务</p>'}`;
 }
 function album(){
  const {song:s,catalog:c}=data;
  const preview=s?.preview,lyrics=task('lyrics');
  const cover=`<svg class="runArt" viewBox="0 0 128 128" aria-hidden="true">
   <defs><linearGradient id="sundown" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="#635ac1"/><stop offset=".53" stop-color="#edaa9e"/><stop offset=".78" stop-color="#ffcf99"/></linearGradient></defs>
   <path fill="url(#sundown)" d="M0 0h128v128H0z"/><circle cx="84" cy="54" r="21" fill="#fff0c5"/>
   <path d="m0 62 25-7 23 12 18 1 22 9 40-22v73H0" fill="#875796"/><path d="m0 51 34 17 13-3 15 7 23 9 43-10v57H0" fill="#534886"/>
   <path d="M0 78 Q29 73 68 82 L128 78V128H0Z" fill="#de988e"/>
   <path d="M0 81 55 84 22 87 78 92 7 96 63 100 0 116ZM128 69 84 85 121 87 60 100 93 102 38 115 0 109V128H128" fill="#302754"/>
   <path d="m10 14 15 0m-15 4 8 0M78 81h13m-16 2h13m-9 3h7" stroke="#fff5dc" stroke-width="1.5"/></svg>`;
  return `<section class="recordPanel"><div class="runTitle"><h2>数字唱片</h2>${link('#music','曲库 '+c.total)}</div>
    <div class="nowPlaying"><div class="sleeveArt">${cover}</div>
    <div><small>${s?s.day===data.today?'今日创作':'最近创作':'每日创作'}</small><b>${h(s?.title||(lyrics.disabled?'企划已暂停':'等待首稿'))}</b>
     <small>${s?h([lang[s.language],s.archived?'已归档':s.external?'已登记发布':({ready:'样歌就绪',queued:'制作中',failed:'样歌失败'})[s.sample]||'词稿就绪'].join(' · ')):'北京时间 09:00'}</small></div></div>
    <div class="runMusicActions">${preview?`<audio id="runPlayer" preload="none" src="/api/music/export/file?key=${h(preview)}&amp;format=mp3&amp;preview=1"></audio><button data-run="listen" aria-label="试听电子样歌">${play}</button>`:''}
     ${s?link('#music/'+s.id,'查看词稿'):link('#music/market','查看选题')}</div>
    <button class="runNext" data-run="lyrics"><span>${lyrics.disabled?'企划暂停':(c.planned===data.today?'明天 09:00':data.now.slice(11)<'09:00'?'今天 09:00':'等待今日建稿')+' · '+lang[c.language]}</span>${icon(15,15)}</button></section>`;
 }
 function paint(){
  if(!$('runBoard')||!data)return;
  const focus=document.activeElement?.dataset.run;
  const parent=document.activeElement;
  $('runDate').textContent=new Date(data.today+'T00:00:00+08:00').toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai'})+' · '+data.now.slice(11)+' 更新';
  $('runNotice').textContent=data.warning;
  const inbox=[data.song&&!data.song.archived&&!data.song.external&&data.song.day===data.today?link('#music/'+data.song.id,data.song.preview?'试听今日新歌':'审阅今日词稿'):'',data.personal?link('#research',data.personal+' 条个人任务变化'):'',data.opportunities?link('#workspace',data.opportunities+' 条经营机会'):''].filter(Boolean);
  for(const [id,html] of [['runMetrics',metrics()],['runBoard',board()],['runInbox',inbox.length?'<h2>待你确认</h2>'+inbox.join(''):'']]){
   if($(id).lastRender!==html){$(id).innerHTML=html;$(id).lastRender=html}
  }
  const key=JSON.stringify([data.song,data.catalog,task('lyrics').disabled,data.today,data.now.slice(11)<'09:00']);
  if(key!==albumKey||!$('runAlbum').firstChild){albumKey=key;$('runAlbum').innerHTML=album()}
  if(focus&&!parent?.isConnected)document.querySelector('#main [data-run="'+focus+'"]')?.focus({preventScroll:true});
 }
 function detail(key){
  const t=task(key),d=$('dialog'),{week:w,added:a,catalog:c}=data;
  const extra={
   cash:['本周业务净收',`<p>${w.monday} 至 ${data.today} · ${w.count} 条业务记录</p><b>${w.count?money(w.net/100):'暂无记录'}</b><p>按业务日期统计实收与复购，扣除退款和直接支出。独立的首单流水和音乐结算未合并。${w.incomplete?'跟踪表未完整读取，金额待核。':''}</p>${link('#finance','查看收支与工时')}`],
   added:['今日新增',link('#music',a.drafts+' 份每日词稿')+link('#research',a.gigs+' 条首次发现的个人任务与活动')+link('#workspace',a.opportunities+' 条经营机会')],
   history:['运行历史','']
  }[key];
  if(!extra&&!t)return;
  const descriptions={
   lyrics:`最近建稿 ${h(c.planned||'暂无')} · 下一首${lang[c.language]}。曲库共 ${c.total} 首，已归档 ${c.archived} 首。每天至多一稿，手动执行也占用当天名额。`,
   sample:'暂停仅关闭后续随稿制作，词稿仍按计划生成。样歌仅供试听。',
   market:'采购公告、行业资讯和竞品版本一起采集。暂停后，依赖本次采集的简报也将等待。',
   brief:'市场采集结束后生成，手动执行将使用当前已保存的数据。',
   work:'每分钟检查本地业务数据，只记录每日首次、产生新机会、异常变化和手动执行。',
   gigs:'检查公开的个人兼职和社区活动。登录后才能看到的任务需本人核实。',
   charts:'每天 09:00 检查。读取失败的来源约一小时后重试。'
  };
  const log=history?.filter(r=>!t||r.key===key)||[];
  const body=t?`<div class="runDetailTop">${status(t)} <span>${h(t.result)}</span></div>
    ${t.reason?`<p class="runReason">${h(t.reason)}</p>`:''}
    <p>最近执行　${h(t.at||'暂无')}<br>下次执行　${h(t.next)}（北京时间）</p>
    <p>${descriptions[key]}</p>
    <div class="runLinks">${link(t.route,'查看成果')}${key==='market'?link('#peers','竞品跟踪'):''}</div>
    <div class="runControls"><button data-cmd="${t.disabled?'resume':'pause'}" ${t.status==='running'?'disabled':''}>${t.disabled?'恢复自动执行':'暂停自动执行'}</button>
    <button class="primary" data-cmd="run" ${t.disabled||t.blocked||t.status==='running'?'disabled':''}>${h(t.blocked||(t.status==='running'?'执行中':t.status==='waiting'?'立即执行':'重新执行'))}</button></div>`:extra[1];
  const html=`<div class="runDetail" id="runDetail">${title(t?t.label:extra[0],btn('close',icon(12,20),'plain'))}
   ${body}<p id="runError" role="alert"></p>
   ${t||key==='history'?`<h3>最近记录</h3>${log.map(r=>`<div class="runLog"><time>${h(r.at.slice(5))}</time><span>${t?'':h(task(r.key)?.label)+' · '}${h(r.result)}${r.reason?`<small>${h(r.reason)}</small>`:''}</span>${status(r)}</div>`).join('')||(history?'<p>暂无运行记录</p>':'<p>正在读取…</p>')}`:''}</div>`;
  if(d.open&&$('runDetail')&&d.lastRunHtml===html)return;
  const active=d.open&&document.activeElement?.dataset.cmd,top=d.open?d.scrollTop:0;
  d.innerHTML=html;d.lastRunHtml=html;
  d.querySelector('[data-act="close"]').setAttribute('aria-label','关闭');
  if(!d.open)d.showModal();
  else (active&&d.querySelector('[data-cmd="'+active+'"]:enabled')||d.querySelector('[data-act="close"]')).focus({preventScroll:true});
  d.scrollTop=top;
 }
 async function load(cmd){
  if(saving||page!==12||!$('runBoard'))return;
  const seq=++serial,inDetail=$('dialog').open&&$('runDetail');
  if(cmd){
   saving=true;
   inDetail.querySelectorAll('[data-cmd]').forEach(b=>b.disabled=true);
   $('runError').textContent='正在处理…';
  }
  try{
   const r=await fetch('/api/runs',cmd?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:selected,action:cmd})}:{});
   const x=await r.json();if(!r.ok)throw Error(x.error||'读取失败');
   if(seq!==serial||page!==12)return;
   data=x;paint();
   if(selected&&$('dialog').open&&$('runDetail')&&!['cash','added'].includes(selected)){
    const response=await fetch('/api/runs/history'+(task(selected)?'?key='+selected:''));
    const rows=await response.json();
    if(seq!==serial||!$('dialog').open||!$('runDetail'))return;
    if(!response.ok)throw Error('未能读取历史');
    history=rows;
    if(cmd)$('dialog').lastRunHtml='';
    detail(selected);
   }
   if(cmd)toast(cmd==='run'?'已提交执行请求':cmd==='resume'?'已恢复':'已暂停');
  }catch(e){
   if(seq!==serial)return;
   if($('runError')){
    history??=[];$('dialog').lastRunHtml='';detail(selected);$('runError').textContent=e.message;
   }else if($('runNotice'))$('runNotice').textContent='自动化状态未更新，请稍后刷新';
  }finally{if(cmd)saving=false}
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-run-link]')){
   $('runPlayer')?.pause();$('dialog').close();return;
  }
  const b=e.target.closest('[data-run],[data-cmd]');
  if(!b||!data||saving||page!==12)return;
  if(b.dataset.cmd){void load(b.dataset.cmd);return}
  const key=b.dataset.run;
  if(['all','running','paused','fault'].includes(key)){
   filter=key;paint();
   if(b.classList.contains('runStat'))$('runBoard').scrollIntoView({block:'nearest'});
  }else if(key==='listen'){
   const a=$('runPlayer');if(!a)return;
   const reset=()=>{b.innerHTML=play;b.setAttribute('aria-label','试听电子样歌')};
   a.onpause=a.onended=reset;
   if(a.paused)a.play().then(()=>{b.textContent='暂停';b.setAttribute('aria-label','暂停试听')}).catch(()=>toast('样歌不可用，请打开作品核对'));
   else a.pause();
  }else{
   selected=key;history=null;detail(key);void load();
  }
 });
 setInterval(()=>{if(!document.hidden&&page===12)void load()},12000);
 return {open(){albumKey='';selected='';filter='all';$('runBoard').innerHTML='<p class="runEmpty">正在读取运行记录…</p>';void load()}};
})();
