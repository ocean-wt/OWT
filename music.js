'use strict';
const labelDesk=(()=>{
 let data,tab='曲库',saving=false,filter='全部',seq=0;

 const endpoint='/api/music',cash=n=>money(n/100),track=id=>data.tracks.find(t=>t.id===id);
 const button=(action,text,css='')=>`<button type="button" class="${css}" data-label="${action}">${text}</button>`;
 const front=t=>`<img class="sleeve" alt="" src="${endpoint}/cover?id=${t.id}">`;
 const moneyField=(name,label,v=0)=>`<label>${label}<input name="${name}" type="number" min="0" step=".01" value="${v/100}" required></label>`;
 function status(t){
  if(t.archived)return '已归档';
  if(!t.approval)return t.recommended?'待试听':t.versions.some(v=>v.previewOnly)?'仅供试听':t.versions.length?'待重录':'待录音';
  const states=t.approval.channels.map(ch=>t.releases[ch]?.status||'待提交');
  return states.every(s=>s===states[0])?states[0]:'分渠道发行';
 }
 const tag=t=>`<span class="tag ${status(t)==='已上线'?'ok':''}">${status(t)}</span>`;
 async function open(){
  const turn=++seq;
  if(!$('labelDesk')){$('mode').innerHTML='';$('main').innerHTML='<div id="labelDesk">正在读取曲库…</div>'}
  try{
   const r=await fetch(endpoint);if(!r.ok)throw Error();
   const x=await r.json();if(turn!==seq||page!==13||saving)return;
   if($('dialog').open){
    const detail=$('labelPanel')?.dataset.track;
    if(!detail||[...$('labelPanel').querySelectorAll('audio,video')].some(a=>!a.paused))return;
    if(x.rev!==data.rev||JSON.stringify(x.incoming)!==JSON.stringify(data.incoming)){
     const next=x.tracks.find(t=>t.id===detail);
     data=x;draw();if(next)show(next);
    }
    return;
   }
   if(tab==='音轨导出'&&$('exportRows')&&[...$('exportRows').querySelectorAll('audio,video')].some(a=>!a.paused))return;
   if(!data||x.rev!==data.rev||JSON.stringify(x.exports)!==JSON.stringify(data.exports)||data.refreshing!==x.refreshing||JSON.stringify(x.incoming)!==JSON.stringify(data.incoming)||x.error!==data.error||!$('labelNav')||!$('mode').querySelector('[data-label="schedule"]')){data=x;draw()}
   if(location.hash==='#music/export'&&tab!=='音轨导出'){openExport();return}
   if(location.hash==='#music/release'){if(tab!=='发行')releaseHome();return}
   if(location.hash.startsWith('#music/')&&location.hash!=='#music/export'){
    const t=track(location.hash.slice(7));
    history.replaceState(null,'','#music');
    if(t)show(t);
   }
  }catch{if(page===13&&$('labelDesk'))$('labelDesk').innerHTML=button('retry','曲库连接失败，重试')}
 }
 async function submit(action,file){
  if(saving)return false;
  saving=true;++seq;
  const err=$('dialog').open&&$('musicError');if(err)err.textContent='';
  try{
   const send=rev=>fetch(endpoint+(file?`/audio?id=${action.id}&rev=${rev}`:''),{method:'POST',headers:{'Content-Type':file?'audio/wav':'application/json'},body:file||JSON.stringify({...action,rev})});
   let r=await send(data.rev);
   if(r.status===409&&action.type==='edit'){
    const current=await (await fetch(endpoint)).json(),old=track(action.id),latest=current.tracks.find(x=>x.id===action.id);
    if(latest&&!latest.archived&&!latest.versions.length&&['title','prompt','lyrics'].every(k=>latest[k]===old[k]))r=await send(current.rev);
    else throw Error('此稿已在其他窗口更改。请先复制你的修改，再刷新核对。');
   }
   const x=await r.json();if(!r.ok)throw Error(x.error||'未能保存');
   data=x;if(page!==13)return false;
   if($('dialog').open&&$('labelPanel'))$('dialog').close();
   draw();return true;
  }catch(e){if(err&&err.isConnected&&$('dialog').open)err.textContent=e.message;else toast(e.message);return false}
  finally{saving=false}
 }
 const table=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
 function draw(){
  if(!$('labelDesk')||page!==13)return;
  const tracks=data.tracks,live=tracks.filter(t=>Object.values(t.releases).some(r=>r.status==='已上线')).length;
  const add=k=>tracks.reduce((n,t)=>n+t.totals[k],0);
  const stats=[['在库作品',tracks.filter(t=>!t.archived).length],['已上线',live],['累计播放',add('reports')?fmt(add('plays')):'—'],['已结算',add('reports')?cash(add('income')):'—']];
  $('mode').innerHTML=button('schedule',svg('clock',16)+(data.enabled?'每日企划':'企划已暂停'),'plain');
  $('labelDesk').innerHTML=`<div class="top"><h1>数字唱片</h1>${button('compose',svg('spark')+'本机写歌','primary')}${button('new',svg('plus')+'新建作品','plain')}</div>
   ${(data.incoming||[]).map(line=>`<p class="alert">${h(line)}</p>`).join('')}
   ${data.error?`<p class="alert">${h(data.error)}</p>`:''}
   <div class="labelStats">${stats.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
   <div id="labelNav">${['曲库','音轨导出','市场与策略','发行','定制订单','收益'].map(x=>button('tab:'+x,x,tab===x?'active':'')).join('')}</div>
   <section id="labelContent"></section>`;
  const box=$('labelContent');
  if(tab==='曲库'){
   const items=tracks.filter(t=>filter==='全部'?!t.archived:status(t)===filter);
   box.innerHTML=`<div class="ct"><h2>${filter==='已归档'?'已归档':'我的作品'}</h2><select id="musicFilter" aria-label="作品状态">${[...new Set(['全部',filter,...tracks.map(status)])].map(x=>`<option ${x===filter?'selected':''}>${x}</option>`).join('')}</select></div>`+
    items.map(t=>button('track:'+t.id,`${front(t)}<span><b>${h(t.title)}</b><small>${t.prompt===data.styles[t.style][1]?data.styles[t.style][0]:'自定义'} · ${t.created.slice(0,10)}</small></span>${tag(t)}${icon(15)}`,'recordRow')).join('');
   if(!items.length)box.insertAdjacentHTML('beforeend',`<p class="ow-empty">${data.refreshing?'正在研究榜单…':'暂无作品'}</p>`);
   $('musicFilter').onchange=e=>{filter=e.target.value;draw()};
  }else if(tab==='音轨导出')exportPage(box);
  else if(tab==='定制订单')ordersPage(box);
  else if(tab==='市场与策略')box.innerHTML=marketView();
  else if(tab==='发行')releasePage(box,tracks);
  else{
   const costs=tracks.reduce((n,t)=>n+t.cost,0);
   box.innerHTML=`<div class="ct"><h2>发行净额　${cash(add('net'))}</h2>${button('import','导入月报')}</div><small>已结算 ${cash(add('income'))}　/　成本 ${cash(costs)}　/　仅含已录入数据</small>
   ${table(['作品','播放','收藏','成本','结算','净额'],tracks.map(t=>`<tr><td>${button('cost:'+t.id,h(t.title),'link')}</td><td>${t.totals.reports?fmt(t.totals.plays):'—'}</td><td>${t.totals.reports?fmt(t.totals.saves):'—'}</td><td>${cash(t.cost)}</td><td>${t.totals.reports?cash(t.totals.income):'—'}</td><td>${cash(t.totals.net)}</td></tr>`))}
   <h2>平台月报</h2>${table(['作品 / 渠道','月份','播放','收藏','已结算'],tracks.flatMap(t=>Object.values(t.reports).map(r=>`<tr><td>${h(t.title)} · ${h(r.channel)}</td><td>${r.period}</td><td>${r.plays}</td><td>${r.saves}</td><td>${cash(r.cents)}</td></tr>`)))}`;
  }
 }
 function ordersPage(box){
  const total=data.orders.reduce((sum,o)=>sum+o.paid,0);
  box.innerHTML=`<div class="ct"><h2>定制实收　${cash(total)}</h2>${button('order','登记咨询','primary')}</div>`+
   (data.orders.length?table(['客户','来源','进度','报价 / 实收','交付作品'],data.orders.map(o=>`<tr>
    <td>${button('order:'+o.id,h(o.client),'link')}</td>
    <td>${h(o.channel)}${o.source?`<small>${h(track(o.source).title)}</small>`:''}</td>
    <td>${h(o.status)}</td><td>${cash(o.quote)} / ${cash(o.paid)}</td>
    <td>${o.work?button('track:'+o.work,h(track(o.work).title),'link'):button('compose:'+o.id,'写样歌','link')}</td></tr>`)):'<p class="ow-empty">暂无定制咨询</p>');
 }
 function orderPanel(id,source=''){
  const o=data.orders.find(x=>x.id===id)||{source,channel:source?'短视频':''};
  const options=(list,value)=>list.map(([v,label])=>`<option value="${h(v)}" ${value===v?'selected':''}>${h(label)}</option>`).join('');
  const choices=list=>[['','无'],...list.map(t=>[t.id,t.title])];
  return panel(id?'定制订单':'登记咨询',`<label>客户代称<input name="client" maxlength="60" required value="${h(o.client||'')}"></label>
   <label>需求<textarea name="brief" maxlength="300" rows="3" required>${h(o.brief||'')}</textarea></label>
   <div class="orderFields"><label>渠道<input name="channel" maxlength="40" required placeholder="如抖音" value="${h(o.channel)}"></label>
   <label>来源短视频<select name="source">${options(choices(data.tracks.filter(t=>t.versions.some(v=>v.clip))),o.source)}</select></label>
   <label>进度<select name="status">${options(['咨询','已报价','制作中','已交付','已取消'].map(k=>[k,k]),o.status)}</select></label>
   <label>交付作品<select name="work">${options(choices(data.tracks.filter(t=>!t.archived||t.id===o.work)),o.work)}</select></label>
   ${moneyField('quote','报价（元）',o.quote)}${moneyField('paid','累计实收（元）',o.paid)}</div>`,'保存',async v=>{
    if(await submit({type:'order',id,...v,quote:Math.round(v.quote*100),paid:Math.round(v.paid*100)})){
     tab='定制订单';history.replaceState(null,'','#music');draw();
    }
   });
 }
 function composing(orderId){
  const order=data.orders.find(x=>x.id===orderId);
  const form=panel('本机写歌',`<label>创意<textarea name="idea" required rows="4" maxlength="300" placeholder="给谁写，想唱什么，什么心情">${h(order?.brief||'')}</textarea></label>
   <small>中文电子样歌 · 本机作词与合成 · 仅供试听</small>`,'生成词稿',async v=>{
   saving=true;++seq;
   const go=form.querySelector('.foot button');go.disabled=true;go.textContent='正在作词…';
   try{
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'write',idea:v.idea,rev:data.rev})});
    const x=await r.json();if(!r.ok)throw Error(x.error||'作词失败');
    if(form.isConnected&&$('dialog').open&&page===13)scorePanel(x,orderId);
   }finally{saving=false;go.disabled=false;go.textContent='生成词稿'}
  });
 }
 function scorePanel(x,orderId){
  const form=panel('确认词稿',`<div class="orderFields"><label>歌名<input required name="title" maxlength="40" value="${h(x.title)}"></label>
   <label>速度 BPM<input name="bpm" type="number" min="80" max="112" required value="${x.bpm}"></label></div>
   <label>编曲提示<input required name="style" maxlength="160" value="${h(x.style)}"></label>
   <label>主歌与副歌 · 各四行，每行 5–9 个汉字<textarea name="lines" rows="10" required>${h(x.lines.join('\n'))}</textarea></label>
   <small>中文合成声 · 商用授权未核实</small>`,'合成并试听',async v=>{
    const go=form.querySelector('.foot button');go.disabled=true;go.textContent='正在合成…';
    try{
     if(await submit({type:'compose',orderId,...v,bpm:+v.bpm,lines:v.lines.trim().split(/\s*\n\s*/)})){
      tab='曲库';filter='全部';history.replaceState(null,'','#music');draw();show(track(data.generatedId));
     }
    }finally{go.disabled=false;go.textContent='合成并试听'}
   });
 }
 function clipView(t,v,i){
  if(t.archived||v.issues.length)return '';
  const action='clip:'+t.id+':'+i;
  if(!v.clip)return button(action,'制作 15 秒短视频','link');
  const url=`${endpoint}/clip?id=${t.id}&hash=${v.hash}`;
  return `<details class="clipView"><summary>15 秒${v.clip.privateCut?'试听样片':'推广短视频'}</summary>
    <video preload="none" controls playsinline src="${url}"></video>
    <p>${h(v.clip.copy)}</p><div class="musicLine"><a download href="${url}&download=1">下载 MP4</a>
    ${!v.clip.privateCut?button('copyClip:'+t.id+':'+i,'复制文案','link'):''}
    ${button('lead:'+t.id,'登记咨询','link')}${t.master===v.hash&&v.clip.privateCut?button(action,'制作推广版','link'):''}</div></details>`;
 }
 function marketView(){
  const m=data.market,s=data.strategy;
  return `<div class="ct"><h2>下一轮 · ${data.styles[s.choice][0]}</h2>${button('refresh',icon(11,16)+(data.refreshing?'采集中':'更新榜单'))}</div>
    <p>${h(s.reason)}</p><div class="charts">${m.charts.map((x,i)=>`<section class="card"><a href="${h(x.url)}" target="_blank" rel="noopener">${i?'Apple Music 中国区':'网易云热歌榜'} ↗</a><small>${h(x.at||'暂无数据')} · ${x.failed?'更新失败':x.count+' 首'}</small><ol>${(x.top||[]).map(row=>`<li>${h(row.title)}</li>`).join('')}</ol></section>`).join('')}</div>
    <div class="ct"><h2>标题线索</h2><small>${m.sample||0} 条榜单记录 · 可重复命中</small></div>
    ${(m.themes||[]).map(x=>`<div class="trendLine"><span>${x.name}</span><progress max="${m.sample||1}" value="${x.hits}"></progress><b>${x.hits}</b></div>`).join('')}
    <h2>风格复盘</h2>${table(['模板','已报作品','播放','收藏','净额'],s.scores.map(x=>`<tr><td>${x.label}</td><td>${x.n}</td><td>${x.plays}</td><td>${x.saves}</td><td>${x.n?cash(x.net):'—'}</td></tr>`))}
    <details><summary>策略依据</summary><p>榜单仅分析标题关键词和曲风标签。至少两种模板各有两首已报作品、各累计 100 次播放后，按平均单曲净额优先，同分比较收藏率，每四轮留一轮探索。自定义提示词不纳入模板对照。</p></details>`;
 }
 const focusChannels=['汽水音乐','网易云音乐'];
 const web=(ch,label)=>`<a href="${data.channels[ch]}" target="_blank" rel="noopener noreferrer">${h(label)} ↗</a>`;
 function releaseRows(t){
  return t.approval.channels.map(ch=>{
   const r=t.releases[ch],i=Object.keys(data.channels).indexOf(ch);
   const label=r?.status==='退回'?'查看并修改':r?'查看平台':'去提交';
   return `<div class="releaseLine"><div><b>${h(ch)}</b> <span class="tag ${r?.status==='已上线'?'ok':''}">${h(r?.status||'待提交')}</span>
    ${r?`<small>${h(r.at)} · ${h(r.ref)}</small>`:''}</div>
    <div class="musicLine">${web(ch,label)}${button('receipt:'+t.id+':'+i,r?'更新回执':'登记回执','link')}${['已上线','下架'].includes(r?.status)?button('report:'+t.id+':'+i,'记收益','link'):''}</div></div>`;
  }).join('');
 }
 function releasePage(box,tracks){
  const current=tracks.filter(t=>!t.archived&&t.versions.length);
  const waiting=current.filter(t=>!t.approval);
  const ready=current.filter(t=>t.approval);
  box.innerHTML=`<div class="ct"><h2>发行渠道</h2><small>官网提交 · 按回执更新</small></div>
   <div class="releaseSites">${focusChannels.map(ch=>`<section><b>${h(ch)}</b>${web(ch,ch==='汽水音乐'?'合作平台':'网易音乐人')}</section>`).join('')}</div>
   ${ready.map(t=>`<article class="card releaseCard">
    <div class="ct"><h2>${h(t.title)}</h2>${button('track:'+t.id,'查看作品','link')}</div>
    <small>${h(t.approval.artist)} · 版本 ${t.versions.findIndex(v=>v.hash===t.master)+1} · AI 生成</small>
    <div class="musicLine releaseFiles">${[['master.wav','母带 WAV'],['cover.png','封面'],['lyrics.txt','歌词'],['metadata.json','作品信息']].map(([name,label])=>`<a href="${endpoint}/material?id=${t.id}&name=${name}">${label}</a>`).join('')}
    <a href="${endpoint}/package?id=${t.id}">下载发行包</a>${button('copyFolder:'+t.id,'复制资料路径','link')}</div>
    ${releaseRows(t)}</article>`).join('')}
   ${waiting.length?'<h2>待确认作品</h2>':''}
   ${waiting.map(t=>button('track:'+t.id,`${front(t)}<span><b>${h(t.title)}</b><small>${t.recommended?'试听后选择发行版本':status(t)==='仅供试听'?'需要另有发行授权的新录音':'请检查录音质量'}</small></span>${tag(t)}${icon(15)}`,'recordRow')).join('')}
   ${current.length?'':'<p class="ow-empty">曲库录音会显示在这里</p>'}`;
 }
 function releaseHome(){
  if($('dialog').open)$('dialog').close();
  tab='发行';history.replaceState(null,'','#music/release');draw();
 }


 function panel(name,body,label,save){
  const d=$('dialog');
  d.querySelectorAll('audio,video').forEach(x=>x.pause());
  d.innerHTML=`<form id="labelPanel">${title(name,btn('close',icon(12,20),'plain'))}${body}<div id="musicError" role="alert" class="red"></div>${label?`<div class="foot"><button class="primary">${label}</button></div>`:''}</form>`;
  if(!d.open)d.showModal();d.scrollTop=0;
  const form=$('labelPanel');
  form.onsubmit=async e=>{
   e.preventDefault();if(!save||saving)return;
   const values=new FormData(form);
   try{await save(Object.fromEntries(values),values)}catch(err){if($('musicError'))$('musicError').textContent=err.message;else toast(err.message)}
  };
  return form;
 }
 function edit(t){
  const form=panel('创作稿',`<label>作品名<input name="title" value="${h(t.title)}" maxlength="80" required></label>
   <label>风格<textarea name="prompt" rows="3" maxlength="900" required>${h(t.prompt)}</textarea></label>
   <details><summary>提示词库</summary>${Object.entries(data.library).map(([k,list])=>`<div class="musWords"><b>${k}</b>${list.map(word=>button('word:'+word,h(word))).join('')}</div>`).join('')}</details>
   <label>歌词<textarea name="lyrics" rows="10" maxlength="5000" required>${h(t.lyrics)}</textarea></label>`,'保存创作稿',async v=>{
    if(await submit({type:'edit',id:t.id,...v}))show(track(t.id))
   });
  form.querySelectorAll('.musWords button').forEach(b=>b.onclick=()=>{
   const word=b.textContent,lyrics=word.startsWith('['),el=form.elements[lyrics?'lyrics':'prompt'];
   if(lyrics)el.setRangeText('\n'+word+'\n',el.selectionStart,el.selectionEnd,'end');
   else if(!el.value.split(',').map(x=>x.trim()).includes(word))el.value+=(el.value.trim()?', ':'')+word;
   el.focus();
  });
 }
 let exportTarget='',exportNotice='',exportFails=[],highlight='';
 const exportUrl=(key,f)=>endpoint+'/export/file?key='+key+'&format='+f;
 function exportLinks(row){
  return `<div class="fileLinks">${row.files.map(x=>`<a href="${exportUrl(row.key,x.format)}" download="${h(row.title)}.${x.format}" title="${(x.size/1048576).toFixed(1)} MiB">${x.format.toUpperCase()} ${icon(10,14)}</a>`).join('')}</div>`;
 }
 function exportPage(box){
  const available=data.tracks.filter(t=>!t.archived);
  if(!available.some(t=>t.id===exportTarget))exportTarget='';
  const results=data.exports||[],selected=track(exportTarget);
  const rows=results.filter(x=>!exportTarget||x.trackId===exportTarget).sort((a,b)=>Number(b.key===highlight)-Number(a.key===highlight));
  const time=n=>Math.floor(Math.round(n)/60)+':'+String(Math.round(n)%60).padStart(2,'0');
  box.innerHTML=`<div class="ct exportTop"><h2>导出完整音轨</h2><select id="exportTarget" aria-label="关联作品"><option value="">独立导出</option>${available.map(t=>`<option value="${t.id}" ${t.id===exportTarget?'selected':''}>${h(t.title)}</option>`).join('')}</select></div>
   <label id="exportDrop">${icon(10,24)}<b>拖入文件或点击选择</b><small>MP4 · MOV · M4V · WAV · MP3 · M4A · AAC</small><input id="exportInput" type="file" accept=".mp4,.mov,.m4v,.mp3,.wav,.m4a,.aac" multiple></label>
   ${selected?`<div class="musicLine exportTakes"><small>${selected.approval?'已定稿 · 仅导出':'新录音会同步到曲库'}</small>${selected.versions.map((v,i)=>button('convert:'+selected.id+':'+i,'导出版本 '+(i+1)+' · '+time(v.seconds))).join('')}</div>`:''}
   <div id="exportState" role="status"></div>
   <div class="ct exportTop"><h2>已导出</h2><small>${rows.length} 份</small></div>
   <div id="exportRows">${rows.map(x=>`<article class="exportRow">
     <div class="expTitle"><b>${h(x.title)}</b><small>${time(x.seconds)} · ${h(x.ext.toUpperCase())} / ${h(x.codec.toUpperCase())} · ${x.rate/1000} kHz</small></div>
     <audio controls preload="metadata" aria-label="${h(x.title)} 试听" src="${exportUrl(x.key,'wav')}&preview=1"></audio>
     ${exportLinks(x)}
    </article>`).join('')||'<p class="ow-empty">还没有导出记录</p>'}</div>
    <details><summary>文件与音质</summary><p>MP4 输入保留原视频，纯音频配静态封面。AAC 音轨直接封装为 M4A。压缩音频转成 WAV 无法恢复已损失的音质。仅处理有权使用的本地文件，每个文件最多 512 MiB、60 分钟。</p></details>`;
  const drop=$('exportDrop'),input=$('exportInput');
  $('exportTarget').onchange=e=>{exportTarget=e.target.value;exportNotice='';exportFails=[];draw()};
  input.onchange=()=>exportBatch([...input.files]);
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');exportBatch([...e.dataTransfer.files])};
  box.querySelectorAll('audio,video').forEach(a=>a.onplay=()=>box.querySelectorAll('audio,video').forEach(b=>{if(a!==b)b.pause()}));
  exportProgress();
 }
 function exportProgress(){
  if(!$('exportState'))return;
  $('exportState').innerHTML=`${saving?'<progress aria-label="正在导出"></progress>':''}<span>${h(exportNotice)}</span>${exportFails.map(e=>`<small class="red">${h(e)}</small>`).join('')}`;
  $('exportInput').disabled=$('exportTarget').disabled=saving;
  document.querySelectorAll('.exportTakes button').forEach(b=>b.disabled=saving);
 }
 async function exportBatch(files,version){
  if(saving||!files.length)return;
  saving=true;++seq;exportFails=[];let finished=0,reused=0;const notes=[];
  try{
   for(const [i,f] of files.entries()){
    exportNotice=`${i+1} / ${files.length}　正在导出 ${f.name}`;exportProgress();
    try{
     if(f.size>512*1024*1024)throw Error('超过 512 MiB');
     const params=new URLSearchParams({name:f.name,id:exportTarget});
     if(version)params.set('hash',version.hash);
     const r=await fetch(endpoint+'/export?'+params,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:version?null:f});
     const x=await r.json();if(!r.ok)throw Error(x.error||'文件处理失败');
     data=x;finished++;highlight=x.exported.key;
     if(x.exported.duplicate)reused++;
     else if(x.exported.note)notes.push(x.exported.note);
    }catch(e){exportFails.push(f.name+' · '+e.message)}
   }
   exportNotice=`完成 ${finished} / ${files.length}`+(reused?' · 已复用 '+reused+' 份':'')+(notes.length?' · '+[...new Set(notes)].join(' / '):'');
  }finally{saving=false;if(page===13)draw()}
 }
 function openExport(t){
  if($('dialog').open)$('dialog').close();
  history.replaceState(null,'','#music/export');exportTarget=t?.id||'';tab='音轨导出';exportNotice='';exportFails=[];draw();
 }
 function show(t){
  const id=t.id;
  const versions=t.versions.map((v,i)=>`<div class="take"><div class="ct"><b>版本 ${i+1}${v.hash===t.master?' · 母带':!t.approval&&v.hash===t.recommended?' · 技术推荐':''}</b><small>${v.seconds}s · ${v.rate/1000} kHz · ${v.bits} bit · 峰值 ${v.peak} dBFS</small></div>
   ${v.provider?`<small>${h(v.source)}</small>`:''}
   <audio controls preload="metadata" aria-label="${h(t.title)} 版本 ${i+1}" src="${endpoint}/audio?id=${id}&hash=${v.hash}"></audio>
   <div class="musicLine"><a download="${h(t.title)}-${i+1}.wav" href="${endpoint}/audio?id=${id}&hash=${v.hash}">下载 WAV</a>${data.exports.filter(x=>x.trackId===id&&x.source===v.fileHash).slice(0,1).map(x=>`<a download href="${exportUrl(x.key,'mp3')}">下载 MP3</a>`).join('')}${v.previewOnly?'<small>仅供试听 · 不可发行</small>':v.issues.length?`<small class="red">${h(v.issues.join(' · '))}</small>`:!t.approval&&!t.archived?button('master:'+id+':'+i,'准备发行','link'):''}</div>${clipView(t,v,i)}</div>`).join('');
  panel('作品详情',`<div class="trackHead">${front(t)}<div><h2>${h(t.title)}</h2>${tag(t)}<small>${h(t.prompt===data.styles[t.style][1]?data.styles[t.style][0]:'自定义')} · ${h(t.subject)}</small></div></div>
    ${!t.archived?`<div class="musicLine draftActions">${!t.approval&&!t.versions.length?button('edit:'+id,'修改创作稿'):''}${button('export:'+id,'音轨导出','primary')}${!t.approval?button('copyWav:'+id,'复制收件路径'):''}</div>`:''}
    <details><summary>创作稿</summary><p>${h(t.prompt)}</p><pre>${h(t.lyrics)}</pre><div class="musicLine">${button('style:'+id,'复制风格','link')}${button('lyrics:'+id,'复制歌词','link')}</div></details>
    ${versions}
    ${t.approval?`<div class="musicLine"><b>${h(t.approval.artist)}</b><a href="${endpoint}/package?id=${id}">下载发行包</a></div> ${releaseRows(t)}${button('copyFolder:'+id,'复制投稿资料路径','link')}`:t.archived?'':`<label class="takeInput" id="dropWav">拖入或选择 WAV<input type="file" multiple accept=".wav,audio/wav" id="takeFile"><small>自动收件 · ${h(t.title)}.wav</small></label>`}
    <div class="red">${(data.incoming||[]).map(h).join('<br>')}</div>
    <div class="musicLine">${button('cost:'+id,'成本 '+cash(t.cost),'link')}${button('copyId:'+id,'复制作品 ID','link')}${t.approval?'':button('archive:'+id,t.archived?'恢复':'归档','plain')}</div>
    <details><summary>记录</summary><p>${h(t.reason)}</p>${t.events.map(e=>`<p>${h(e.at)}　${h(e.text)}</p>`).join('')}</details>`);
  const form=$('labelPanel');form.dataset.track=id;
  form.querySelectorAll('audio,video').forEach(a=>a.onplay=()=>form.querySelectorAll('audio,video').forEach(b=>{if(a!==b)b.pause()}));
  if(!$('takeFile'))return;
  async function upload(files){
   if(saving||!files.length)return;
   const failures=[];
   for(const file of files){
    if(file.size>128*1024*1024){failures.push(file.name+' 超过 128 MB');continue}
    if(!await submit({id},file)){
     failures.push(file.name+' · '+($('musicError')?.textContent||'未能保存'));break;
    }
   }
   if(page===13){show(track(id));$('musicError').textContent=failures.join(' / ')}
  }
  $('takeFile').onchange=e=>upload([...e.target.files]);
  const drop=$('dropWav');
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');upload([...e.dataTransfer.files])};
 }
 function financial(t,channel){
  const form=panel(h(channel)+' · 结算月报',`<label>结算月<input name="period" type="month" required max="${day().slice(0,7)}" value="${day().slice(0,7)}"></label>
   <label>播放<input type="number" required min="0" name="plays"></label><label>收藏<input type="number" required min="0" name="saves"></label>${moneyField('income','已结算（元）')}<small>同月数据以本次保存为准。</small>`,'保存月报',v=>submit({type:'report',id:t.id,channel,period:v.period,plays:+v.plays,saves:+v.saves,cents:Math.round(v.income*100)}));
  const fields=form.elements;
  fields.period.onchange=()=>{
   const r=t.reports[channel+':'+fields.period.value];
   fields.plays.value=r?.plays??0;fields.saves.value=r?.saves??0;fields.income.value=(r?.cents||0)/100;
  };fields.period.onchange();
 }
 async function action(key){
  const [op,id,i]=key.split(':'),t=data&&track(id),channel=Object.keys(data?.channels||{})[i];
  if(op==='retry')return open();
  if(op==='tab'){
   if(id==='发行')return releaseHome();
   if(['#music/export','#music/release'].includes(location.hash)&&id!=='音轨导出')history.replaceState(null,'','#music');
   if(id==='音轨导出')return openExport();
   tab=id;draw();return
  }
  if(op==='compose')return composing(id);
  if(op==='order')return orderPanel(id);
  if(op==='lead')return orderPanel('',id);
  if(op==='copyClip'){await navigator.clipboard.writeText(t.versions[i].clip.copy);toast('已复制文案');return}
  if(op==='clip'){
   const v=t.versions[i],allow=t.master===v.hash&&!v.previewOnly;
   return panel('制作短视频',`<h3>${h(t.title)} · 15 秒</h3>${allow?'<label class="check"><input name="publicUse" type="checkbox">已核实本曲短视频推广权，制作推广版</label>':'<small>仅供本机试听，不可对外发布</small>'}`,'生成竖屏 MP4',async values=>{
    const b=$('labelPanel').querySelector('.foot button');b.disabled=true;b.textContent='制作中…';
    if(await submit({type:'clip',id,hash:v.hash,publicUse:!!values.publicUse})){
     show(track(id));const d=$('labelPanel').querySelectorAll('.take')[i].querySelector('details');d.open=true;d.scrollIntoView({block:'center'});
    }else{b.disabled=false;b.textContent='生成竖屏 MP4'}
   });
  }
  if(op==='new')return panel('新建作品',`<label>创作方向<select name="style"><option value="">按当前策略</option>${data.styles.map(([label],i)=>`<option value="${i}">${h(label)}</option>`).join('')}</select></label>`,'创建草稿',async v=>{
   if(await submit({type:'plan',style:v.style===''?null:+v.style})){filter='全部';tab='曲库';history.replaceState(null,'','#music');draw();edit(data.tracks[0])}
  });
  if(op==='refresh')return submit({type:'refresh'});
  if(op==='schedule')return panel('每日企划',`<p>每天上海时间 09:00 更新公开榜单。每天最多自动建立一份创作稿，积压 5 份后暂停新增。</p><small>本地队列 · 不自动扣费或向平台投稿</small>`,data.enabled?'暂停自动建稿':'恢复自动建稿',()=>submit({type:'schedule',enabled:!data.enabled}));
  if(op==='import')return panel('导入月报',`<label>CSV（UTF-8）<input name="csv" type="file" accept=".csv" required></label><small>作品ID,平台,月份,播放,收藏,已结算元</small><small>同作品、平台、月份覆盖更新。</small>`,'导入',async v=>{
   const rows=parseCSV((await v.csv.text()).replace(/^\uFEFF/,''));
   if(rows.shift()?.join(',')!=='作品ID,平台,月份,播放,收藏,已结算元')throw Error('请核对表头');
   return submit({type:'reports',rows:rows.map(row=>{
    const [id,channel,period,plays,saves,yuan]=row;
    if(row.length!==6||![plays,saves].every(k=>/^\d+$/.test(k))||!/^\d+(\.\d{1,2})?$/.test(yuan))throw Error('请核对数据格式');
    return {id,channel,period,plays:+plays,saves:+saves,cents:Math.round(yuan*100)};
   })});
  });
  if(!t)return;
  if(op==='track')return show(t);
  if(op==='edit')return edit(t);
  if(op==='cost')return panel('制作成本',moneyField('cost','累计成本（元）',t.cost),'保存',v=>submit({type:'cost',id,cents:Math.round(v.cost*100)}));
  if(op==='archive')return submit({type:'archive',id});
  if(op==='export')return openExport(t);
  if(op==='convert'&&t.id===exportTarget)return exportBatch([{name:t.title+'-版本'+(+i+1)+'.wav'}],t.versions[i]);
  if(op==='copyWav'||op==='copyFolder'){
   const folder=op==='copyWav'?data.wavDir:data.materialsDir+(data.materialsDir.includes('\\')?'\\':'/')+id;
   try{await navigator.clipboard.writeText(folder);const b=document.querySelector(`[data-label="${key}"]`);if(b)b.textContent='已复制路径'}catch{if($('dialog').open)$('musicError').textContent=folder;else toast(folder)}
   return;
  }
  if(['style','lyrics','copyId'].includes(op)){
   try{await navigator.clipboard.writeText(op==='style'?t.prompt:op==='lyrics'?t.lyrics:id);$('musicError').textContent='';const b=document.querySelector(`[data-label="${key}"]`);if(b)b.textContent='已复制'}
   catch{$('musicError').textContent=op==='copyId'?id:'请选中文字手动复制'}
  }
  if(op==='master'&&!t.versions[i].previewOnly)return panel('准备发行',`<h3>${h(t.title)} · 版本 ${+i+1}</h3><label>艺名<input required name="artist" maxlength="160"></label>
   <label>署名与实际创作分工<input required name="credits" maxlength="500"></label>
   <label>录音来源与授权凭证（仅本机留存）<input required name="rights" maxlength="500"></label>
   <div class="musicLine">${Object.keys(data.channels).map(ch=>`<label class="check"><input type="checkbox" name="channels" value="${ch}" ${focusChannels.includes(ch)?'checked':''}>${ch}</label>`).join('')}</div>
   <label class="check"><input required type="checkbox">我已试听，确认母带、所选渠道发行权和 AI 声明。确认后锁定版本。</label><small>生成资料后，在所选平台官网分别提交。若已委托全网发行，请勿重复投稿。</small>`,'确认版本并准备投稿',async(v,values)=>{
    if(await submit({...v,type:'approve',id,channels:values.getAll('channels'),confirmed:true,master:t.versions[i].hash}))releaseHome()
   });
  if(op==='receipt')return panel(h(channel)+' · 登记回执',`<label>平台状态<select name="status">${(['已上线'].includes(t.releases[channel]?.status)?['下架']:t.releases[channel]?.status==='审核中'?['已上线','退回']:['审核中','已上线',...(!t.releases[channel]?['退回']:[])]).map(k=>`<option>${k}</option>`).join('')}</select></label><label>回执编号、上架链接或退回原因<input name="ref" maxlength="360" required></label>`,'登记',v=>submit({type:'receipt',id,channel,...v}));
  if(op==='report')return financial(t,channel);
 }
 document.addEventListener('click',e=>{
  const key=e.target.closest('[data-label]')?.dataset.label;
  if(page===13&&key&&!saving)action(key).catch(e=>toast(e.message));
 });
 document.getElementById('dialog').addEventListener('close',()=>{if(!$('dialog').open)$('labelPanel')?.querySelectorAll('audio,video').forEach(x=>x.pause())});
 setInterval(()=>{if(page===13&&!saving&&(!$('dialog').open||$('labelPanel')?.dataset.track)&&!document.hidden)open()},5000);
 return {open};

})();
