'use strict';
const labelDesk=(()=>{
 let data,tab='曲库',saving=false,filter='全部',seq=0;

 const endpoint='/api/music',cash=n=>money(n/100),track=id=>data.tracks.find(t=>t.id===id);
 const button=(action,text,css='')=>`<button type="button" class="${css}" data-label="${action}">${text}</button>`;
 const front=t=>`<img class="sleeve" alt="" src="${endpoint}/cover?id=${t.id}">`;
 const moneyField=(name,label,v=0)=>`<label>${label}<input name="${name}" type="number" min="0" step=".01" value="${v/100}" required></label>`;
 function status(t){
  if(t.archived)return '已归档';
  if(t.external)return t.releases['汽水音乐'].status;
  if(t.daily&&!t.versions.length)return '待生成';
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
   if(!data||x.rev!==data.rev||x.market.summaryDay!==data.market.summaryDay||JSON.stringify(x.exports)!==JSON.stringify(data.exports)||data.refreshing!==x.refreshing||JSON.stringify(x.incoming)!==JSON.stringify(data.incoming)||x.error!==data.error||!$('labelNav')||!$('mode').querySelector('[data-label="schedule"]')){data=x;draw()}
   if(location.hash.startsWith('#music/order/')){
    const id=location.hash.slice(13);history.replaceState(null,'','#music');tab='定制订单';draw();
    if(data.orders.some(o=>o.id===id))orderPanel(id);return;
   }
   if(location.hash==='#music/market'){if(tab!=='市场与策略'){tab='市场与策略';draw()}return}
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
    if(latest&&!latest.archived&&!latest.versions.length&&['title','prompt','lyrics','question','shots'].every(k=>JSON.stringify(latest[k])===JSON.stringify(old[k])))r=await send(current.rev);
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
  $('labelDesk').innerHTML=`<div class="top"><h1>数字唱片</h1>${button('compose',svg('spark')+'创作音乐','primary')}${button('new',svg('plus')+'新建作品','plain')}</div>
   ${(data.incoming||[]).map(line=>`<p class="alert">${h(line)}</p>`).join('')}
   ${data.error?`<p class="alert">${h(data.error)}</p>`:''}
   <div class="labelStats">${stats.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
   <div id="labelNav">${['曲库','音轨导出','市场与策略','发行','定制订单','收益'].map(x=>button('tab:'+x,x,tab===x?'active':'')).join('')}</div>
   <section id="labelContent"></section>`;
  const box=$('labelContent');
  if(tab==='曲库'){
   const best=tracks.filter(t=>t.production&&!t.approval&&!t.external&&!t.archived&&!t.versions.length&&t.production.check.score>=75)
    .sort((a,b)=>b.production.check.score-a.production.check.score).slice(0,3);
   const items=filter==='优先制作'?best:tracks.filter(t=>filter==='全部'?!t.archived:status(t)===filter);
   box.innerHTML=study.inbox()+`<div class="ct"><h2>${filter==='已归档'?'已归档':'我的作品'}</h2><select id="musicFilter" aria-label="作品状态">${[...new Set(['全部','优先制作',filter,...tracks.map(status)])].map(x=>`<option ${x===filter?'selected':''}>${x}</option>`).join('')}</select></div>`+
    items.map(t=>button('track:'+t.id,`${front(t)}<span><b>${h(t.title)}</b><small>${best.includes(t)?'优先 · ':''}${t.production?t.production.check.score+' 分 · ':''}${t.daily?h(data.languages[t.language].label+' · '+data.genres[t.genre].label)+' · ':''}${h(t.language?t.subject:t.prompt===data.styles[t.style][1]?data.styles[t.style][0]:'自定义')} · ${t.created.slice(0,10)}</small></span>${tag(t)}${icon(15)}`,'recordRow')).join('');
   if(!items.length)box.insertAdjacentHTML('beforeend',`<p class="ow-empty">${data.refreshing?'正在研究榜单…':'暂无作品'}</p>`);
   box.insertAdjacentHTML('beforeend',study.assets());
   $('musicFilter').onchange=e=>{filter=e.target.value;draw()};
  }else if(tab==='音轨导出')exportPage(box);
  else if(tab==='定制订单')ordersPage(box);
  else if(tab==='市场与策略')box.innerHTML=marketView();
  else if(tab==='发行')releasePage(box,tracks);
  else{
   const costs=tracks.reduce((n,t)=>n+t.cost,0);
   box.innerHTML=`<div class="ct"><h2>发行净额　${cash(add('net'))}</h2>${button('import','导入月报')}</div><small>已结算 ${cash(add('income'))}　/　成本 ${cash(costs)}　/　仅含已录入数据</small>
   ${table(['作品','播放','收藏','成本','结算','净额'],tracks.map(t=>`<tr><td>${button('cost:'+t.id,h(t.title),'link')}</td><td>${t.totals.reports?fmt(t.totals.plays):'—'}</td><td>${t.totals.reports?fmt(t.totals.saves):'—'}</td><td>${cash(t.cost)}</td><td>${t.totals.reports?cash(t.totals.income):'—'}</td><td>${cash(t.totals.net)}</td></tr>`))}
   <h2>平台月报</h2>${table(['作品 / 渠道','月份','播放','收藏','完播','已结算'],tracks.flatMap(t=>Object.values(t.reports).map(r=>`<tr><td>${h(t.title)} · ${h(r.channel)}</td><td>${r.period}</td><td>${r.plays}</td><td>${r.saves}</td><td>${r.completed??'—'}</td><td>${cash(r.cents)}</td></tr>`)))}`;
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
 const study=musicStudy({get:()=>data,panel,button,submit,show,edit,write:async(idea,form,options)=>{
  saving=true;++seq;
  const go=form.querySelector('.foot button'),label=go.textContent;go.disabled=true;go.textContent='正在作词…';
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'write',idea,...options,rev:data.rev})});
   const x=await r.json();if(!r.ok)throw Error(x.error||'作词失败');return x;
  }finally{saving=false;go.disabled=false;go.textContent=label}
 }});
 function clipView(t,v,i){
  if(t.archived||v.issues.length)return '';
  const action='clip:'+t.id+':'+i;
  if(!v.clip)return button(action,'剪辑获客短视频','link');
  const url=`${endpoint}/clip?id=${t.id}&hash=${v.hash}`;
  return `<details class="clipView"><summary>${v.clip.duration||15} 秒${v.clip.privateCut?'试听样片':'推广短视频'}</summary>
    <video preload="none" controls playsinline src="${url}"></video>
    <p>${h(v.clip.copy)}</p><div class="musicLine"><a download href="${url}&download=1">下载 MP4</a>
    ${!v.clip.privateCut?button('copyClip:'+t.id+':'+i,'复制文案','link'):''}
    ${button('lead:'+t.id,'登记咨询','link')}${button(action,t.master===v.hash&&v.clip.privateCut?'制作推广版':'重新剪辑','link')}</div></details>`;
 }
 function chartCard(x){
  const status=x.blocked?'待授权':x.failed?x.reason:x.manual?'手动导入':x.count?x.count+' 首':'待更新';
  const info=[x.published&&'榜期 '+x.published,x.at&&(x.manual?'导入 ':'采集 ')+x.at].filter(Boolean).join(' · ');
  return `<section class="card musicChart"><div class="ct"><a href="${h(x.url)}" target="_blank" rel="noopener noreferrer">${h(x.name)} ↗</a>
   <small>${h(status)}${x.cached?' · 缓存':''}</small></div>
   ${info?'<small>'+h(info)+'</small>':''}
   ${x.reference?'<small>QQ 站内播放周榜 · 仅供参考</small>':''}
   ${x.blocked?'<p>抖音开放平台需要音乐榜单权限。</p>':''}
   <ol>${x.top.map(r=>`<li>${h(r.title)}${r.artist?' <span>'+h(r.artist)+'</span>':''}</li>`).join('')}</ol>
   <div class="musicLine">${x.count?button('chart:'+x.key,'查看全部 '+x.count+' 首','link'):''}
    ${['qq','soda','dy'].includes(x.key)?button('chartImport:'+x.key,'导入榜单',x.blocked?'primary':'link'):''}
    ${x.blocked?button('chartAuth','授权设置','link'):''}</div></section>`;
 }
 async function fullChart(key){
  const x=data.market.charts.find(c=>c.key===key);
  const r=await fetch(endpoint+'/chart?key='+encodeURIComponent(key));
  const result=await r.json();
  if(!r.ok||result.rev!==data.rev)throw Error('榜单已变化，请刷新');
  if(page!==13||tab!=='市场与策略'||$('dialog').open)return;
  const uses=result.rows.some(t=>t.uses!=null);
  panel(x.name,`<small>${x.cached?'缓存 · ':''}${x.manual?'手动导入 · ':''}${h(x.at)}${x.reference?' · QQ 站内播放周榜':''}</small>
   <ol class="allTracks">${result.rows.map(t=>`<li>${h(t.title)}<small>${h(t.artist||'')}${uses?' · 使用 '+fmt(t.uses)+' 次':''}</small></li>`).join('')}</ol>`);
 }
 function importChart(key){
  const x=data.market.charts.find(c=>c.key===key);
  const form=panel('导入 · '+x.name,`<label>粘贴榜单<textarea name="songs" rows="8" required maxlength="64000" placeholder="排名,歌名,歌手&#10;1,第一首歌,歌手甲&#10;2,第二首歌,歌手乙"></textarea></label>
   <label>或选择 UTF-8 文件<input type="file" accept=".csv,.tsv,.txt" name="sheet"></label>
   <small>从第 1 名起，最多 100 首。可直接粘贴表格或每行一个歌名。导入后当日优先使用，次日恢复自动采集。</small>`,'导入今日榜单',async v=>{
    const value=v.songs.replace(/^\uFEFF/,'');
    const lines=value.split(/\r?\n/).filter(line=>line.trim());
    const cells=value.includes('\t')?lines.map(line=>line.split('\t').map(x=>x.trim())):parseCSV(value);
    const byTitle=['歌名','歌曲名'].includes(cells[0]?.[0]);
    if(byTitle||['排名','名次'].includes(cells[0]?.[0]))cells.shift();
    const rows=cells.map((row,i)=>{
     if(row.length===1||byTitle&&row.length===2)return {rank:i+1,title:row[0],artist:row[1]||''};
     if(row.length>3||!/^\d+$/.test(row[0])||Number(row[0])!==i+1)throw Error('第 '+(i+1)+' 行请按排名、歌名、歌手填写');
     return {rank:i+1,title:row[1],artist:row[2]||''};
    });
    if(await submit({type:'chartImport',key,rows}))toast('已导入 '+rows.length+' 首');
   });
  form.elements.sheet.onchange=async()=>{
   const file=form.elements.sheet.files[0];
   if(!file)return;
   const el=form.elements.songs;
   el.value='';
   try{
    if(file.size>256*1024)throw Error();
    el.value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    $('musicError').textContent='';
   }catch{$('musicError').textContent='请选择 256 KB 以内的 UTF-8 文件'}
  };
 }
 const chartShort={qq:'QQ',soda:'汽水',dy:'抖音',cn:'Apple',net:'网易云'};
 function pitchEvidence(p){
  return p.evidence.map(e=>chartShort[e.key]+(e.manual?'（导入）':'')+' '+e.n+'/'+e.total).join('　');
 }
 function pitchView(p){
  return `<small>${h(p.theme)} · ${p.distinct?p.distinct+' 个不同歌名 · '+h(pitchEvidence(p)):'自主选题'}</small>
   <p>${h(p.idea)}</p><blockquote>${h(p.hook)}</blockquote>
   <small>${h(p.audience)} · ${h(p.sound)} · ${p.bpm} BPM</small>
   <p>${h(p.goal)}</p>`;
 }
 function researchView(m,s){
  if(!m.shared)return '';
  return `<div class="ct"><h2>今日选题</h2><small>${m.sourceCount} 个榜单 · ${m.sample} 条记录</small></div>
   ${s.pitches.map((p,i)=>`<details class="topic" ${i?'':'open'}><summary>${h(p.title)}　<span>${h(p.theme)} · ${h(p.sound)}</span></summary>
    ${pitchView(p)}
    <div class="musicLine">${button('pitch:'+i,'生成发行与获客稿','primary')}${button('pitchAI:'+i,'试唱副歌','plain')}</div></details>`).join('')||'<p>暂时没有符合条件的新选题，可更新榜单或自由创作。</p>'}
   <div class="charts signals">
    <section><h2>跨榜同名同歌手</h2>${m.shared.map(g=>`<p>${h(g.title)} <span>${h(g.artist)}</span><small>${g.places.map(p=>chartShort[p.key]+(p.manual?'（导入）':'')+' #'+p.rank).join('　')}</small></p>`).join('')||'<small>暂无匹配</small>'}</section>
    <section><h2>名次上升</h2>${m.rising.map(r=>`<p><b>↑ ${r.prev-r.rank}</b>${h(r.title)} <span>${h(r.artist||'')}</span><small>${chartShort[r.key]} · ${h(r.from)} #${r.prev} → #${r.rank}${r.days>1?' · 近 '+r.days+' 次采样上榜 '+r.seen+' 次':''}</small></p>`).join('')||'<small>暂无可对照的上升记录</small>'}</section>
   </div>
   <details><summary>主题依据</summary>
    ${m.themes.map(t=>`<p><strong>${h(t.name)}</strong> · ${t.distinct} 个不同歌名 · 平均占比 ${t.percent}%${t.supported?'':' · 样本不足'}<br>${h(pitchEvidence(t))}<br>${h([...new Set(t.evidence.flatMap(x=>x.examples||[]))].slice(0,4).join('　'))}</p>`).join('')}
    <p>只看歌名关键词。同一榜按歌名去重，先比较覆盖榜数，再比较各榜命中占比的均值。至少两榜、两个不同歌名才提案。近三首已用主题靠后。词稿来自独立创作素材，采用前可试听验证。</p>
    <p>跨榜匹配要求歌名和歌手一致。涨幅按各平台上期名次或昨日采集排名计算，手动导入不计算涨幅。参考周榜与缓存不参与统计。</p></details>`;
 }
 function marketView(){
  const m=data.market,s=data.strategy;
  return `<div class="ct"><h2>市场与选题</h2>${button('refresh',icon(11,16)+(data.refreshing?'采集中':'更新榜单'))}</div>
    ${researchView(m,s)}
    <div class="charts">${m.charts.map(chartCard).join('')}</div>
    <h2>每日选曲 · ${data.feedback.leader?'优先'+h(data.genres[data.feedback.leader].label):'轮换测试'}</h2>
    ${table(['曲风','已报作品','播放','收藏率','完播率','净额'],data.feedback.rows.map(r=>`<tr><td>${h(data.genres[r.genre].label)}</td><td>${r.n}</td><td>${r.plays}</td><td>${r.plays?(100*r.saves/r.plays).toFixed(1)+'%':'—'}</td><td>${r.completion==null?'—':(100*r.completion).toFixed(1)+'%'}</td><td>${r.n?cash(r.net):'—'}</td></tr>`))}
    <small>两种曲风各满 2 首、100 播放后，依次比较单曲净额、收藏率和可比完播率。每四轮探索一次。</small>
    <p>模板建议 · ${h(data.styles[s.choice][0])}　${h(s.reason)}</p>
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
  const external=tracks.filter(t=>t.external&&!t.archived);
  const current=tracks.filter(t=>!t.external&&!t.archived&&t.versions.length);
  const waiting=current.filter(t=>!t.approval);
  const ready=current.filter(t=>t.approval);
  box.innerHTML=`<div class="ct"><h2>发行渠道</h2><small>官网提交 · 按回执更新</small></div>
   <div class="releaseSites">${focusChannels.map(ch=>`<section><b>${h(ch)}</b>${web(ch,ch==='汽水音乐'?'合作平台':'网易音乐人')}</section>`).join('')}</div>
   ${external.map(t=>`<article class="card releaseCard"><div class="ct"><h2>${h(t.title)}</h2>${button('track:'+t.id,'查看作品','link')}</div>${platform(t)}</article>`).join('')}
   ${ready.map(t=>`<article class="card releaseCard">
    <div class="ct"><h2>${h(t.title)}</h2>${button('track:'+t.id,'查看作品','link')}</div>
    <small>${h(t.approval.artist)} · 版本 ${t.versions.findIndex(v=>v.hash===t.master)+1} · AI 生成</small>
    <div class="musicLine releaseFiles">${[['master.wav','母带 WAV'],['cover.png','封面'],['lyrics.txt','歌词'],['metadata.json','作品信息']].map(([name,label])=>`<a href="${endpoint}/material?id=${t.id}&name=${name}">${label}</a>`).join('')}
    <a href="${endpoint}/package?id=${t.id}">下载发行包</a>${button('copyFolder:'+t.id,'复制资料路径','link')}</div>
    ${releaseRows(t)}</article>`).join('')}
   ${waiting.length?'<h2>待确认作品</h2>':''}
   ${waiting.map(t=>button('track:'+t.id,`${front(t)}<span><b>${h(t.title)}</b><small>${t.recommended?'试听后选择发行版本':status(t)==='仅供试听'?'需要另有发行授权的新录音':'请检查录音质量'}</small></span>${tag(t)}${icon(15)}`,'recordRow')).join('')}
   ${current.length||external.length?'':'<p class="ow-empty">曲库录音会显示在这里</p>'}`;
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
 function writingView(t){
  const p=t.production,a=p.check,id=t.id;
  return `<div class="ct"><h2>双版创作稿</h2><a href="${endpoint}/writing?id=${id}" download="${h(t.title)}-双版创作稿.zip">下载两套稿件 ↓</a></div>
   <details><summary>词稿 ${a.score} 分 · ${a.chars} ${a.unit} · ${a.lines} 行</summary>
    <small>${Object.entries(a.scores).map(([k,v])=>h(k)+' '+v).join(' · ')}</small>
    <p>${h(t.pitch?.idea||t.brief?.idea||'')}</p>
    <div class="musicLine">${button('style:'+id,'复制 Style','link')}${button('lyrics:'+id,'复制完整歌词','link')}</div>
    <small>录音发行前请核实商用权。免费及赠送额度生成的版本仅供试听。</small>
    <p>${h(t.prompt)}</p><pre>${h(t.lyrics)}</pre>
    <small>${a.finals.length?'副歌韵脚　'+h(a.finals.join(' / '))+' · ':''}库内对照 ${a.compared} 首</small>
    <small>评分只检查词稿结构和重复度，需人工试听。</small>
    ${a.issues.map(s=>`<p class="red">${h(s)}</p>`).join('')}${a.matches.length?'<pre>'+h(a.matches.join('\\n'))+'</pre>':''}
   </details>
   <details><summary>获客 · 15 秒</summary>
    <pre>${h(p.script)}</pre><p>${h(p.copy)}</p>
    <div class="musicLine">${button('copyScript:'+id,'复制分镜','link')}${button('copyPost:'+id,'复制文案','link')}</div>
   </details>
   ${t.originalDraft?`<details><summary>扩写前的原稿</summary><p>${h(t.originalDraft.prompt)}</p><pre>${h(t.originalDraft.lyrics)}</pre></details>`:''}`;
 }
 function fullDraft(){
  const form=panel('发行与获客',`<label>歌名<input required name="title" maxlength="80"></label>
   <label>故事大纲<textarea name="idea" rows="3" maxlength="300" required placeholder="谁在哪里经历了什么，最后发生了什么变化？"></textarea></label>
   <div class="orderFields"><label>听众<input name="audience" maxlength="80" required></label><label>编曲<select name="genre">${Object.entries(data.genres).map(([k,v])=>`<option value="${k}">${h(v.label)}</option>`).join('')}</select></label></div>
   <label>开场提问<input name="question" maxlength="160" required placeholder="一句话邀请观众分享经历"></label>
   <label>Style<textarea name="prompt" rows="2" required maxlength="900"></textarea></label>
   <div class="ct"><b>完整歌词</b>${button('longLyrics','本机 AI 作词','link')}</div>
   <textarea name="lyrics" aria-label="完整歌词" required rows="9" maxlength="5000" placeholder="粘贴原创歌词，使用 [Chorus] 标记副歌"></textarea><small>本机作词为初稿，保存前请检查语义和断句。</small>`,'生成双版创作稿',async v=>{
    if(await submit({type:'fullDraft',...v})){filter='全部';tab='曲库';history.replaceState(null,'','#music');draw();show(data.tracks[0])}
   });
  const fields=form.elements,go=form.querySelector('[data-label="longLyrics"]');
  const style=()=>{const g=data.genres[fields.genre.value];return g.label+'，'+g.bpm+' BPM，普通话演唱，主歌克制，副歌叠唱，桥段减配，尾副歌提升动态，目标时长 2 分 30 秒至 4 分钟'};
  fields.prompt.value=style();let last=fields.prompt.value;
  fields.genre.onchange=()=>{if(fields.prompt.value===last)fields.prompt.value=last=style()};
  go.onclick=async()=>{
   if(!fields.idea.reportValidity())return;
   const err=$('musicError');
   if(fields.lyrics.value.trim()){err.textContent='已有歌词，请先复制并清空再生成';return}
   go.disabled=true;fields.lyrics.readOnly=true;go.textContent='正在作词…';err.textContent='';
   const save=form.querySelector('.foot button');save.disabled=true;
   try{
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'write',full:true,genre:fields.genre.value,language:'zh',idea:[fields.title.value,fields.idea.value,fields.audience.value].join('。'),rev:data.rev})});
    const result=await r.json();if(!r.ok)throw Error(result.error||'作词失败');
    fields.lyrics.value=result.lyrics;
   }catch(e){err.textContent=e.message}
   finally{save.disabled=false;fields.lyrics.readOnly=false;go.disabled=false;go.textContent='本机 AI 作词'}
  };
 }
 function cutFields(t,v){
  const duration=v.clip?.duration||15;
  const start=v.clip?.start??Math.max(0,Math.min((v.duration||v.seconds)-duration,v.chorus??Math.floor(v.seconds*.4)));
  return `<audio controls preload="metadata" src="${endpoint}/audio?id=${t.id}&hash=${v.hash}"></audio>
   <div class="orderFields"><label>截取起点（秒）<input name="start" type="number" min="0" step="any" value="${start}" required></label>
    <label>时长<select name="duration">${[15,20,30].map(n=>`<option value="${n}" ${n===duration?'selected':''}>${n} 秒</option>`).join('')}</select></label></div>
   <div class="musicLine">${button('markCut','以当前进度为起点','link')}${button('previewCut','试听片段','link')}</div>`;
 }
 function cutOptions(values){return {start:Number(values.start),duration:Number(values.duration)}}
 function validCut(values,v){
  const {start,duration}=cutOptions(values);
  if(!Number.isFinite(start)||start<0||start+duration>(v.duration||v.seconds))throw Error('片段超出音频范围');
 }
 function edit(t){
  const preview=!t.id&&!data.canSaveMiaoxiang;
  const name=t.studio==='miaoxiang'?'妙响创作稿 · '+data.languages[t.language].label:'创作稿';
  const form=panel(name,`<label>作品名<input name="title" value="${h(t.title)}" maxlength="80" required></label>
   <label>风格<textarea name="prompt" rows="3" maxlength="900" required>${h(t.prompt)}</textarea></label>
   <details><summary>提示词库</summary>${Object.entries(data.library).map(([k,list])=>`<div class="musWords"><b>${k}</b>${list.map(word=>button('word:'+word,h(word))).join('')}</div>`).join('')}</details>
   <label>歌词<textarea name="lyrics" rows="10" maxlength="5000" required>${h(t.lyrics)}</textarea></label>
   ${t.production?`<details><summary>短视频开场与分镜</summary><label>开场提问<input name="question" maxlength="160" required value="${h(t.production.question)}"></label>${t.production.shots.map((s,i)=>`<label>${['0–3','3–12','12–15'][i]} 秒<input name="shot" required maxlength="200" value="${h(s)}"></label>`).join('')}</details>`:''}`,preview?'预览妙响指令':'保存创作稿',async v=>{
    if(preview){
     if(!v.lyrics.replace(/^\[.*?\]\s*$/gm,'').trim())throw Error('请填写演唱歌词');
     panel(name,studioDraft({...t,...v,versions:[]})+'<small>当前为预览，重启 OWT 服务后可保存新稿。</small>','返回修改',()=>edit({...t,...v}));
     return;
    }
    if(t.id){
     if(t.production){v.shots=new FormData(form).getAll('shot');delete v.shot}
     if(await submit({type:'edit',id:t.id,...v}))show(track(t.id));
    }else if(await submit({type:'miaoxiang',language:t.language,genre:t.genre,...v})){
     filter='全部';tab='曲库';history.replaceState(null,'','#music');draw();show(data.tracks[0]);
    }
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
     <div class="expTitle"><b>${h(x.title)}</b><small>${x.previewOnly?'仅供试听 · ':''}${time(x.seconds)} · ${h(x.ext.toUpperCase())} / ${h(x.codec.toUpperCase())} · ${x.rate/1000} kHz</small></div>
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
 async function copyStudio(){
  const el=$('studioText');
  try{await navigator.clipboard.writeText(el.textContent);toast('已复制妙响创作指令')}
  catch{el.closest('details').open=true;const selection=window.getSelection();selection.selectAllChildren(el);$('musicError').textContent='已选中指令，请手动复制'}
 }
 const plainText=t=>t.lyrics.replace(/^\[.*?\]\s*$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
 function platform(t){
  if(t.archived||t.approval)return '';
  const r=t.releases['汽水音乐'];
  return `<div class="musicLine">${r?`<b>汽水音乐 · ${h(r.status)}</b>${button('sodaReport:'+t.id,'记月报','primary')}`:''}
    ${button('sodaReceipt:'+t.id,r?'更新登记':'登记汽水发布','link')}</div>`;
 }
 function sampleView(t){
  if(!t.daily||t.archived)return '';
  const row=data.exports.find(r=>r.key===t.sample?.key);
  if(row)return `<details><summary>本地电子样歌 · 仅供试听</summary><audio controls preload="none" src="${exportUrl(row.key,'mp3')}&preview=1"></audio>${exportLinks(row)}</details>`;
  if(t.external||t.approval)return '';
  if(t.sample?.state==='queued')return '<small>本地样歌制作中</small>';
  return `<div class="musicLine"><small>${h(t.sample?.message||'')}</small>${button('sample:'+t.id,t.sample?'重做样歌':'制作本地样歌','link')}</div>`;
 }
 function studioDraft(t){
  if(t.archived||t.approval||t.external||!t.lyrics.replace(/^\[.*?\]\s*$/gm,'').trim())return '';
  const language=data.languages[t.language]?.label;
  const text=[`请为《${t.title}》创作一首完整的原创歌曲，包含主唱和伴奏。`,
   language?'演唱语言：'+language+'。':'沿用歌词原文的语言演唱。',
   t.studio==='miaoxiang'?t.prompt:'使用电子合成歌声。'+t.prompt,
   '按以下歌词演唱，保留原文。方括号内为段落标记，无需唱出。','',t.lyrics].join('\n');
  return `<details ${t.studio==='miaoxiang'&&!t.versions.length?'open':''}><summary>汽水音乐 · 妙响</summary>
   <details><summary>查看完整指令</summary><pre id="studioText">${h(text)}</pre></details>
   <div class="musicLine">${t.id?button('plainLyrics:'+t.id,'复制纯歌词','primary'):''}${button('copyStudio','复制完整指令','link')}<a href="https://music.douyin.com/studio" target="_blank" rel="noopener noreferrer">打开妙响 ↗</a></div>
   ${t.id?`<pre id="sodaLyrics">${h(plainText(t))}</pre>`:''}</details>`;
 }
 function show(t){
  const id=t.id,preparing=t.studio==='miaoxiang'&&!t.versions.length;
  const versions=t.versions.map((v,i)=>`<div class="take"><div class="ct"><b>版本 ${i+1}${v.hash===t.master?' · 母带':!t.approval&&v.hash===t.recommended?' · 技术推荐':''}</b><small>${v.seconds}s · ${v.rate/1000} kHz · ${v.bits} bit · 峰值 ${v.peak} dBFS</small></div>
   ${v.provider?`<small>${h(v.source)}</small>`:''}
   <audio controls preload="metadata" aria-label="${h(t.title)} 版本 ${i+1}" src="${endpoint}/audio?id=${id}&hash=${v.hash}"></audio>
   <div class="musicLine"><a download="${h(t.title)}-${i+1}.wav" href="${endpoint}/audio?id=${id}&hash=${v.hash}">下载 WAV</a>${data.exports.filter(x=>x.trackId===id&&x.source===v.fileHash).slice(0,1).map(x=>`<a download href="${exportUrl(x.key,'mp3')}">下载 MP3</a>`).join('')}${v.previewOnly?'<small>仅供试听 · 不可发行</small>':v.issues.length?`<small class="red">${h(v.issues.join(' · '))}</small>`:!t.approval&&!t.external&&!t.archived?button('master:'+id+':'+i,'准备发行','link'):''}</div>${clipView(t,v,i)}</div>`).join('');
  panel('作品详情',`<div class="trackHead">${front(t)}<div><h2>${h(t.title)}</h2>${tag(t)}<small>${h(t.daily?data.languages[t.language].label+' · '+data.genres[t.genre].label:t.prompt===data.styles[t.style][1]?data.styles[t.style][0]:'自定义')} · ${h(t.subject)}</small></div></div>
    ${preparing?studioDraft(t):''}
    ${platform(t)}${sampleView(t)}
    ${!t.archived&&!t.external?`<div class="musicLine draftActions">${!t.approval&&!t.versions.length?button('edit:'+id,'修改创作稿'):''}${button('export:'+id,'音轨导出',preparing?'':'primary')}${!t.approval?button('copyWav:'+id,'复制收件路径'):''}</div>`:''}
    ${t.pitch&&!t.external&&!t.full&&!t.editedAt&&!t.versions.length&&!t.archived?button('expand:'+id,'保留原稿并扩写双版','primary'):''}
    ${t.production?writingView(t):''}
    ${preparing?'':studioDraft(t)}
    ${t.production?'':`<details><summary>创作稿</summary><p>${h(t.prompt)}</p><pre>${h(t.lyrics)}</pre><div class="musicLine">${button('style:'+id,'复制风格','link')}${button('lyrics:'+id,'复制歌词','link')}</div></details>`}
    ${t.studyId?button('study:'+t.studyId,'制作过程与复盘','link'):''}
    ${versions}
    ${t.approval?`<div class="musicLine"><b>${h(t.approval.artist)}</b><a href="${endpoint}/package?id=${id}">下载发行包</a></div> ${releaseRows(t)}${button('copyFolder:'+id,'复制投稿资料路径','link')}`:t.archived||t.external?'':`<label class="takeInput" id="dropWav">拖入或选择 WAV<input type="file" multiple accept=".wav,audio/wav" id="takeFile"><small>自动收件 · ${h(t.title)}.wav</small></label>`}
    <div class="red">${(data.incoming||[]).map(h).join('<br>')}</div>
    <div class="musicLine">${button('cost:'+id,'成本 '+cash(t.cost),'link')}${button('copyId:'+id,'复制作品 ID','link')}${t.approval?'':button('archive:'+id,t.archived?'恢复':'归档','plain')}</div>
    ${t.pitch?`<details><summary>选题依据 · ${h(t.pitch.date)}</summary>${pitchView(t.pitch)}</details>`:''}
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
   <label>播放<input type="number" required min="0" name="plays"></label><label>收藏<input type="number" required min="0" name="saves"></label><label>完播次数（选填）<input type="number" min="0" name="completed"></label>${moneyField('income','已结算（元）')}<small>同月数据以本次保存为准。</small>`,'保存月报',v=>submit({type:'report',id:t.id,channel,period:v.period,plays:+v.plays,saves:+v.saves,completed:v.completed===''?null:+v.completed,cents:Math.round(v.income*100)}));
  const fields=form.elements;
  fields.period.onchange=()=>{
   const r=t.reports[channel+':'+fields.period.value];
   fields.plays.value=r?.plays??0;fields.saves.value=r?.saves??0;fields.completed.value=r?.completed??'';fields.income.value=(r?.cents||0)/100;
  };fields.period.onchange();
 }
 async function action(key){
  const [op,id,i]=key.split(':'),t=data&&track(id),channel=Object.keys(data?.channels||{})[i];
  if(op==='retry')return open();
  if(op==='copyStudio')return copyStudio();
  if(op==='tab'){
   if(id==='发行')return releaseHome();
   if(['#music/export','#music/release','#music/market'].includes(location.hash)&&id!=='音轨导出')history.replaceState(null,'','#music');
   if(id==='音轨导出')return openExport();
   if(id==='市场与策略')history.replaceState(null,'','#music/market');
   tab=id;draw();return
  }
  if(['compose','study','change','restore','reuse'].includes(op))return study.action(op,id,i);
  if(op==='order')return orderPanel(id);
  if(op==='lead')return orderPanel('',id);
  if(op==='copyClip'){await navigator.clipboard.writeText(t.versions[i].clip.copy);toast('已复制文案');return}
  if(op==='markCut'||op==='previewCut'){
   const f=$('labelPanel'),a=f.querySelector('audio'),e=f.elements;
   if(op==='markCut'){a.pause();a.ontimeupdate=null;e.start.value=a.currentTime.toFixed(2);return}
   const end=Number(e.start.value)+Number(e.duration.value);
   if(end>a.duration||!e.start.reportValidity()){$('musicError').textContent='片段超出音频范围';return}
   $('musicError').textContent='';a.currentTime=Number(e.start.value);
   a.ontimeupdate=()=>{if(a.currentTime>=end){a.pause();a.ontimeupdate=null}};await a.play();return;
  }
  if(op==='clip'){
   const v=t.versions[i],allow=t.master===v.hash&&!v.previewOnly;
   return panel('制作短视频',`<h3>${h(t.title)}</h3>${cutFields(t,v)}${allow?'<label class="check"><input name="publicUse" type="checkbox">已核实本曲短视频推广权，制作推广版</label>':'<small>仅供本机试听，不可对外发布</small>'}`,'生成竖屏 MP4',async values=>{
    validCut(values,v);$('labelPanel').querySelector('audio').pause();
    const b=$('labelPanel').querySelector('.foot button');b.disabled=true;b.textContent='制作中…';
    if(await submit({type:'clip',id,hash:v.hash,publicUse:!!values.publicUse,...cutOptions(values)})){
     show(track(id));const d=$('labelPanel').querySelectorAll('.take')[i].querySelector('details');d.open=true;d.scrollIntoView({block:'center'});
    }else{b.disabled=false;b.textContent='生成竖屏 MP4'}
   });
  }
  if(op==='new')return panel('新建作品',`<label>创作方向<select name="style"><option value="full">完整歌曲 · 发行与获客</option><option value="">短样稿 · 按当前策略</option>${data.styles.map(([label],i)=>`<option value="${i}">短样稿 · ${h(label)}</option>`).join('')}</select></label>`,'创建草稿',async v=>{
   if(v.style==='full')return fullDraft();
   if(await submit({type:'plan',style:v.style===''?null:+v.style})){filter='全部';tab='曲库';history.replaceState(null,'','#music');draw();edit(data.tracks[0])}
  });
  if(op==='copyScript'||op==='copyPost'){
   const text=op==='copyScript'?t.production.script:t.production.copy;
   try{await navigator.clipboard.writeText(text);toast('已复制')}catch{$('musicError').textContent='请在获客稿中选中文本复制'}return;
  }
  if(op==='pitchAI')return study.begin(null,null,data.strategy.pitches[id]);
  if(op==='pitch'){
   const pitch=data.strategy.pitches[id];
   if(await submit({type:'pitch',title:pitch.title})){
    tab='曲库';filter='全部';history.replaceState(null,'','#music');draw();show(data.tracks[0]);
   }
   return;
  }
  if(op==='chartImport')return importChart(id);
  if(op==='chart')return fullChart(id);
  if(op==='chartAuth')return panel('抖音开放平台',`<p>在 <a href="https://open.douyin.com/" target="_blank" rel="noreferrer">抖音开放平台 ↗</a> 为应用申请音乐榜单权限。</p><p>在服务端设置 OWT_DOUYIN_CLIENT_KEY 和 OWT_DOUYIN_CLIENT_SECRET，重启 OWT 后更新榜单。</p>`);
  if(op==='refresh'){
   const b=document.querySelector('[data-label="refresh"]');b.disabled=true;b.textContent='采集中…';
   try{await submit({type:'refresh'})}finally{if(b.isConnected){b.disabled=false;b.textContent='更新榜单'}}
   return;
  }
  if(op==='schedule')return panel('每日企划',`<p>北京时间 09:00 · 每日一稿 · 中文 → 英语 → 韩语</p>
   <div class="musicLine"><b>随稿制作本地样歌</b>${button('autoPreview',data.autoPreview?'已开启 · 关闭':'已关闭 · 开启','link')}</div>
   <small>样歌仅供试听。汽水生成和发布由你确认。</small>`,data.enabled?'暂停自动建稿':'恢复自动建稿',()=>submit({type:'schedule',enabled:!data.enabled}));
  if(op==='autoPreview')return submit({type:'autoPreview',enabled:!data.autoPreview});
  if(op==='import')return panel('导入月报',`<label>CSV（UTF-8）<input name="csv" type="file" accept=".csv" required></label><small>作品ID,平台,月份,播放,收藏,已结算元,完播次数（可省略末列）</small><small>同作品、平台、月份覆盖更新。</small>`,'导入',async v=>{
   const rows=parseCSV((await v.csv.text()).replace(/^\uFEFF/,''));
   const header=rows.shift()?.join(','),hasCompletion=header==='作品ID,平台,月份,播放,收藏,已结算元,完播次数';
   if(!hasCompletion&&header!=='作品ID,平台,月份,播放,收藏,已结算元')throw Error('请核对表头');
   return submit({type:'reports',rows:rows.map(row=>{
    const [id,channel,period,plays,saves,yuan,completed]=row;
    if(row.length!==(hasCompletion?7:6)||completed&&!/^\d+$/.test(completed)||![plays,saves].every(k=>/^\d+$/.test(k))||!/^\d+(\.\d{1,2})?$/.test(yuan))throw Error('请核对数据格式');
    return {id,channel,period,plays:+plays,saves:+saves,completed:completed?+completed:null,cents:Math.round(yuan*100)};
   })});
  });
  if(!t)return;
  if(op==='track')return show(t);
  if(op==='sample'){if(await submit({type:'sample',id}))show(track(id));return}
  if(op==='sodaReport')return financial(t,'汽水音乐');
  if(op==='sodaReceipt'){
   const r=t.releases['汽水音乐'];
   return panel('登记汽水发布',`<p>${h(t.title)}</p>
    <label>作品链接或平台编号<input required maxlength="360" name="ref" value="${h(r?.ref||'')}"></label>
    <label>平台状态<select name="status"><option>已上线</option>${r?'<option '+(r.status==='下架'?'selected':'')+'>下架</option>':''}</select></label>
    <label><input type="checkbox" required name="confirmed">我已在汽水核对作品和状态</label>`,'保存登记',async v=>{
     if(await submit({type:'sodaReceipt',id,...v,confirmed:v.confirmed==='on'}))show(track(id));
    });
  }
  if(op==='expand'){if(await submit({type:'expand',id}))show(track(id));return}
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
  if(['style','lyrics','plainLyrics','copyId'].includes(op)){
   try{await navigator.clipboard.writeText(op==='style'?t.prompt:op==='lyrics'?t.lyrics:op==='plainLyrics'?plainText(t):id);$('musicError').textContent='';const b=document.querySelector(`[data-label="${key}"]`);if(b)b.textContent='已复制'}
   catch{if(op==='plainLyrics'&&$('sodaLyrics'))window.getSelection().selectAllChildren($('sodaLyrics'));$('musicError').textContent=op==='copyId'?id:'请选中文字手动复制'}
  }
  if(op==='master'&&!t.versions[i].previewOnly)return panel('准备发行',`<h3>${h(t.title)} · 版本 ${+i+1}</h3><label>艺名<input required name="artist" maxlength="160"></label>
   <label>署名与实际创作分工<input required name="credits" maxlength="500"></label>
   <label>录音来源与授权凭证（仅本机留存）<input required name="rights" maxlength="500"></label>
   <div class="musicLine">${Object.keys(data.channels).map(ch=>`<label class="check"><input type="checkbox" name="channels" value="${ch}" ${focusChannels.includes(ch)?'checked':''}>${ch}</label>`).join('')}</div>
   <details open><summary>同时制作获客视频</summary>${cutFields(t,t.versions[i])}
    <label class="check"><input type="checkbox" name="promo">已确认短视频推广权，同时生成竖屏 MP4</label></details>
   <label class="check"><input required type="checkbox">我已试听，确认母带、所选渠道发行权和 AI 声明。确认后锁定版本。</label><small>生成资料后，在所选平台官网分别提交。若已委托全网发行，请勿重复投稿。</small>`,'确认版本并准备投稿',async(v,values)=>{
    const version=t.versions[i];
    if(v.promo)validCut(v,version);
    $('labelPanel').querySelector('audio').pause();
    const save=$('labelPanel').querySelector('.foot button');save.disabled=true;save.textContent='准备中…';
    if(!await submit({...v,type:'approve',id,channels:values.getAll('channels'),confirmed:true,master:version.hash})){
     save.disabled=false;save.textContent='确认版本并准备投稿';return;
    }
    if(v.promo){
     toast('发行包已就绪，正在生成获客视频');
     await submit({type:'clip',id,hash:version.hash,publicUse:true,...cutOptions(v)});
     show(track(id));
    }else releaseHome();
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
