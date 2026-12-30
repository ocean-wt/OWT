'use strict';
function musicStudy({get,panel,button,submit,show,write,edit}){
 const themes=[
  {label:'初雪重逢',idea:'第一场雪落下，两位老朋友在车站认出彼此',lyrics:{
   zh:['雪落车站','站牌下积了薄雪','纸杯还冒着热气','有人敲了敲长椅','我认出你的笑声','那年冬天又回来','落在你蓝色围巾','这趟车让它先走','陪我再等一场雪'],
   ko:['눈 내리는 정류장','정류장에 눈이 와','종이컵에 김이 나','누가 벤치를 두드려','그 웃음은 너잖아','우리 겨울이 돌아와','파란 목도리 위로','이 차는 그냥 보내자','눈을 조금 더 보자'],
   en:['Blue Scarf','Snow collects along the sign','Steam curls from my paper cup','Someone taps the wooden seat','I know that laugh by heart','Our winter finds us here','On your old blue scarf','Let this bus go by','Stay for one more flake']}},
  {label:'夏夜骑行',idea:'夏夜骑车穿过城市，和朋友追着天亮',lyrics:{
   zh:['风穿过车轮','路口亮起一盏绿灯','街角面包刚出炉','你按两声旧车铃','我把影子甩身后','让风穿过车轮','一路追到天亮','把城市骑成一条河','朝着太阳的方向'],
   ko:['두 바퀴의 여름','골목 끝에 초록불','빵 냄새가 번져 와','네 자전거 종이 울려','그림자를 앞질러','두 바퀴로 밤을 건너','해가 뜰 때까지','도시가 강이 되는 곳','우리 거기까지 가자'],
   en:['Spokes of Light','Green lights down the alley','Warm bread in the air','Your bell rings twice behind me','We race our shadows home','Spin the night to gold','Ride until the dawn','Turn this town into a river','Keep the wheels in song']}},
  {label:'独自远行',idea:'独自离开熟悉的城市，在海边重新出发',lyrics:{
   zh:['口袋里的海','旧车票折成小船','装进外套的口袋','沿着陌生的海岸','我听见新的名字','把海装进口袋','带走一阵潮声','独自也能去远方','从今天重新出发'],
   ko:['주머니 속 바다','버스표를 접어서','작은 배를 만들었어','낯선 바닷길 위에','내 이름을 불러 봐','주머니에 바다를 담아','파도 소릴 데려가','혼자여도 멀리 갈래','오늘부터 다시 시작해'],
   en:['Pocket Tide','Fold my ticket into sails','Slip them in my coat','Walk a coast without a map','Try my name out loud','Carry a pocket of ocean','Take the tide along','I can travel on my own','Every mile a new beginning']}}
 ];
 const options=(list,key)=>Object.entries(list).map(([id,x])=>`<option value="${id}" ${id===key?'selected':''}>${h(x.label)}</option>`).join('');
 const sound=song=>[get().languages[song.language||'zh'].label,get().genres[song.genre||'pop'].label].join(' · ');
 const hint=song=>get().languages[song.language||'zh'].hint;
 const stages=[['intro','前奏','铺场',1],['verse','主歌','讲故事',1],['pre','预副歌','蓄力',2],['hook','副歌','记忆点',3],['bridge','间奏桥段','留白',2],['outro','尾奏','收束',1]];
 const names={energy:'编曲能量',vocal:'人声位置',space:'人声回声',drums:'鼓组',tune:'旋律走向',line:'一句歌词'};
 const presets={energy:['','克制','推进','打开'],vocal:['靠后','居中','靠前'],space:['干声','轻回声','长回声'],drums:['无鼓','轻拍','常规','密拍'],tune:['原走向','错位变奏']};
 const refFields={source:'来源 / 时间点',genre:'曲风',voice:'人声',form:'结构',arrangement:'配器',mood:'情绪推进'};
 const pick=(items,n)=>items.map((x,i)=>x?`<option value="${i}" ${i===n?'selected':''}>${h(x)}</option>`:'').join('');
 const lookup=id=>get().studies.find(s=>s.id===id);
 const url=(s,t)=>`/api/music/study?id=${s.id}&hash=${t.fileHash}`;
 const sec=frames=>(frames/44100).toFixed(1);
 const range=(p,full)=>`${full?sec(p.start):'0'}–${sec((full?p.start:0)+p.frames)} 秒`;
 const current=s=>s.takes[s.current];
 const option=(k,n)=>`<select name="${k}">${pick(presets[k],n)}</select>`;
 const draftRow=s=>button('study:'+s.id,`<span><b>${h(s.title)}</b><small>${h(sound(current(s).song))} · ${current(s).song.bpm} BPM</small></span><span class="tag">${s.pending!=null?'待对照':current(s).full?'整曲试听':'副歌试听'}</span>`,'recordRow studyRow');
 function inbox(){const list=get().studies.filter(s=>!s.trackId);return list.length?`<div class="ct"><h2>制作中</h2><small>${list.length} 首</small></div>${list.map(draftRow).join('')}`:''}
 function assets(){
  const list=get().studies.filter(s=>s.asset);
  return list.length?`<details><summary>创作素材 · ${list.length}</summary>${list.map(s=>`<article class="recipe"><div class="ct"><b>${h(s.title)} · V${s.current+1}</b>${button('reuse:'+s.id,'沿用配方','link')}</div><p>${h(sound(current(s).song))} · ${current(s).song.bpm} BPM<br>${h(s.asset.pattern)}<br>${h(s.asset.note)}</p>${button('study:'+s.id,'查看原始复盘','link')}</article>`).join('')}</details>`:'';
 }
 async function send(step,s,values={}){
  const f=$('labelPanel'),go=f.querySelector('.foot button');
  if(go){go.disabled=true;go.setAttribute('aria-busy','true')}
  try{
   if(await submit({type:'study',step,id:s?.id,base:s?.current,pending:s?.pending,...values})){
    const next=lookup(get().studyId);
    if(next.trackId)show(get().tracks.find(x=>x.id===next.trackId));else open(next);
   }
  }finally{if(go){go.disabled=false;go.removeAttribute('aria-busy')}}
 }
 function begin(orderId,sourceId,pitch){
  const order=get().orders.find(o=>o.id===orderId),source=lookup(sourceId);
  const existing=order&&get().studies.find(s=>s.orderId===orderId&&!s.trackId);
  if(existing)return open(existing);
  const form=panel('创作音乐',`${!order&&!source?'<label>制作方式<select name="studio"><option value="local">本机电子样歌</option><option value="miaoxiang">汽水音乐 · 妙响</option></select></label>':''}
   ${source?`<small>沿用《${h(source.title)}》 · ${h(source.asset.pattern)}</small>`:assets()}
   <div class="orderFields"><label>演唱语言<select name="language">${options(get().languages,source?current(source).song.language:'zh')}</select></label>
   <label>编曲风格<select name="genre">${options(get().genres,source?current(source).song.genre:'pop')}</select></label></div>
   <div class="orderFields"><label>主题<select name="theme"><option value="">自定义</option>${options(themes)}</select></label>
   <label>词稿<select name="writer"><option value="ai">本机 AI 作词</option><option value="manual">自己填词</option><option value="theme" disabled>原创主题词稿</option></select></label></div>
   <label data-local>给谁听，在哪里听<input name="audience" required maxlength="80" placeholder="如：下班通勤的人，刷到 15 秒短视频"></label>
   <label>创意<textarea name="idea" required maxlength="300" rows="3" placeholder="一个画面、一句话，或客户的原话">${h(order?.brief||'')}</textarea></label>
   <label data-local>这次怎么判断好不好<input name="goal" maxlength="160" required placeholder="如：听一遍能复述副歌第一句"></label>
   <details data-local><summary>参考听记 · 可选，最多 3 条</summary><div id="refRows"></div>${button('ref','＋ 添加参考','link')}</details>
   <small data-local>本机电子样歌 · 仅供试听</small>`,'编排歌曲',async v=>{
    if(v.studio==='miaoxiang'){
     const {language,genre}=v,style=get().genres[genre];
     let [title='',...lines]=v.writer==='theme'?themes[v.theme].lyrics[language]:[];
     if(v.writer==='ai'){
      const x=await write(v.idea,form,{language,genre});
      if(!x||!form.isConnected||!$('dialog').open)return;
      title=x.title;lines=x.lines;
     }
     if(title&&get().tracks.some(t=>t.title===title))title+=' · '+style.label;
     const lyrics=lines.length?['[Verse]',...lines.slice(0,4),'','[Chorus]',...lines.slice(4)].join('\n'):'';
     const prompt=[style.label,style.bpm+' BPM','电子合成歌声，咬字清晰，副歌叠加轻和声',v.idea].filter(Boolean).join('，');
     return edit({studio:'miaoxiang',title,language,genre,prompt,lyrics});
    }
    const refs=[...form.querySelectorAll('.refNote')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-ref]')].map(el=>[el.dataset.ref,el.type==='number'?Number(el.value)||null:el.value.trim()])));
    const brief={idea:v.idea,goal:v.goal,audience:v.audience,refs,orderId,sourceId};
    const hints=refs.map(r=>[r.genre,r.voice,r.form,r.arrangement,r.mood,r.bpm&&r.bpm+' BPM'].filter(Boolean).join('、')).join('；');
    const prompt=[v.idea,v.audience,v.goal,source?.asset.pattern,hints].filter(Boolean).join('。').slice(0,600);
    const {language,genre}=v,selected=get().genres[genre];
    const [title='',...lines]=v.writer==='theme'?themes[v.theme].lyrics[language]:[];
    const x=v.writer==='ai'?await write(prompt,form,{language,genre}):{title,style:selected.label,bpm:selected.bpm,lines};
    Object.assign(brief,{language,genre});
    if(!x||!form.isConnected||!$('dialog').open)return;
    if(v.writer==='theme'&&[...get().tracks,...get().studies].some(t=>t.title===x.title))x.title+=' · '+selected.label;
    const original=source&&current(source);
    if(original&&(original.song.genre||'pop')===genre){x.bpm=original.song.bpm;x.style=original.song.style}
    else if(refs.length){
     const bpms=refs.map(r=>r.bpm).filter(n=>n>=80&&n<=112);
     if(bpms.length)x.bpm=Math.round(bpms.reduce((a,b)=>a+b,0)/bpms.length);
     x.style=refs.map(r=>[r.genre,r.voice,r.arrangement].join(' · ')).join('；').slice(0,160);
    }
    score(brief,x,original?.parts);
   });
  const fields=form.elements;
  if(pitch){
   fields.genre.value=pitch.genre;fields.audience.value=pitch.audience;
   fields.idea.value=pitch.idea+' 副歌从“'+pitch.hook+'”展开。';fields.goal.value=pitch.goal;
  }
  const external=()=>fields.studio?.value==='miaoxiang';
  if(fields.studio)fields.studio.onchange=()=>{
   const online=external();
   for(const row of form.querySelectorAll('[data-local]')){
    row.hidden=online;
    row.querySelectorAll('input,select,textarea').forEach(el=>el.disabled=online);
    if(online)row.querySelectorAll('audio').forEach(el=>el.pause());
   }
   if(!fields.theme.value)fields.writer.value=online?'manual':'ai';
   fields.idea.required=!online||fields.writer.value==='ai';
   form.querySelector('.foot button').textContent=online?'编辑妙响创作稿':'编排歌曲';
  };
  let previousIdea='';
  fields.theme.onchange=()=>{
   const theme=themes[fields.theme.value];
   fields.writer.querySelector('[value="theme"]').disabled=!theme;
   if(!fields.idea.value.trim()||fields.idea.value===previousIdea)fields.idea.value=theme?.idea||'';
   previousIdea=theme?.idea||'';
   if(theme){
    fields.writer.value=fields.idea.value===theme.idea?'theme':'ai';
    if(!fields.audience.value)fields.audience.value='日常耳机试听';
    if(!fields.goal.value)fields.goal.value='听清副歌第一句，能记住主旋律';
   }else if(fields.writer.value==='theme')fields.writer.value=external()?'manual':'ai';
   fields.idea.required=!external()||fields.writer.value==='ai';
  };
  fields.idea.oninput=()=>{if(fields.writer.value==='theme'){fields.writer.value=external()?'manual':'ai';fields.writer.onchange()}};
  fields.writer.onchange=()=>{
   if(fields.writer.value==='theme')fields.idea.value=themes[fields.theme.value].idea;
   fields.idea.required=!external()||fields.writer.value==='ai';
  };
  form.querySelector('[data-label="ref"]').onclick=e=>{
   const wrap=$('refRows');if(wrap.children.length>=3)return;
   const row=document.createElement('div');row.className='orderFields refNote';
   row.innerHTML=`<div class="refAudio"><label>自有或获授权的录音 · 只在本页播放<input type="file" accept="audio/*"></label><audio controls hidden></audio><div class="musicLine" hidden><button type="button" class="link" data-mark>标记当前时间</button><button type="button" class="link" data-tap>跟拍测速</button></div></div>`+Object.entries(refFields).map(([key,label])=>`<label>${label}<input required data-ref="${key}" maxlength="${key==='source'?160:80}"></label>`).join('')+`<label>BPM（如已知）<input type="number" min="30" max="300" data-ref="bpm"></label><button class="link" type="button" data-remove>移除</button>`;
   wrap.append(row);const add=e.currentTarget;add.hidden=wrap.children.length>=3;
   const audio=row.querySelector('audio'),source=row.querySelector('[data-ref=source]'),input=row.querySelector('[type=file]');
   let fileUrl='',taps=[];
   const release=()=>{audio.pause();if(fileUrl)URL.revokeObjectURL(fileUrl);fileUrl=''};
   const observer=new MutationObserver(()=>{if(!row.isConnected||!$('dialog').open){release();observer.disconnect()}});
   observer.observe($('dialog'),{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
   input.onchange=()=>{
    release();const file=input.files[0];if(!file)return;
    fileUrl=URL.createObjectURL(file);audio.src=fileUrl;audio.hidden=row.querySelector('.musicLine').hidden=false;
    source.value=file.name.slice(0,140);taps=[];row.querySelector('[data-ref=bpm]').value='';
   };
   audio.onplay=()=>form.querySelectorAll('audio').forEach(a=>{if(a!==audio)a.pause()});
   row.querySelector('[data-mark]').onclick=()=>{source.value=source.value.split(' @ ')[0].slice(0,140)+' @ '+audio.currentTime.toFixed(1)+' 秒'};
   row.querySelector('[data-tap]').onclick=e=>{
    const now=performance.now();if(now-taps.at(-1)>2000)taps=[];
    taps=[...taps.slice(-8),now];const intervals=taps.slice(1).map((x,i)=>x-taps[i]).sort((a,b)=>a-b);
    const bpm=Math.round(60000/intervals[Math.floor(intervals.length/2)]);
    if(taps.length>=4&&bpm>=30&&bpm<=300){row.querySelector('[data-ref=bpm]').value=bpm;e.currentTarget.textContent=bpm+' BPM · 继续跟拍'}
    else e.currentTarget.textContent='跟拍测速 · '+taps.length+' 拍';
   };
   row.querySelector('[data-remove]').onclick=()=>{row.remove();add.hidden=false};source.focus();
  };
 }
 function notes(b){
  return `<details><summary>创作依据 · ${h(b.audience)}</summary><p>${h(b.idea)}<br>验收：${h(b.goal)}</p>${b.refs.map(r=>`<p>${Object.entries(refFields).map(([k,n])=>`${n}：${h(r[k])}`).join('<br>')}${r.bpm?` · ${r.bpm} BPM`:''}</p>`).join('')}</details>`;
 }
 function score(b,x,parts){
  const rows=stages.map(([k,name,job,energy])=>{
   const p=parts?.find(z=>z.key===k),fixed={verse:6,pre:2,hook:8}[k];
   return `<div class="arrange"><b>${name}<small>${job}</small></b>${fixed?`<span>${fixed} 小节</span>`:`<select aria-label="${name}长度" name="${k}Bars">${pick(['','1 小节','2 小节','3 小节','4 小节'],p?.bars??2)}</select>`}<select aria-label="${name}能量" name="${k}Energy">${pick(presets.energy,p?.energy??energy)}</select></div>`;
  }).join('');
  const hook=parts?.find(p=>p.key==='hook');
  panel('编排歌曲',`<small>${h(sound(b))}</small>${notes(b)}<div class="orderFields"><label>歌名<input required name="title" maxlength="40" value="${h(x.title)}"></label><label>速度 BPM<input required type="number" name="bpm" min="80" max="112" value="${x.bpm}"></label></div>
   <label>风格笔记<input required maxlength="160" name="style" value="${h(x.style)}"></label>
   <div class="arrangement">${rows}</div>
   <div class="orderFields">${['vocal','space','drums','tune'].map(k=>`<label>副歌 · ${names[k]}${option(k,hook?.[k]??({vocal:1,space:1,drums:3,tune:0})[k])}</label>`).join('')}</div>
   <label>副歌 · 四行，${hint(b)}<textarea required rows="4" name="hook">${h(x.lines.slice(4).join('\n'))}</textarea></label>
   <details><summary>主歌草稿 · 扩写时可再填</summary><label>主歌三行 ＋ 预副歌一行<textarea rows="4" name="verse">${h(x.lines.slice(0,4).join('\n'))}</textarea></label></details>`,'试听 8 小节副歌',async v=>{
    const plan={};
    for(const [key] of stages){
     plan[key]={energy:+v[key+'Energy']};
     if(v[key+'Bars'])plan[key].bars=+v[key+'Bars'];
    }
    for(const k of ['vocal','space','drums','tune'])plan.hook[k]=+v[k];
    const lines=s=>s.trim().split(/\s*\n\s*/);
    if(lines(v.hook).length!==4)throw Error('请填写四行副歌');
    const verse=v.verse.trim()?lines(v.verse):[];
    if(verse.length>4)throw Error('主歌与预副歌合计最多四行');
    while(verse.length<4)verse.push('');
    await send('start',null,{...b,plan,title:v.title,style:v.style,bpm:+v.bpm,lines:[...verse,...lines(v.hook)]});
   });
 }
 function evidence(s){
  const t=current(s),track=get().tracks.find(x=>x.id===s.trackId);
  const orders=track?get().orders.filter(o=>o.work===track.id):[];
  const leads=track?get().orders.filter(o=>o.source===track.id):[];
  const source=lookup(s.sourceId);
  return `<details><summary>核对依据</summary>
   ${source?`<p>沿用《${h(source.title)}》V${source.current+1} · ${h(source.asset.pattern)}</p>`:''}
   <p>${h(t.song.style)} · 峰值 ${t.peak} dBFS<br>试听 WAV · SHA-256<br>${t.fileHash}</p>
   ${t.parts.filter(p=>p.hash).map(p=>`<p>${p.name} · ${range(p,t.full)} · ${presets.energy[p.energy]}${p.count?' / '+[presets.vocal[p.vocal],presets.space[p.space],presets.drums[p.drums],presets.tune[p.tune]].join(' / '):''}<br>PCM · ${p.hash}</p>`).join('')}
   ${track?`<p>作品维度 · 不能归因于这次改动<br>${track.totals.reports?'已登记 '+track.totals.plays+' 播放 · '+track.totals.saves+' 收藏 · 结算 ¥'+(track.totals.income/100).toFixed(2):'暂无平台月报'}<br>${leads.length?'短视频关联咨询 '+leads.length+' 条':'暂无短视频咨询记录'} · ${orders.length?'定制实收 ¥'+(orders.reduce((n,o)=>n+o.paid,0)/100).toFixed(2):'暂无交付订单记录'}</p>`:''}
   </details>`;
 }
 function history(s){
  const votes=s.takes.flatMap((t,i)=>(t.votes||[]).map(v=>`<p>V${t.parent+1} / V${i+1} · ${h(v.who)} · ${v.choice==null?'无偏好':'选 V'+(v.choice+1)}<br>${h(v.note)} · ${h(v.at)}</p>`));
  return `<details><summary>版本与复盘 · ${s.takes.length} 版</summary>${s.takes.map((t,i)=>{
   const e=t.edit,p=e&&t.parts.find(p=>p.key===e.key),value=n=>h(e.change==='line'?n:presets[e.change][n]);
   return `<article class="recipe"><div class="ct"><b>V${i+1} · ${t.full?'整曲':'副歌'}${i===s.current?' · 当前':''}</b>${!s.trackId&&s.pending==null&&i!==s.current&&t.full===current(s).full?button('restore:'+s.id+':'+i,'恢复','link'):''}</div>
    ${e?`<p>从 V${t.parent+1} 修改 ${p.name} ${range(p,t.full)}<br>${h(e.problem)} · 保留 ${h(e.preserve)}<br>${names[e.change]}：${value(e.before)} → ${value(e.after)}</p>`:''}
    <audio controls preload="none" src="${url(s,t)}" aria-label="版本 ${i+1}"></audio></article>`;
  }).join('')}${s.log.map(x=>`<p>${h(x.at)} · 选 V${x.to+1} · ${h(x.note)}</p>`).join('')}<strong>听众反馈 · ${votes.length} 条</strong>${votes.join('')}</details>`;
 }
 function open(s){
  if(s.pending!=null)return compare(s);
  const t=current(s),parts=t.parts.filter(p=>t.full||p.key==='hook');
  const f=panel(h(s.title),`<div class="ct"><b>V${s.current+1} · ${t.full?'整曲':'副歌'}试听</b><small>${h(sound(t.song))} · ${t.song.bpm} BPM · ${t.seconds.toFixed(1)} 秒</small></div>
   <div class="listenGoal">${h(s.brief.goal)}</div>
   <div class="sectionBar">${parts.map(p=>`<button type="button" data-part="${p.key}" style="--height:${p.energy*9}px"><span>${p.name}</span><small>${p.bars} 小节</small></button>`).join('')}</div>
   <audio id="studyPlayer" controls preload="metadata" src="${url(s,t)}"></audio>
   <div class="ct"><small id="segmentTime"></small>${s.trackId?'':button('change:'+s.id,'只改这一段','link')}</div>
   <pre id="segmentLines"></pre>
   ${t.full?'':`<label>扩写 · 主歌三行 ＋ 预副歌一行<textarea name="verse" rows="4" required placeholder="${hint(t.song)}">${h(t.song.lines.slice(0,4).join('\n').trim())}</textarea></label>`}
   ${s.trackId?`<p>${h(s.asset?.note??s.log.at(-1).note)}</p>${button('track:'+s.trackId,'回到作品')}`:`<label>${t.full?'保留这一版的理由':'副歌为什么值得继续'}<input required maxlength="160" name="note"></label>${t.full?`<label class="check"><input type="checkbox" name="reuse">留作下次的创作素材</label><label id="patternField" hidden>有效写法或下次要避开的地方<input name="pattern" maxlength="160"></label>`:''}`}
   ${notes(s.brief)}${history(s)}${evidence(s)}`,s.trackId?'':t.full?'选为样歌，收入曲库':'锁定副歌，扩成整曲',v=>send(t.full?'finish':'extend',s,{note:v.note,verse:v.verse?.trim().split(/\s*\n\s*/),reuse:!!v.reuse,pattern:v.pattern}));
  const player=$('studyPlayer');let end;
  function select(p,play){
   f.dataset.part=p.key;
   f.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.part===p.key));
   $('segmentTime').textContent=p.name+' · '+range(p,t.full);
   $('segmentLines').textContent=p.count?t.song.lines.slice(p.first,p.first+p.count).join('\n'):'器乐 · '+presets.energy[p.energy];
   if(play){player.currentTime=t.full?p.start/44100:0;end=player.currentTime+p.frames/44100;player.play().catch(()=>toast('播放失败'))}
  }
  select(parts.find(p=>p.key==='hook'));
  f.querySelectorAll('button[data-part]').forEach((b,i)=>b.onclick=()=>select(parts[i],true));
  player.ontimeupdate=()=>{if(player.currentTime>=end){player.pause();end=undefined}};
  player.onpause=()=>{end=undefined};
  player.onseeking=()=>{if(player.currentTime>=end)end=undefined};
  if(f.elements.reuse)f.elements.reuse.onchange=()=>{f.elements.pattern.required=f.elements.reuse.checked;$('patternField').hidden=!f.elements.reuse.checked};
  f.querySelectorAll('audio').forEach(a=>a.onplay=()=>f.querySelectorAll('audio').forEach(b=>{if(a!==b)b.pause()}));
 }
 function change(s,key){
  const t=current(s),p=t.parts.find(p=>p.key===key);
  const keys=p.count?['vocal','tune','drums','space','energy','line']:p.key==='bridge'?['energy','drums']:['energy'];
  const f=panel('修改'+p.name,`<small>V${s.current+1}　/　${range(p,t.full)}</small>
   <label>听到了什么问题<input name="problem" maxlength="160" required placeholder="如：第一句被鼓声盖住"></label>
   <label>必须保留什么<input name="preserve" maxlength="160" required placeholder="如：歌词、旋律和速度"></label>
   <label>只调整一项<select name="change">${keys.map(k=>`<option value="${k}">${names[k]}</option>`).join('')}</select></label>
   <div id="studyChange"></div>${button('study:'+s.id,'返回试听','link')}`,'生成对照版',v=>send('edit',s,{...v,key,index:+v.index,value:v.change==='line'?v.value:+v.value}));
  const field=f.elements.change;
  field.onchange=()=>{
   const k=field.value;
   $('studyChange').innerHTML=k==='line'?`<label>原句<select name="index">${t.song.lines.slice(p.first,p.first+p.count).map((x,i)=>`<option value="${i+p.first}">${h(x)}</option>`).join('')}</select></label><label>替换为<input required name="value" maxlength="100" placeholder="${hint(t.song)}"></label>`:`<label>从「${presets[k][p[k]]}」调整为<select name="value">${pick(presets[k].map((x,i)=>i===p[k]?'':x))}</select></label>`;
  };field.onchange();
 }
 function compare(s){
  const t=s.takes[s.pending],p=t.parts.find(x=>x.key===t.edit.key),old=current(s).parts.find(x=>x.key===p.key);
  const order=Math.random()<.5?[s.current,s.pending]:[s.pending,s.current];
  const begin=t.full?Math.max(0,p.start/44100-1.5):0,end=Math.min(t.seconds,(t.full?p.start/44100:0)+p.frames/44100+1.5);
  const f=panel('对照试听',`<div class="ct"><b>${p.name} · ${range(p,t.full)}</b><small>${t.full?'含前后衔接':'8 小节'}</small></div>
   <div class="listenGoal">${h(s.brief.goal)}</div>
   <div class="orderFields">${order.map((index,i)=>`<button type="button" class="blindPlay">▶　${'AB'[i]}</button><audio hidden preload="metadata" src="${url(s,s.takes[index])}"></audio>`).join('')}</div>
   <small>随机顺序 · 按段落 RMS 匹配音量 · 已记录 ${t.votes?.length||0} 条反馈</small>
   <label>判断<select name="mode"><option value="choose">我来选版</option><option value="vote">记录听众反馈</option></select></label>
   <label id="listener" hidden>听众代号<input name="who" maxlength="50"></label>
   <label>更符合目标的是<select name="pick" required><option value="">请选择</option><option value="0">A</option><option value="1">B</option><option value="tie" disabled>无明显差别</option></select></label>
   <label>理由或听众原话<textarea required rows="2" maxlength="160" name="note"></textarea></label>
   <details><summary>揭示改动与版本</summary><p>A = V${order[0]+1}　B = V${order[1]+1}<br>${h(t.edit.problem)} · 只改${names[t.edit.change]}<br>保留：${h(t.edit.preserve)}${t.full?'<br>其余段落采样一致':''}</p>${(t.votes||[]).map(v=>`<p>${h(v.who)} · ${v.choice==null?'无偏好':'V'+(v.choice+1)} · ${h(v.note)}</p>`).join('')}</details>`, '保留所选版本',async v=>{
    if(heard.size<2)throw Error('请先试听 A 和 B');
    await send(v.mode,s,{choice:v.pick==='tie'?null:order[+v.pick],note:v.note,who:v.who});
   });
  const heard=new Set(),players=[...f.querySelectorAll('audio')],buttons=f.querySelectorAll('.blindPlay');
  players.forEach((a,i)=>{
   const level=order[i]===s.current?old.rms:p.rms;
   a.volume=Math.min(old.rms,p.rms)/level;
   a.onplaying=()=>{heard.add(i);buttons[i].textContent='Ⅱ　'+'AB'[i]};
   a.onpause=()=>buttons[i].textContent='▶　'+'AB'[i];
   a.ontimeupdate=()=>{if(a.currentTime>=end)a.pause()};
   buttons[i].onclick=()=>{
    if(!a.paused)return a.pause();
    const other=players[1-i],offset=other.paused?begin:other.currentTime;other.pause();a.currentTime=offset;
    a.play().catch(()=>{$('musicError').textContent='播放失败，请检查样歌文件'});
   };
  });
  f.elements.mode.onchange=()=>{
   const vote=f.elements.mode.value==='vote';$('listener').hidden=!vote;f.elements.who.required=vote;
   f.elements.pick.options[3].disabled=!vote;f.elements.pick.value='';f.querySelector('.foot button').textContent=vote?'保存反馈，继续对照':'保留所选版本';
  };
 }
 function action(op,id,i){
  if(op==='compose')return begin(id);
  if(op==='reuse')return begin(null,id);
  const s=lookup(id);
  if(op==='study')return open(s);
  if(op==='restore')return send('restore',s,{index:+i});
  if(op==='change')return change(s,$('labelPanel').dataset.part);
 }
 return {inbox,action,assets,begin};
}
