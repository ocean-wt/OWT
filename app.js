'use strict';
const $=id=>document.getElementById(id),h=x=>String(x??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]));
const stages=['线索','已访谈','已取样','已报价','已交付','已关闭'],pages=['经营总览','业务方向','客户与试单','收支与工时','跟进日程','数据与设置','市场调研','招标商机','竞品跟踪','每日简报','获客助手','机会与项目','工作台','数字唱片'];
const colors=['#3566ec','#159876','#7954da','#d48424','#d15a87','#178fa9','#607492','#5c66d6','#b07241'];
const paths=[
'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 4a4 4 0 0 1 0 7M18 14q4 1 4 6',
'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h16V8M21 12h-6v4h6',
'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 15l3 3 5-5',
'M3 6h5m4 0h9M3 17h10m4 0h4M8 4h4v4H8zM13 15h4v4h-4z',
'M12 5v14M5 12h14','M5 12h14m-6-6 6 6-6 6','M3 18l6-7 5 4 7-10m-6 0h6v6',
'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2','M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
'M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5M4 14a8 8 0 0 0 14 4l3-3m0 5v-5h-5','M6 6l12 12M6 18 18 6',
'M4 19V9m6 10V4m6 15v-7m5 7H2','M6 9l6 6 6-6','M9 6l6 6-6 6'];
const icon=(i,n=18)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
const btn=(a,label,cls='')=>`<button type="button" class="${cls}" data-act="${h(a)}" ${a==='close'?'aria-label="关闭"':''}>${label}</button>`;
const fmt=x=>x.toLocaleString('zh-CN',{maximumFractionDigits:2}),money=x=>(x<0?'−':'')+'¥'+fmt(Math.abs(x)),round=x=>Math.round(x*100)/100;
function day(n=0){return new Date(Date.now()+8*36e5+n*864e5).toISOString().slice(0,10)}
const md=d=>d.slice(5).replace('-','/'),days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const opts=(arr,v)=>arr.map((x,i)=>`<option value="${i}" ${i===v?'selected':''}>${h(x)}</option>`).join('');
let page=0,period=30,filter=-1,stage=-1,query='',demo=false,db,linked=[],invalid=[],ready=false,pending=false,serial=0,sort='net',toastTimer;
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3400)}
function sample(){
 const names=['青屿售电','远岭工业园','云川节能','星岸数科','明远电力','晨熙咨询','启风装备','嘉禾园区','格物科技','知行传媒','森泉能源','观澜数据','南山制造','禾木电气','新桥科技','山海咨询'];
 return [ [28,1,2980,180,9],[26,0,5800,640,17],[23,2,2600,220,8],[20,7,1680,120,5],[18,1,2980,230,11],[16,5,0,60,2],[15,3,3600,480,13],[12,1,3980,500,12],[10,0,6800,780,22],[8,8,1800,280,6],[6,2,3200,240,8],[4,1,2980,180,12],[3,6,0,0,3],[2,3,0,50,2],[1,4,0,0,1],[0,0,0,0,1] ].map(([ago,dir,cash,cost,hours],i)=>({id:'ex'+i,name:names[i],dir,cash,cost,hours,day:day(-ago),quote:cash||(i===12?9000:i===13?3200:0),refund:0,stage:cash?4:[3,3,2,1][i-12]??1,again:i===0||i===4?1200:0,follow:i>=11?day(i-12):'',next:['确认月度复核安排','跟进私有化部署报价','约定客服试用时间','核对首批样稿','收集流程样表'][i-11]||'',channel:['老客户推荐','行业社群','公众号'][i%3],note:'虚构记录，仅供体验。'}))
}
const real=()=>[...db.records,...linked],all=()=>demo?sample():real(),rate=()=>demo?150:db.rate;
function range(){const start=period===0?day().slice(0,7)+'-01':period===-1?all().reduce((m,r)=>r.day<m?r.day:m,day()):day(1-period);return [start,day()]}
function within(){const [a,b]=range();return all().filter(r=>r.day>=a&&r.day<=b)}
const due=()=>all().filter(r=>r.stage!==5&&r.follow).sort((a,b)=>a.follow.localeCompare(b.follow));
const paid=r=>r.cash+r.again-r.refund>0;
function stats(rows){
 const sum=k=>round(rows.reduce((s,r)=>s+r[k],0)),clients=new Set(rows.map(r=>r.name)),payers=new Set(),repeat=new Set();
 for(const r of rows.filter(paid)){if(payers.has(r.name)||r.again>0&&r.cash>0)repeat.add(r.name);payers.add(r.name)}
 const income=round(sum('cash')+sum('again')-sum('refund')),cost=sum('cost'),hours=sum('hours'),labor=round(hours*rate()),net=round(income-cost-labor);
 return {income,cost,net,hours,labor,customers:clients.size,payers:payers.size,repeat:repeat.size,quote:sum('quote'),refund:sum('refund'),hourly:hours?round((income-cost)/hours):null}
}
const dot=i=>`<i class="dot" style="background:${colors[i]}"></i>`;
const empty=msg=>`<div class="empty">${icon(13,28)}<p>${msg}</p>${btn('new','新增记录','link')}</div>`;
const title=(s,right='')=>`<div class="ct"><h2>${s}</h2>${right}</div>`;
const more=i=>`<button type="button" class="square" title="${pages[i]}" aria-label="查看${pages[i]}" data-act="page${i}">${icon(15,18)}</button>`;
function summary(rows){
 const s=stats(rows);
 return `<div class="kpis">${[
 ['实际收款',money(s.income),'扣除退款 '+money(s.refund),3,3],
 ['预估收益',money(s.net),'已扣支出和工时',8,3],
 ['付费客户',s.payers+' 家','复购 '+s.repeat+' 家 · 共 '+s.customers+' 家',2,2],
 ['投入工时',fmt(s.hours)+' h','时间成本 '+money(s.labor),9,3]
 ].map(([a,b,c,i,p],j)=>`<button class="card k" data-act="page${p}"><span><em class="ic c${j}">${icon(i,17)}</em>${a}</span><strong>${b}</strong><small>${c}</small></button>`).join('')}</div>`
}
function trend(rows){
 const [a,b]=range(),n=days(a,b)+1,step=Math.max(1,Math.ceil(n/45)),pts=[];
 for(let i=0;i<n;i+=step){const end=day(Math.min(i+step,n)-n),s=stats(rows.filter(r=>r.day<=end));pts.push({end,...s})}
 const max=Math.max(100,...pts.map(s=>s.income)),min=Math.min(0,...pts.map(s=>s.net)),unit=10**Math.floor(Math.log10((max-min)/4)),tick=Math.ceil((max-min)/4/unit)*unit,low=Math.floor(min/tick)*tick,hi=Math.ceil(max/tick)*tick;
 const X=i=>52+529*i/Math.max(1,pts.length-1),Y=v=>16+184*(hi-v)/(hi-low);
 let grid='';for(let v=low;v<=hi;v+=tick)grid+=`<path d="M52 ${Y(v)}H581" stroke="#e3e9f2" stroke-dasharray="3 4"/><text x="43" y="${Y(v)+4}" text-anchor="end">${Math.abs(v)>=1000?fmt(v/1000)+'k':v}</text>`;
 const line=k=>pts.map((s,i)=>(i?'L':'M')+X(i)+' '+Y(s[k])).join(' ');
 const legend=`<div class="legend">${dot(0)}收款 ${dot(1)}收益</div>`;
 return `<section class="card chart">${title('累计收款与收益',legend)}${!rows.length?empty('暂无收款记录'):`
 <div class="plot"><svg viewBox="0 0 600 230" role="img" aria-label="累计收款与预估收益，单位元"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#497cf8" stop-opacity=".2"/><stop offset="1" stop-color="#497cf8" stop-opacity=".01"/></linearGradient></defs>${grid}
 <path d="${line('income')}L${X(pts.length-1)} ${Y(0)}L52 ${Y(0)}Z" fill="url(#fill)"/>
 ${['income','net'].map((k,j)=>`<path d="${line(k)}" stroke="${colors[j]}" fill="none" stroke-width="2.8" stroke-linejoin="round"/><circle cx="${X(pts.length-1)}" cy="${Y(pts.at(-1)[k])}" r="4.4" stroke="white" stroke-width="2" fill="${colors[j]}"/>`).join('')}
 ${pts.map((s,i)=>`<g class="hover"><path d="M${X(i)} 16V200" stroke="#aab9d2"/><rect x="${X(i)-265/Math.max(1,pts.length-1)}" y="8" width="${530/Math.max(1,pts.length-1)}" height="196" fill="transparent"><title>${s.end}　收款 ${money(s.income)}　收益 ${money(s.net)}</title></rect></g>`).join('')}
 ${[...new Set(Array.from({length:6},(_,i)=>Math.round(i*(pts.length-1)/5)))].map(i=>`<text x="${X(i)}" y="224" text-anchor="middle">${md(pts[i].end)}</text>`).join('')}</svg></div>`}</section>`;
}
function ranking(rows){
 const data=group(rows).filter(r=>r.income>0).sort((a,b)=>b.income-a.income),top=data.slice(0,5),total=stats(rows).income;
 let ring='',start=0;for(const r of data){const end=start+r.income/total*100;ring+=`${colors[r.i]} ${start}% ${end}%,`;start=end}
 return `<section class="card share">${title('业务收款构成',more(1))}${!total?empty('暂无收款'):`<div class="mix"><div class="ring" style="background:conic-gradient(${ring.slice(0,-1)})"><div><strong>${data.length}</strong><small>有收入的方向</small></div></div><div class="pieces">${top.map(r=>btn('dir'+r.i,`${dot(r.i)}<span>${dirs[r.i]}</span><b>${fmt(round(r.income/total*100))}%</b>`,'piece')).join('')}${data.length>5?btn('page1',`其他 ${data.length-5} 个方向 ${icon(15,13)}`,'link'):''}</div></div>`}</section>`
}
function group(rows){return dirs.map((d,i)=>({i,...stats(rows.filter(r=>r.dir===i))})).sort((a,b)=>(b[sort]??-Infinity)-(a[sort]??-Infinity))}
function table(head,body){return `<div class="scroll"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`}
function compare(rows,mini=false){
 const list=group(rows),m=Math.max(...list.map(r=>r.income),1);
 return `<section class="card">${title(mini?'业务方向表现':'方向对比',mini?more(1):`<select id="sort" aria-label="排序指标">${[['net','预估收益'],['income','实际收款'],['hourly','每小时回报'],['payers','付费客户']].map(([k,t])=>`<option value="${k}" ${sort===k?'selected':''}>按${t}排序</option>`).join('')}</select>`)}
 ${table(mini?['业务方向','付费客户','实际收款','预估收益']:['业务方向','客户','付费','复购','收款','支出','工时','每小时回报','预估收益'],list.slice(0,mini?5:9).map(r=>`<tr><td>${btn('dir'+r.i,dot(r.i)+dirs[r.i],'plain')}</td>${mini?`<td>${r.payers} 家</td><td>${money(r.income)}<div class="bar"><i style="width:${r.income/m*100}%"></i></div></td>`:`<td>${r.customers}</td><td>${r.payers}</td><td>${r.repeat}</td><td>${money(r.income)}</td><td>${money(r.cost)}</td><td>${fmt(r.hours)}</td><td>${r.hourly===null?'—':money(r.hourly)}</td>`}<td class="${r.net<0?'red':r.net>0?'green':''}">${money(r.net)}</td></tr>`).join(''))}</section>`
}
function schedule(mini=false){
 const list=due(),n=list.filter(r=>r.follow<=day()).length;
 return `<section class="card schedule">${title('待跟进事项 <sup>'+n+'</sup>',mini?more(4):btn('new',icon(6)+'新增记录','primary'))}
 ${!list.length?empty('暂无待办'):list.slice(0,mini?4:undefined).map(r=>`<button data-act="edit${r.id}" class="task"><span class="avatar" style="--accent:${colors[r.dir]}">${h(r.name.slice(0,1))}</span><span><b>${h(r.name)}</b><small>${h(r.next||dirs[r.dir])}</small></span><em class="${r.follow<day()?'late':r.follow===day()?'now':''}">${r.follow<day()?'逾期 '+days(r.follow,day())+' 天':r.follow===day()?'今天':md(r.follow)}</em></button>`).join('')}</section>`
}
function subset(){return within().filter(r=>(filter<0||r.dir===filter)&&(stage<0||r.stage===stage)&&[r.name,r.channel,r.next,r.note].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>b.day.localeCompare(a.day))}
function listTable(rows,finance){
 if(!rows.length)return empty('当前条件下没有记录');
 return table(['业务日期','客户 / 渠道','方向',...(finance?['收款','直接支出','工时','时间成本','预估收益']:['进度','报价','收款','下次跟进']),''],rows.map(r=>{const s=stats([r]);return `<tr><td>${r.day}</td><td><b>${h(r.name)}</b><small>${h(r.channel||'')}</small></td><td>${dot(r.dir)+dirs[r.dir]}</td>${finance?`<td>${money(s.income)}</td><td>${money(s.cost)}</td><td>${fmt(r.hours)}</td><td>${money(s.labor)}</td><td class="${s.net<0?'red':'green'}">${money(s.net)}</td>`:`<td><em class="tag ${paid(r)?'ok':''}">${stages[r.stage]}${paid(r)?' · 已收款':''}</em></td><td>${money(r.quote)}</td><td>${money(s.income)}</td><td>${r.stage===5?'—':r.follow||'—'}</td>`}<td>${btn('edit'+r.id,r.id.startsWith('csv')?'原表详情':demo?'查看':'编辑','link')}</td></tr>`}).join(''))
}
function ledger(finance){
 const rows=subset(),s=stats(rows);
 return `<section class="card"><div class="filters"><input id="q" placeholder="搜索客户、渠道或备注" value="${h(query)}"><select aria-label="筛选方向" id="filter"><option value="-1">全部方向</option>${opts(dirs,filter)}</select><select aria-label="筛选阶段" id="stage"><option value="-1">全部进度</option>${opts(stages,stage)}</select>${btn('export',icon(10)+'导出 CSV')}</div><div id="list"></div></section>`
}
function refreshList(){const rows=subset(),s=stats(rows);$('list').innerHTML=`<p class="info">${rows.length} 条记录　·　${page===3?`净收款 ${money(s.income)} − 直接支出 ${money(s.cost)} − 工时成本 ${money(s.labor)} = 预估收益 ${money(s.net)}`:`客户 ${s.customers} 家　·　已收款 ${s.payers} 家　·　复购 ${s.repeat} 家　·　付费转化 ${s.customers?fmt(round(s.payers/s.customers*100))+'%':'—'}`}</p>`+listTable(rows,page===3)}
function hydrate(data){
 db=data;try{linked=csvRows(db.csv,invalid)}catch(e){linked=[];invalid=[e.message]}
 if(!ready){demo=localStorage.getItem('opc-view')==='demo';ready=true}
 if(demo&&real().length&&localStorage.getItem('opc-view')!=='demo')demo=false;
 render()
}
async function sync(manual=false){
 if(pending||$('dialog').open)return;let turn=++serial;
 try{let res=await fetch('/api/ledger',{headers:{'X-Version':db?.version||''}});if(turn!==serial||$('dialog').open)return;if(!res.ok)throw Error();if(res.status!==204){const x=await res.json();if(turn===serial&&!$('dialog').open)hydrate(x)}else if(ready)renderSync();if(manual)toast('已重新读取本地账本和跟踪表')}
 catch{$('sync').textContent='连接中断 · 正在重试';if(!ready)$('main').innerHTML='<p>无法读取本地账本，请检查服务。正在重试…</p>'}
}
async function save(type,value){
 if(pending)return;pending=true;serial++;
 try{const res=await fetch('/api/ledger',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev:db.rev,type,value})});const x=await res.json();if(!res.ok)throw Error(x.error||'保存失败');$('dialog').close();demo=false;localStorage.setItem('opc-view','real');hydrate(x);void workLoad();toast(type==='delete'?'记录已删除':'已保存到我的账本')}
 catch(e){$('formError').textContent=e.message}finally{pending=false}
}
function goals(rows){
 const count=fn=>new Set(rows.filter(fn).map(r=>r.name)).size,s=stats(rows);
 return `<section class="card goals">${title('首单验证进度','<small>近 30 天 · 按客户去重</small>')}<div>${[['接触客户',s.customers,10],['完成访谈',count(r=>r.stage>0),5],['取得样本',count(r=>r.sample||r.stage===2),2],['付费试单',s.payers,1],['复购客户',s.repeat,1]].map(([k,n,t])=>`<div><span>${k}<b>${n} / ${t}</b></span><div class="bar"><i style="width:${Math.min(100,n/t*100)}%"></i></div></div>`).join('')}</div></section>`
}
function settings(){
 return `<div class="settings"><section class="card">${title('真实数据源',btn('sync',icon(11)+'立即同步'))}<p>账本 <b>${db.records.length}</b>　跟踪表 <b>${linked.length}</b>${invalid.length?'　跳过 '+invalid.length+' 条':''}</p><details><summary>CSV 跟踪表 · 只读</summary><p>每 15 秒同步。请在原表修改，勿在账本重复录入。</p><code>F:\\workspace\\OPC\\2026-12-18_能源服务首单验证\\03_客户访谈与试单跟踪.csv</code><p>可选列：业务方向、退款元。日期格式：年-月-日。未填方向时默认归入数据治理与知识库。</p><div class="chips">${dirs.map((d,i)=>`<span>${dot(i)}${d}</span>`).join('')}</div></details>${invalid.map(x=>`<p class="red">${h(x)}</p>`).join('')}</section>
 <section class="card">${title('核算设置')}<div class="ct"><span>时间成本　<b>${money(db.rate)} / 小时</b></span>${btn('rate','修改')}</div><details><summary>统计口径</summary><p>时间成本调整影响所有期间。演示账本固定为 150 元 / 小时。</p>
 <p>每笔试单或订单保留一条记录，分期到账时更新同一条的累计实收。按业务日期归属全部收支和工时，原表使用访谈日期。复购跨月时请单独新增一笔。</p>
 <p>实际收款为两次收款合计扣除退款。预估收益再扣直接支出与时间成本，未扣税费及固定开支。每小时回报为扣直接支出后的收款除以工时。</p>
 <p>客户按代号去重，期间内实收净额为正的两笔订单或同一行填写两次正收款计复购。访谈按超过线索阶段统计，含关闭项。原表按授权范围是否有内容判断取样。</p><p>总览和列表按所选期间统计，跟进日程覆盖所有未关闭记录。首单目标使用固定近 30 天。网站未连接银行或支付平台。</p></details></section></div>`
}
function renderSync(){
 const error=db.warning?'跟踪表读取失败':invalid.length?'有异常行待处理':'';
 $('sync').innerHTML=error?'<span class="error">'+error+'</span>':'<i></i>本地已连接';
}
function render(){
 const rows=within(),n=due().filter(r=>r.follow<=day()).length;
 renderRail(n);
 $('mode').innerHTML=page===5?'':(demo?'<span class="badge demo">演示数据</span>':'')+btn('switch',demo?'我的账本 '+icon(7,15):'查看演示','link');
 renderSync();document.title=pages[page]+' · OWT';
 if(page===7||page===10)void workLoad();
 if(page===10){acquisition.open();return}
 if(page===11){workRender();return}
 if(page===12){factoryRender();return}
 if(page===13){labelDesk.open();return}
 if(page>=6){marketPage();return}
 const periodButton=`<select id="period" aria-label="统计周期">${[[7,'近 7 天'],[30,'近 30 天'],[0,'本月'],[90,'近 90 天'],[-1,'全部时间']].map(([k,t])=>`<option value="${k}" ${k===period?'selected':''}>${t}</option>`).join('')}</select>`;
 $('main').innerHTML=`<div class="top"><div><h1>${pages[page]}</h1>${page<4?`<small>${range().join(' — ')}</small>`:''}</div><div class="actions">${page<4?periodButton+btn('new',icon(6)+'新增记录','primary'):''}</div></div>
 ${db.warning||invalid.length?`<p class="alert">${h(db.warning||`有 ${invalid.length} 行数据未计入统计`)} ${btn('page5','查看详情','link')}</p>`:''}
 ${page===0?summary(rows)+`<div class="grid">${trend(rows)+ranking(rows)+compare(rows,true)+schedule(true)}</div>`+goals(all().filter(r=>r.day>=day(-29)&&r.day<=day())):page===1?compare(rows)+goals(all().filter(r=>r.day>=day(-29)&&r.day<=day())):page<4?ledger(page===3):page===4?schedule():settings()}`;
 if(page===0){
  $('main').querySelector('.kpis').insertAdjacentHTML('beforebegin',`<div id="factorySummary">${factorySummary()}</div>`);
  void workLoad();
 }
 if(page===2||page===3)refreshList()
}
function modal(label,content,actions){
 $('dialog').innerHTML=`<form id="editForm">${title(label,btn('close',icon(12,20),'plain'))}${content}<div id="formError" role="alert" class="red"></div><div class="foot">${actions}</div></form>`;
 $('dialog').showModal()
}
function edit(id,prefill={}){
 const r=id?{...all().find(x=>x.id===id),...prefill}:{name:'',id:crypto.randomUUID(),dir:filter<0?1:filter,stage:0,day:day(),...prefill},locked=!!id&&(demo||id.startsWith('csv'));
 const projectRow=workData?.projects.find(p=>p.id===r.projectId);
 const field=(k,label,type='text',attrs='')=>`<label>${label}<input name="${k}" type="${type}" value="${h(r[k]??'')}" ${type==='number'?'min="0" max="1000000000" step=".01" placeholder="0"':'maxlength="2000"'} ${attrs}></label>`;
 modal(!id?'新增业务记录':locked?'记录详情':'编辑业务记录',`<p class="hint">${locked?(demo?'这是虚构的演示记录。':'该记录来自跟踪表，请在原 CSV 中修改。'):demo?'保存后将切换到你的真实账本。':'同一笔订单请更新累计金额，避免重复统计。'}</p><fieldset ${locked?'disabled':''}>
 ${field('name','客户名称或代号 *','text','required')}${field('day','业务日期 *','date','required max="'+day()+'"')}
 <label>业务方向<select name="dir" required>${r.dir===-1?'<option value="">选择业务方向</option>':''}${opts(dirs,r.dir)}</select></label><label>当前进度<select name="stage">${opts(stages,r.stage)}</select></label>
 ${r.projectId?`<small class="wide">项目 · ${h(projectRow?.name||r.projectId)}</small>`:''}${field('channel','客户渠道')}<label class="check"><input type="checkbox" name="sample" ${r.sample||r.stage===2?'checked':''}>已取得授权样本</label>
 ${field('quote','报价（元）','number')}${field('cash','本单累计实收（元）','number')}${r.projectId?field('receipt','流水 / 退款凭据位置'):field('again','额外复购实收（元）','number')}${field('refund','累计退款（元）','number')}${field('cost','直接支出（元）','number')}${field('hours','投入工时（小时）','number')}${field('follow','下次跟进日期','date')}${field('next','下一步行动')}
 <label class="wide">访谈与验收备注<textarea name="note" maxlength="2000" rows="2">${h(r.note)}</textarea></label></fieldset>`,locked?btn('close','关闭'):((id&&!r.projectId?btn('delete','删除','danger'):'')+btn('close','取消')+'<button class="primary">保存记录</button>'));
 const f=$('editForm');f.elements.name.maxLength=80;
 f.onsubmit=e=>{e.preventDefault();if(locked)return;const v=Object.fromEntries(new FormData(f));v.name=v.name.trim();v.id=r.id;for(const k of ['cash','again','refund','cost','hours','quote','dir','stage'])v[k]=Number(v[k]||0);if(r.projectId)v.projectId=r.projectId;v.sample=v.stage===2||!!v.sample;
 if(!v.name)return $('formError').textContent='请填写客户名称。';
 if(v.again&&!v.cash)return $('formError').textContent='填写额外复购前请先填写本单实收。';
 if(v.refund>v.cash+v.again)return $('formError').textContent='退款不能超过收款合计。';
 if(r.bidId)v.bidId=r.bidId;
 save('upsert',v)};
 f.dataset.id=r.id
}
function download(){
 const safe=v=>'"'+String(typeof v==='string'&&/^\s*[=+\-@]/.test(v)?"'"+v:v).replaceAll('"','""')+'"';
 const rows=subset();const lines=[['业务日期','客户代号','业务方向','渠道','进度','已取样','报价元','实收元','第二次实收元','退款元','直接支出元','本人总工时','预估收益元','下次跟进日期','下一步','备注','项目ID','流水定位','来源'],...rows.map(r=>[r.day,r.name,dirs[r.dir],r.channel,stages[r.stage],r.sample||r.stage===2?'是':'否',r.quote,r.cash,r.again,r.refund,r.cost,r.hours,stats([r]).net,r.follow,r.next,r.note,r.projectId||'',r.receipt||'',demo?'虚构演示':r.id.startsWith('csv')?'跟踪表':'网站'])];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=(demo?'演示_':'')+'经营明细_'+day()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-act]')?.dataset.act;if(!a||pending)return;
 if(a.startsWith('page')||a.startsWith('dir')){page=a.startsWith('dir')?2:+a.slice(4);filter=a.startsWith('dir')?+a.slice(3):-1;stage=-1;query='';const hash='#'+routes[page];if(location.hash!==hash)history.pushState(null,'',hash);closeRail();render();window.scrollTo(0,0)}
 if(a==='new')edit();
 if(a.startsWith('edit'))edit(a.slice(4));
 if(a==='close')$('dialog').close();
 if(a==='delete'&&confirm('确定删除此业务记录？统计也会随之更新。'))save('delete',$('editForm').dataset.id);
 if(a==='export')download();
 if(a==='sync')sync(true);
 if(a==='switch'){demo=!demo;localStorage.setItem('opc-view',demo?'demo':'real');filter=stage=-1;query='';render()}
 if(a==='rate'){modal('修改时间成本（全部期间）',`<label>每小时成本（元）<input name="rate" type="number" min="0" max="1000000" step=".01" value="${db.rate}" required></label>`,btn('close','取消')+'<button class="primary">保存设置</button>');$('editForm').onsubmit=e=>{e.preventDefault();save('rate',Number(e.target.elements.rate.value))}}
});
document.addEventListener('change',e=>{const v=e.target.value;switch(e.target.id){case'period':period=+v;render();break;case'sort':sort=v;render();break;case'filter':filter=+v;refreshList();break;case'stage':stage=+v;refreshList()}});
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;refreshList()}});
if(['5276','5277'].includes(location.port)&&typeof acquisition==='undefined'){
 location.replace('http://127.0.0.1:5278/'+location.hash);
}else{
 page=marketRoute();
 window.addEventListener('hashchange',()=>{page=marketRoute();closeRail();if(ready)render()});
 sync();setInterval(()=>sync(),15000)
}
