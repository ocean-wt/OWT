'use strict';
const studio=(()=>{
 const tools=['跟进清单','批量去重','报价计算'];
 const themes=['靛蓝','青绿','琥珀'];
 const split=text=>text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const short=(text,n=140)=>text.length>n?text.slice(0,n)+'…':text;
 function research(kind,detail){
  const rows=split(detail);
  if(!rows.length)return '请先补充客户原话、竞品变化或广告记录。';
  if(kind.startsWith('Ads')){
   const campaigns=rows.map(line=>line.split(/[,，\t]/).map(x=>x.trim())).filter(a=>a.length===5&&a[0]&&a.slice(1).every(v=>/^\d+(\.\d+)?$/.test(v)&&Number.isFinite(+v))&&+a[3]<=+a[2]&&+a[4]<=+a[3]);
   if(!campaigns.length)return '每行按“活动名,花费,曝光,点击,线索”填写，如：春季试用,200,1000,50,5。';
   const rate=(n,d,m=1)=>+d?(n*m/d).toFixed(2):'—';
   return campaigns.map(([name,cost,views,clicks,leads])=>`${name}：点击率 ${rate(clicks,views,100)}%，每条线索成本 ${rate(cost,leads)} 元，线索 ${leads} 条`).join('\n')+`\n跳过 ${rows.length-campaigns.length} 行无效记录。建议按相同周期和受众比较线索质量。`;
  }
  if(kind.startsWith('Competitors'))return `观察记录 · ${rows.length} 行\n${short(detail,800)}\n待核实：哪些新功能替代了客户正在付费的工作？\n下一步：对照相同输入复测操作时间和失败情况。`;
  const topics=[['操作效率',/慢|重复|费时|手动|繁琐|耗时/],['接入与导出',/导出|导入|对接|同步|接口/],['成本',/贵|价格|付费|预算|成本/],['服务响应',/客服|服务|回复|售后/],['质量',/错误|不准|失败|卡顿|崩溃/]];
  const hits=topics.map(([name,re])=>({name,rows:rows.filter(t=>re.test(t))})).filter(x=>x.rows.length).sort((a,b)=>b.rows.length-a.rows.length);
  const topic=hits[0]?.name||short(rows[0],32);
  return `样本 ${rows.length} 条 · 按关键词归类，可重复命中\n${hits.map(x=>`${x.name} ${x.rows.length} 条：「${short(x.rows[0],90)}」`).join('\n')||'未命中预设主题，需复核原话。'}\n${kind.startsWith('Market')?'市场空白假设':'待验证需求'}：现有方案可能无法满足「${topic}」。\n验证：请客户演示最近一次操作，记录替代方案、花费和愿意付费的最小改善。`;
 }
 function draft(x){
  const t=x.title,d=short(x.detail,480);
  if(x.factory==='data')return research(x.kind,x.detail);
  if(x.factory==='design')return `${t}\n${short(d,180)||'用一份真实样本体验这套方案。'}\n${x.kind==='品牌视觉'?'识别元素：首字标记、主色、留白与圆角按钮。':'选择一个最耗时的步骤，体验简化后的流程。'}\n预约体验`;
  if(x.factory==='software')return `构建「${t}」· ${x.tool}\n需求：${d}\n${({'跟进清单':'逐行添加事项，可勾选完成、查看进度，刷新后保留清单。','批量去重':'粘贴多行文本，去除首尾空格与空白行，按原顺序保留首次出现的值。','报价计算':'输入工时、时薪、直接成本与加价率，计算含加价的报价。'})[x.tool]}\n验收：检查空输入、重复操作及正常数据。`;
  const body=({'开发教程':`第一步，拆解需求：${d}\n第二步，用一条样本跑通核心操作。\n第三步，更换输入，对照验收条件检查输出。`,'案例研究':`背景与过程：${d}\n结果：[补充已核实的前后对比和授权范围]\n局限：[哪些情况还没验证]`,'研究洞察':`观察：${d}\n值得验证的是，用户现在如何解决它，愿意为哪一步付费？`,'多平台分发':`这次聚焦一个问题：${d}\n用实际操作展示解决办法，再收集试用意见。`})[x.kind];
  return `${t}\n${body}\n你在哪一步花的时间最多？欢迎留言交流。\n\n剪辑脚本\n00–05 秒：问题特写与标题\n05–25 秒：录屏展示「${short(t,44)}」的关键操作\n25–35 秒：展示真实结果，保留反馈入口`;
 }
 function download(name,text,type='text/plain'){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(text instanceof Blob?text:new Blob([text],{type:type+';charset=utf-8'}));
  a.download=name.replace(/[\\/:*?"<>|]/g,'-');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function run(root){
  const q=s=>root.querySelector(s),form=q('form'),out=q('output');
  if(!form)return;
  const key='owt-'+root.dataset.key;
  let tasks=[];
  function draw(){
   q('ul').replaceChildren();
   tasks.forEach(t=>{
    const li=document.createElement('li'),box=document.createElement('input');
    box.type='checkbox';box.checked=t.done;
    box.onchange=()=>{t.done=box.checked;draw()};
    li.append(box,document.createTextNode(' '+t.text));q('ul').append(li);
   });
   out.textContent=`完成 ${tasks.filter(t=>t.done).length} / ${tasks.length}`;
   try{localStorage.setItem(key,JSON.stringify(tasks))}catch{out.textContent+=' · 仅本次有效'}
  }
  if(q('ul')){
   try{tasks=JSON.parse(localStorage.getItem(key)||root.dataset.initial||'[]')}catch{}
   draw();
  }
  form.onsubmit=e=>{
   e.preventDefault();
   const values=Object.fromEntries(new FormData(form));
   if(q('ul')){
    values.lines.split('\n').map(v=>v.trim()).filter(Boolean).forEach(text=>tasks.push({text,done:false}));
    form.reset();draw();
   }else if(values.lines!==undefined){
    out.textContent=[...new Set(values.lines.split('\n').map(v=>v.trim()).filter(Boolean))].join('\n');
   }else if(values.hours!==undefined){
    out.textContent='建议报价 ¥'+((values.hours*values.rate+Number(values.cost))*(1+values.markup/100)).toFixed(2);
   }else out.textContent='已生成试用需求：'+values.need+'。请将这段文字交给服务方。';
  };
 }
 function build(x){
  const h=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const design=x.factory==='design',lines=split(x.output||draft(x));
  const color=['#3749b5','#087a68','#ab501c'][themes.indexOf(x.tool)]||'#3749b5';
  const form=design?`<input required name="need" placeholder="描述你最想解决的问题"><button>${h(lines[3]||'体验方案')}</button>`:x.tool==='报价计算'?
   [['hours','工时'],['rate','时薪'],['cost','直接成本'],['markup','加价率 %']].map(([key,label])=>`<label>${label}<input name="${key}" required type="number" min="0" step="any"></label>`).join('')+'<button>计算报价</button>':
   `<textarea required rows="4" name="lines" placeholder="每行一项"></textarea>${x.tool==='跟进清单'?'<button>添加事项</button><ul></ul>':'<button>开始去重</button>'}`;
  const body=`<article class="tryout" data-key="${h(x.id||x.title)}" data-initial="${h(JSON.stringify((x.steps||[]).map(text=>({text,done:false}))))}" style="--ink:${color}"><strong>${h(x.title.slice(0,1))}</strong><small>${h(design?x.kind:x.tool)}</small><h2>${h(design?lines[0]:x.title)}</h2><p>${h(design?lines.slice(1,3).join(' '):lines[0])}</p><form>${form}</form><output></output></article>`;
  const css='.tryout{max-width:650px;margin:20px auto;padding:32px;font:16px/1.7 system-ui;color:#1e2538;background:#f4f6fa;border-radius:18px;overflow-wrap:anywhere}.tryout strong,.tryout button{display:inline-block;padding:9px 16px;border:none;background:var(--ink);color:white;border-radius:10px}.tryout small{display:inline;margin-left:12px;color:var(--ink)}.tryout h2{font-size:28px;margin:15px 0}.tryout label,.tryout input:not([type=checkbox]),.tryout textarea,.tryout output{display:block;box-sizing:border-box;width:100%;padding:8px;margin:8px 0;border-radius:6px}.tryout output{white-space:pre-wrap;color:var(--ink)}.tryout ul{list-style:none;padding:0}';
  return {body,css,html:`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(x.title)}</title><style>${css}</style><body>${body}<script>(${run.toString()})(document.querySelector('.tryout'))</script></body></html>`};
 }
 return {draft,download,build,run,tools,themes};
})();

if(typeof module!=='undefined')module.exports=studio;
