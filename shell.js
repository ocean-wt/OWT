'use strict';
const glyphs={
 music:'M9 17V5l12-3v13M9 17a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M21 15a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M9 9l12-3',
 data:'M3 19V5M3 19h18M7 15V9m5 6V5m5 10v-4',
 design:'M3 3l13 4 4 8-5 5-8-4zM3 3l8 8m3 1a2 2 0 1 1-4 0 2 2 0 0 1 4 0M14 21l7-7',
 software:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
 content:'M3 9h5l12-5v16L8 15H3zM8 9v6m-3 0 2 6h4l-2-6',
 panel:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M9 4v16',
 sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 moon:'M20.5 14a9 9 0 1 1-10.6-10.6A8.5 8.5 0 0 0 20.5 14Z',
 write:'M12 4H6Q3 4 3 7v11q0 3 3 3h11q3 0 3-3v-6M10 11l9-9 3 3-9 9-4 1Z',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
 arrow:'M12 20V4m-7 7 7-7 7 7',out:'M5 19 19 5M6 5h13v13',
 spark:'m10 4 2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4L10 4ZM19 2v6m-3-3h6',
 file:'M14 2H5v20h14V7zM14 2v6h5M9 12h6m-6 4h4',
 folder:'M2 7V4h7l2 3h10v13H2zM2 10h19',
 signal:'M2 13h5l3-9 4 16 3-10 2 3h3',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l4 2',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 book:'M4 19V5q0-2 2-2h14v18H6a2 2 0 0 1 0-4h14M8 8h8M8 11h5',
 target:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12 22 2m-5 1v4h4',
 plus:'M5 12h14M12 5v14',down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19 19 5',
 columns:'M3 4h7v16H3zM14 4h7v9h-7z',bubble:'M20 12a8 8 0 0 1-11 7.4l-6 1.5 1.6-5.8A8.5 8.5 0 1 1 20 12ZM8 11h8m-8 3h5'
};
const svg=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`;
const mark=`<svg viewBox="0 0 42 36" width="36" height="32" fill="currentColor" aria-hidden="true"><path d="M0 18 9 3h9L4.5 25.5zM7 29 22 3h9L14 33H9zM18 33 35 3h2l4 7-13 23z"/></svg>`;
const narrow=matchMedia('(max-width: 900px)');
function closeRail(){
 const open=document.body.classList.contains('drawer');
 document.body.classList.remove('drawer');$('veil').hidden=true;
 document.querySelector('.shell').inert=false;$('rail').inert=narrow.matches;
 $('unfold').setAttribute('aria-expanded','false');
 if(open)$('unfold').focus();
}
function renderRail(n){
 const signs=[13,1,2,3,4,5,8,'target','signal','book','bubble','columns','grid','music'];
 $('nav').innerHTML=[12,13,11,10,0,1,2,3,4,6,7,8,9,5].map(i=>{
  const graphic=typeof signs[i]==='number'?icon(signs[i]):svg(signs[i]);
  return ([0,6,5].includes(i)?'<hr>':'')+`<button data-act="page${i}" ${page===i?'class="active" aria-current="page"':''}>${graphic}${pages[i]}${i===4&&n?`<sup>${n}</sup>`:''}</button>`;
 }).join('');
 document.body.dataset.view=routes[page];
}
function navigateTo(i){document.querySelector(`nav [data-act="page${i}"]`).click()}
function openFinder(){
 const el=$('finder');
 el.innerHTML=`<div class="findBar">${svg('search',21)}<input autofocus type="search" aria-label="搜索工作空间" placeholder="搜索工作空间"><button class="square" aria-label="关闭搜索">${svg('close')}</button></div><div id="matches"></div>`;
 el.showModal();
 const search=el.querySelector('input');el.querySelector('button').onclick=()=>el.close();
 function update(){
  const entries=pages.map((name,i)=>({name,type:'页面',run:()=>navigateTo(i)}));
  for(const t of outcomes())entries.push({name:t.title,type:t.origin||t.kind,run:()=>openOutcome(t)});
  for(const t of workData?.opportunities||[])entries.push({name:t.name,type:'商机',run:()=>workForm('opportunity',t)});
  for(const t of workData?.projects||[])entries.push({name:t.name,type:'项目',run:()=>workForm('project',t)});
  const rows=entries.filter(x=>(x.name+x.type).toLowerCase().includes(search.value.trim().toLowerCase())).slice(0,50);
  $('matches').innerHTML=rows.map(x=>`<button>${svg('out',15)}<span>${h(x.name)}</span><small>${x.type}</small></button>`).join('')||'<p class="info">未找到匹配项</p>';
  $('matches').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{el.close();rows[i].run()});
 }
 search.oninput=update;
 search.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();$('matches').querySelector('button')?.click()}};
 update();workLoad().then(()=>{if(el.open)update()});
}
document.addEventListener('DOMContentLoaded',()=>{
 $('wordmark').innerHTML=mark+'OWT';
 $('quick').innerHTML=`<button id="composeNew">${svg('write')}新建需求</button><button id="openFinder">${svg('search')}搜索<kbd>Ctrl K</kbd></button>`;
 $('fold').innerHTML=$('unfold').innerHTML=svg('panel',19);
 $('skip').onclick=()=>$('main').focus();
 $('openFinder').onclick=()=>{closeRail();openFinder()};
 $('composeNew').onclick=()=>{
  if(!ready)return;
  closeRail();focusId='';deskTab='pending';if(page!==12)navigateTo(12);else factoryRender();
  if($('goalBox')?.hidden)$('openGoal').click();
  if($('request')){$('request').focus();$('request').select();window.scrollTo(0,0)}
 };
 $('wordmark').onclick=closeRail;
 $('fold').onclick=()=>{
  if(narrow.matches)return closeRail();
  document.body.classList.add('folded');localStorage.setItem('owt-fold','1');$('unfold').focus();
 };
 $('unfold').onclick=()=>{
  if(!narrow.matches){document.body.classList.remove('folded');localStorage.removeItem('owt-fold');$('fold').focus();return}
  document.body.classList.add('drawer');$('rail').inert=false;$('veil').hidden=false;
  $('unfold').setAttribute('aria-expanded','true');document.querySelector('.shell').inert=true;$('fold').focus();
 };
 $('veil').onclick=closeRail;narrow.addEventListener('change',closeRail);closeRail();
 document.body.classList.toggle('folded',localStorage.getItem('owt-fold')==='1');
 function theme(){
  const dark=localStorage.getItem('owt-theme')!=='light';
  document.documentElement.classList.toggle('night',dark);$('theme').innerHTML=svg(dark?'sun':'moon',19);
  $('theme').title=dark?'切换浅色模式':'切换深色模式';$('theme').setAttribute('aria-label',$('theme').title);
 }
 theme();$('theme').onclick=()=>{localStorage.setItem('owt-theme',document.documentElement.classList.contains('night')?'light':'dark');theme()};
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&ready){e.preventDefault();closeRail();openFinder()}
  if(e.key==='Escape')closeRail();
 });
});
