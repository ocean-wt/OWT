const acquisition=(()=>{
 const catalog=[
  [1,'历史月电量核对','电量核对 电费核对 电量结算 月末对账 台账 偏差 售电 结算单 电表 差异','总量相同也可能掩盖计量点差异，返工或许发生在版本、倍率和单位换算。','上月最后一次返工查了哪两份表？能按计量点对到原始行吗？','一个主体、一个历史月、一个电量口径，两份固定格式表，每份最多 5,000 行。交付字段对照表、逐行核对表、待复核清单和复盘，含一次修订。','用留出的已知错例核查缺行、重复、换算和正负抵消，抽查行号并记录误报与漏报。','电费复算、正式异议提交、系统接入及驻场',2980,12,180,3],
  [7,'楼宇分项计量复核','楼宇 能耗监测 能源管理 能耗月报 分项计量 能源计量 园区能源 总分表 抄表 数据上传 数据检查 电力监控 校园节能','不同抄表周期或点位归属可能让总分表差额难解释，需区分漏传和真实变化。','上个月哪些点位需要补查？总表、分表和平台导出的时间能对齐吗？','选一栋楼、一个历史月和一类能源，最多 30 个计量点。交付点位映射、漏传时段清单和可追溯月报。','抽查三个点位回到原始记录。把已解释与待核差额分列，核对周期、倍率和计量边界。','设备安装、故障维修、值守及生产平台接入',3600,15,200,4],
  [1,'数据质量体检','数据治理 数据质量 标准化 数据底座 数据清洗 数据运维 主数据 口径 字段 数据标准 数据采集','同名字段可能存在口径差异，跨表汇总后很难回溯异常。','最近退回的一张表，究竟是缺行、重复，还是两边口径不同？','两张脱敏样表，最多 20 个字段。交付字段字典、五条校验规则与异常明细。','留出十行样本逐项核对，异常能定位到源表和规则版本。','全库迁移、生产库写入及平台建设',3200,13,120,3],
  [1,'可追溯知识库样板','知识库 政策检索 智能问答 文档解析 检索 文档问答 引用','多个版本共存时，答复可能引用作废条款。','最近哪条答复需要翻多版文件才能确认？','十份可授权文档、二十个常见问题。交付检索样板和出处清单。','逐题核对页码、版本和缺依据时的处理方式。','全量入库、生产系统集成与持续运维',3980,16,220,5],
  [0,'单流程 Agent 试点','智能体 智能问数 智能应用 业务流程 自动化 大模型应用 工作流 Agent','多次转录和人工复核可能拖慢一条明确的业务流程。','哪一步需要反复复制数据？如果出错，现在由谁发现？','选一条流程，十个脱敏案例，交付可回放的演示和人工确认节点清单。','同一批案例对比总耗时、漏项和返工，保留失败记录。','无人审批、生产写入及多系统集成',4800,20,280,5],
  [2,'AI 答复验收','大模型评测 AI评估 模型评测 工具集 评测 合规 测评 错例 幻觉','只看演示可能遗漏无依据回答或版本回退。','最近一次升级后，哪些问题最让业务同事不放心？','一个场景、30 道授权业务题，交付答案依据、错例分类和一次复测。','留出题与调试题分离，逐题核对原文和错误原因。','合规认证与正式审计',3500,14,180,4],
  [3,'客服工单分流样板','智能客服 坐席 工单 客服自动化 智能营销 智能外呼 客服','复杂问题反复转接，交接时可能遗漏关键信息。','哪类工单最容易被打回？转人工时最缺什么？','30 条脱敏历史工单，三类意图，交付分流表与回复草稿。','核对分类、误答和应转人工的漏转案例。','自动外呼和真实客户消息发送',2800,12,160,3],
  [4,'原创案例改写','内容策划 原创内容 原创稿件 同质化 内容创作 案例改写','内容可能缺少可验证的客户经历和业务细节。','上次客户是被哪段具体案例吸引来的？','一次访谈、一篇案例稿与两版开头，含一次修订。','事实逐条标来源，确认公开范围和改动清单。','代运营、投放和流量承诺',1680,7,60,2],
  [5,'AI 搜索引用检查','GEO优化 AI搜索优化 生成式搜索 搜索可见性 生成式引擎优化','潜在客户提问时，产品关键能力可能没被准确引用。','客户搜哪些问题时最容易误解你们的服务？','固定十个问题和两个约定入口，交付回答截图、引用记录和页面建议。','记录问题、日期和来源链接，确保能复查。','排名保证及长期站点维护',1980,8,120,3],
  [6,'本地部署可行性验证','服务器 硬件 私有化部署 算力 租赁 计算资源池 一体机 推理 部署','采购规格与真实并发、内存和响应需求可能存在偏差。','能提供一组实际输入和目标响应时间做对照吗？','基于一台已有设备和一个授权模型，交付十组样例运行记录和资源测算。','在同一环境复测延迟、内存和失败样例。','硬件供货、上架、保修及驻场',3800,16,300,4],
  [8,'短视频样片','多模态 视频制作 视频生成 宣传片 短视频 公益广告 数字人','脚本和素材反复修改可能占用制作周期。','上一次返工最多的是脚本、画面还是素材授权？','一个主题、一条 60 秒以内样片、字幕和分镜表，含一次修改。','逐镜确认脚本、画面、字幕和素材来源。','外景拍摄、素材采购与批量制作',2200,9,200,3]
 ].map(([dir,name,terms,pain,ask,scope,accept,exclude,price,hours,cost,period],key)=>({key,dir,name,terms,pain,ask,scope,accept,exclude,price,hours,cost,period}));

 const examples=()=>JSON.parse(localStorage.getItem('opc-examples')||'[]');
 const normalized=t=>t.toLowerCase().replace(/\s+/g,'').replaceAll('数字人社','人社业务');
 // Match service examples by cosine similarity on IDF-weighted character pairs.
 function rank(text,dir){
  const samples=[...catalog.map(p=>({key:p.key,text:p.terms})),...examples()];
  function vector(s){
   const v=new Set();
   for(const w of normalized(s).split(/[^\p{L}]+/u))for(let j=1;j<w.length;j++)v.add(w.slice(j-1,j+1));
   return v;
  }
  const df=new Map(),q=vector(text);
  for(const x of samples){x.v=vector(x.text);for(const w of x.v)df.set(w,(df.get(w)||0)+1)}
  const weight=w=>(1+Math.log((1+samples.length)/(1+(df.get(w)||0))))**2;
  const sum=v=>[...v].reduce((n,w)=>n+weight(w),0);
  const scores=catalog.map(p=>({p,score:p.dir===dir?.025:0,words:p.terms.split(' ').filter(k=>normalized(text).includes(k.toLowerCase()))}));
  for(const s of samples){
   const sim=sum([...s.v].filter(w=>q.has(w)))/Math.sqrt(sum(s.v)*sum(q)||1);
   const row=scores[s.key];
   if(row&&sim>row.score){row.score=sim;row.learned=!!s.id}
  }
  return scores.sort((a,b)=>b.score-a.score);
 }
 let selected='',draft,record,ranking,mode=0;
 const custom={id:'manual',title:'自行填写需求',buyer:'',tags:[]};
 const key=()=>`opc-prospect-${selected}`;
 function getText(){return [record.title,record.scope||'',draft.notes,draft.notes].join(' ')}
 function restricted(){return record.expired||record.noSub||record.reference||record.mark==='hide'||(record.time&&record.time<=new Date(Date.now()+28800000).toISOString().slice(0,16).replace('T',' '))}
 function persist(){
  try{localStorage.setItem(key(),JSON.stringify(draft));localStorage.setItem('opc-last-prospect',selected);$('as-state').textContent='草稿已保存'}
  catch{$('as-state').textContent='本地保存失败，请先下载草稿'}
 }
 function choose(id){
  record=intel.bids.find(r=>r.id===id)||custom;selected=record.id;
  draft=JSON.parse(localStorage.getItem(key())||'null')||{notes:'',buyer:record.buyer||'',plans:{}};
  ranking=rank(getText(),record.tags[0]?.i);
  if(draft.product===undefined)draft.product=record===custom?0:ranking[0].p.key;
  mode=0;paint();
 }
 function plan(){
  const p=catalog[draft.product];
  return draft.plans[p.key]??={price:p.price,hours:p.hours,cost:p.cost,period:p.period,scope:p.scope,accept:p.accept,exclude:p.exclude};
 }
 function recommend(){
  ranking=rank(getText(),record.tags[0]?.i);
  draft.product=ranking[0].score>0?ranking[0].p.key:0;
  mode=0;paint();persist();
 }
 async function open(){
  ++marketSerial;clearTimeout(poll);
  $('mode').innerHTML=btn('page7','招标商机 '+icon(7,15),'link');
  $('main').innerHTML='<p>正在准备商机分析…</p>';
  try{
   const res=await fetch('/api/intel');if(!res.ok)throw Error();
   const data=await res.json();if(page!==10)return;
   intel=data;
   choose(selected||localStorage.getItem('opc-last-prospect')||intel.bids.find(r=>activeBid(r)&&!r.noSub)?.id||'manual');
  }catch(e){console.error(e);$('main').innerHTML=btn('page10','加载失败，点击重试')}
 }
 const area=(k,label,value,lines=3)=>`<label>${label}<textarea id="as-${k}" data-field="${k}" rows="${lines}" maxlength="1600">${h(value)}</textarea></label>`;
 function paint(){
  const r=record,p=catalog[draft.product],v=plan(),found=ranking.find(x=>x.p.key===p.key);
  const manual=r===custom;
  const sourceInfo=manual?'':`<div class="as-source">${outside(r)}<small>${h(r.buyer||'采购人待核实')}　·　${r.published} 发布　·　${r.time?h(r.kind+' '+r.time):'截止待查'}</small></div>
   <details class="as-detail"><summary>采购需求摘录</summary><p>${h(r.scope||'暂无需求摘录，请核实原文及附件。')}</p></details>`;
  const flags=[r.noSub?'原文限制合同分包，仅研究同类需求。':'',r.noJoint?'不接受联合体投标。':'',r.expired?'已过公告时间。':'',r.reference?'购电项目，仅作市场参考。':'',r.mark==='hide'?'已忽略此公告。':'',/数字人社/.test(r.title)?'“数字人社”容易误匹配为数字人，请核对业务。':''].filter(Boolean);
  const reason=found.learned?'相似案例来自你确认过的选择':found.words.length?'匹配词　'+found.words.slice(0,4).join('、'):'信息较少，请先确认服务方向';
  const list=intel.bids.filter(x=>x.id===selected||x.score&&x.mark!=='hide');
  $('main').innerHTML=`<div class="top"><div><h1>获客助手</h1><small id="as-state">${localStorage.getItem(key())?'已恢复草稿':''}</small></div><div class="actions">${btn('as-manual',icon(6,16)+'自填需求')}${btn('as-doc',icon(10,16)+'下载报价单','primary')}</div></div>
  <div id="as-box"><section class="card as-pick"><label>选择商机<select id="as-record"><option value="manual">自行填写需求</option>${list.map(x=>`<option value="${x.id}" ${selected===x.id?'selected':''}>${h((x.noSub?'[仅研究] ':'')+x.title)}</option>`).join('')}</select></label>
  ${sourceInfo}${flags.length?`<p class="as-warning">${h(flags.join(' '))}</p>`:''}
  <div class="as-fields"><label>客户或代号<input data-field="buyer" maxlength="80" value="${h(draft.buyer)}"></label><label>补充访谈信息<input data-field="notes" maxlength="1200" value="${h(draft.notes)}"></label>${btn('as-rank','重新分析')}</div></section>
  <div class="as-columns"><div class="as-stack"><section class="card">${title('推荐服务',`<em class="tag ok">${dirs[p.dir]}</em>`)}
   <select aria-label="试点服务" id="as-product">${opts(catalog.map(x=>x.name),p.key)}</select>
   <small class="as-note">${h(reason)}　·　${btn('as-learn','记住选择','link')}</small>
   <div class="idea"><small>待验证的痛点</small>${h(p.pain)}</div>
   <p><b>先问一句</b>　${h(p.ask)}</p>
   <details class="as-detail"><summary>其他服务</summary>${ranking.filter(x=>x.p!==p).slice(0,2).map(x=>btn('as-choice'+x.p.key,x.p.name,'link')).join('')}<small>基于本地样例匹配。</small>${btn('as-clear','清除已学样例（'+examples().length+'）','link')}</details></section>
   <section class="card">${title('沟通草稿',btn('as-copy','复制话术','link'))}
    <div class="as-tabs">${['初次联系','电话访谈','跟进'].map((s,i)=>btn('as-mode'+i,s,mode===i?'selected':'')).join('')}</div>
    ${area('script'+mode,'',v['script'+mode]??script(mode),6)}
    ${restricted()?'':`<div class="as-footer">${btn('as-ai',icon(16,15)+'本机 AI 改写','link')}</div><small id="as-ai-status" role="status"></small>`}
    <small>${restricted()?'供同类独立试点参考，勿用于本公告。':''}</small></section></div>
  <section class="card as-quote">${title('试点报价测算')}
  <div class="as-numbers">${[['price','试报价（元）'],['period','交付工作日'],['hours','预计工时'],['cost','直接支出（元）']].map(([k,label])=>`<label>${label}<input type="number" min="${['period','price'].includes(k)?1:0}" max="10000000" step="${k==='period'?1:0.01}" data-field="${k}" value="${h(v[k])}"></label>`).join('')}</div>
   <div id="as-profit"></div>
   ${area('scope','试点范围与交付物',v.scope)}${area('accept','如何验收',v.accept,2)}${area('exclude','不含项目',v.exclude,2)}
   <small>导出不含成本、利润和访谈备注。</small>
   <div class="as-footer">${btn('as-preview','预览报价')}${restricted()?'<span class="tag">仅作需求研究</span>':converted(r)?'<span class="tag ok">已转线索</span>':btn('as-lead','转为真实线索','primary')}</div></section></div></div>`;
  calculate();
 }
 function script(i){
  const p=catalog[draft.product];
  return [`您好，我最近在做${p.name}。想请教一下，${p.ask} 如果方便，能约 15 分钟聊聊吗？先看空模板就行。`,
  `我想先了解一下实际流程。${p.ask}\n上次处理花了多久，哪一步最费时间？\n如果用一份脱敏样本试跑，谁来确认结果，做到哪一步算有用？`,
  `您好，关于${p.name}，我整理了一版小范围试点。${plan().scope} 您看这个范围合适吗？如果可以，我们先对一下验收口径，再定时间。`][i];
 }
 function calculate(){
  const v=plan(),expense=round(+v.cost+v.hours*db.rate),net=round(v.price-expense);
  const bad=[...$('as-box').querySelectorAll('input[type=number]')].some(el=>el.value===''||!el.validity.valid);
  $('as-profit').innerHTML=bad?'<span class="red">请补全有效数字</span>':`<div><small>预计结余</small><strong class="${net<0?'red':'green'}">${money(net)}</strong></div><div><small>保本价 ${money(expense)}</small><small>按 ${money(db.rate)} / 小时，未计税费</small>${net<0?'<small class="red">预计亏损，请调整范围或价格</small>':''}</div>`;
  return !bad;
 }
 function quote(){
  const v=plan(),p=catalog[draft.product];
  if(!calculate()||![v.scope,v.accept,v.exclude].every(s=>s.trim())){toast('请补齐价格、交付范围和验收信息');return}
  const content=`<article class="quote-doc"><small>试点服务方案　/　${day()}</small><h2>${p.name}</h2><p>${restricted()?'同类需求研究样稿':h(draft.buyer||'意向客户')}</p><h3>服务报价　${money(+v.price)}</h3><p>样本和口径确认后 ${+v.period} 个工作日内交付初稿。</p>
  <h3>试点范围与交付物</h3><p>${h(v.scope)}</p><h3>验收方式</h3><p>${h(v.accept)}</p><h3>不含项目</h3><p>${h(v.exclude)}</p><hr><small>本方案供独立试点沟通，实际范围及付款安排以双方确认为准。</small></article>`;
  return content;
 }
 function downloadQuote(){
  const content=quote();if(!content)return;
  const doc=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>试点报价单</title><style>body{margin:6% auto;max-width:700px;padding:24px;font:16px/1.8 'Microsoft YaHei',sans-serif;color:#193155;overflow-wrap:anywhere}article{border-top:5px solid #315aea;padding-top:24px}h2{font-size:26px}h3{color:#274bb0;font-size:17px;margin:24px 0 4px}p{margin:0;white-space:pre-wrap}small{color:#536888}hr{margin-top:30px;border:0;border-bottom:1px solid #dde4ef}</style>${content}</html>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'}));a.download=catalog[draft.product].name+'-试点报价-'+day()+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 }
 document.addEventListener('input',e=>{
  const k=e.target.dataset.field;if(!k||page!==10)return;
  if(k==='notes'||k==='buyer')draft[k]=e.target.value;
  else plan()[k]=e.target.value;
  if(k==='scope'&&mode===2&&plan().script2===undefined)$('as-script2').value=script(2);
  calculate();persist();
 });
 document.addEventListener('change',e=>{
  if(e.target.id==='as-record')choose(e.target.value);
  if(e.target.id==='as-product'){draft.product=+e.target.value;mode=0;paint();persist()}
 });
 document.addEventListener('click',async e=>{
  const a=e.target.closest('[data-act]')?.dataset.act||'';
  if(a.startsWith('assist-')){selected=a.slice(7);document.querySelector('[data-act="page10"]').click();return}
  if(!a.startsWith('as-')||page!==10)return;
  if(a==='as-manual')return choose('manual');
  if(a==='as-rank')return recommend();
  if(a==='as-ai'&&!restricted()){
   const status=$('as-ai-status'),button=e.target.closest('button'),box=$('as-script'+mode);
   status.textContent='正在连接本机模型…';button.disabled=true;
   try{
    const resp=await fetch('/api/suggest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phase:['初次联系','电话访谈','跟进'][mode],context:getText().slice(0,2800),offer:catalog[draft.product].name})});
    const data=await resp.json();if(!status.isConnected)return;
    if(!resp.ok){status.textContent=data.error||'本机模型暂不可用';return}
    status.textContent='本机模型 · '+data.model;
    const preview=document.createElement('p'),use=document.createElement('button');
    preview.textContent=data.reply;use.textContent='采用这版话术';use.className='link';
    use.onclick=()=>{box.value=data.reply;box.dispatchEvent(new Event('input',{bubbles:true}));status.textContent='已采用本机模型草稿'};
    status.append(preview,use);
   }catch{status.textContent='本机模型暂不可用，已保留原稿。'}
   finally{button.disabled=false}
  }
  if(a.startsWith('as-choice')){draft.product=+a.slice(9);mode=0;paint();persist()}
  if(a.startsWith('as-mode')){mode=+a.at(-1);paint()}
  if(a==='as-learn'){
   if(record===custom&&!draft.notes.trim())return toast('请先填一条实际需求');
   const text=getText().slice(0,2000);
   localStorage.setItem('opc-examples',JSON.stringify([...examples().filter(x=>x.text!==text),{id:selected,text,key:draft.product}].slice(-60)));
   ranking=rank(getText(),record.tags[0]?.i);paint();persist();toast('已记住，可用于相似需求匹配');
  }
  if(a==='as-clear'&&confirm('清空本浏览器记住的匹配样例？')){localStorage.removeItem('opc-examples');ranking=rank(getText(),record.tags[0]?.i);paint()}
  if(a==='as-copy'){
   const box=$('as-script'+mode);
   try{await navigator.clipboard.writeText(box.value);toast('话术已复制')}catch{box.select();toast('文字已选中，请按 Ctrl+C 复制')}
  }
  if(a==='as-preview'){const content=quote();if(content)modal('对客报价预览',content,btn('close','关闭')+btn('as-doc','下载报价单','primary'))}
  if(a==='as-doc')downloadQuote();
  if(a==='as-lead'){
   if(restricted()||converted(record))return toast('请重新核对商机状态');
   const p=catalog[draft.product],manual=record===custom;
   edit(null,{...(manual?{}:{bidId:record.id}),name:draft.buyer.slice(0,80),dir:p.dir,channel:manual?'自主开发':'中国政府采购网',follow:day(),next:p.ask,note:[manual?'':record.title,record.url,draft.notes,'试点方向 · '+p.name,plan().scope].filter(Boolean).join('\n').slice(0,2000)});
   $('editForm').querySelector('.hint').textContent='确认保存后才新增真实线索。试报价和预计工时不计入账本。';
  }
 });
 return {open};
})();
