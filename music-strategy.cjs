'use strict';
const {proposals}=require('./music-research.cjs');
const {market,current,active}=require('./music-charts.cjs');
const styles=[
 ['深夜华语','2000s Mandopop ballad, male vocal, breathy vocals, warm piano, soft strings, nostalgic'],
 ['松弛 Lo-fi','Lofi Hip Hop, chill, female humming, vinyl crackle, tape hiss, jazzy piano, demo quality'],
 ['国风古韵','Chinese Traditional pop, female vocal, guzheng, dizi, ethereal, cinematic strings'],
 ['城市夜色','City Pop, R&B, mid-range vocals, electric guitar, analog warmth, bittersweet'],
 ['木吉他民谣','Mandopop, Folk, acoustic guitar, raw vocals, intimate, live session']
];
// Typed vocabulary from the nine user-supplied reference cards, not a popularity ranking.
const library={
 '流派':['Mandopop','C-pop ballad','R&B','Hip Hop','Folk','City Pop','Rock','Pop Punk','Indie','Lofi Hip Hop','EDM','Synthpop','Future Bass','Deep House','Jazz','Bossa Nova','Reggae','Funk','Chinese Traditional','Cinematic','Ambient'],
 '人声':['male vocal','female vocal','duet','choir','falsetto','whisper','rap','humming','spoken word','vibrato','layered vocals','husky voice','sweet voice','powerful belting','no autotune','breathy vocals','raw vocals','mid-range vocals','emotional crack'],
 '质感':['Lo-fi','tape hiss','vinyl crackle','demo quality','unpolished','bedroom pop','analog warmth','tape saturation','acoustic demo','live session'],
 '乐器':['piano','acoustic guitar','electric guitar','strings','cello','saxophone','synth','808 bass','drum machine','guzheng','erhu','dizi','pipa','suona','ukulele','music box','harp','bagpipes'],
 '情绪':['nostalgic','melancholic','dreamy','uplifting','romantic','lonely','cozy','epic','chill','bittersweet','hopeful','dark','playful','ethereal','intimate','energetic','calm','cinematic'],
 '段落':['Intro','Verse','Pre-Chorus','Chorus','Bridge','Instrumental','Outro','End'].map(x=>'['+x+']')
};
const scenes=[
 ['末班车窗','末班车停在雨后的街','你画的圆还留在玻璃上','我把没说完的话折起来','陪最后一盏灯回家'],
 ['留给晴天','洗过的衬衫挂满阳台','风在替我们翻那本书','有些故事可以慢慢读','留一页给明天的阳光'],
 ['过桥的月光','旧桥的影子落在水面','晚风吹动一船渔火','我问流水哪一程是归途','它把月光送到门口'],
 ['倒数第二盏灯','凌晨的小店还在营业','收音机陪我数着零钱','城市有太多扇窗','总有一盏灯肯等我'],
 ['搬家那天','钥匙摆在空荡的窗台','墙上还留着旧画的边','把夏天装进纸箱的时候','窗外又响起那年的蝉鸣']
];
function totals(track){
 const rows=Object.values(track.reports);
 const sum=k=>rows.reduce((a,x)=>a+x[k],0);
 return {plays:sum('plays'),saves:sum('saves'),income:sum('cents'),net:sum('cents')-track.cost,reports:rows.length};
}
function strategy(db){
 const scores=styles.map(([label],style)=>{
  const tracks=db.tracks.filter(t=>t.style===style&&t.prompt===styles[style][1]&&totals(t).reports);
  const sums=tracks.map(totals),add=k=>sums.reduce((a,x)=>a+x[k],0);
  return {label,style,n:tracks.length,plays:add('plays'),saves:add('saves'),net:add('net')};
 });
 const eligible=scores.filter(x=>x.n>=2&&x.plays>=100).sort((a,b)=>b.net/b.n-a.net/a.n||b.saves/b.plays-a.saves/a.plays);
 const turn=db.tracks.length, explore=turn%4===3;
 const leader=eligible.length>=2&&!explore?eligible[0]:null;
 const rnb=!active(db.market,'cn')?0:db.market.cn?.rows?.filter(r=>/R&B/i.test(r.genre)).length||0;
 const rotation=rnb>=5?[3,1,2,0,4]:[0,1,2,3,4];
 const choice=leader?.style??rotation[turn%styles.length];
 const snapshot=current(db.market);
 const theme=snapshot.themes?.find(t=>t.hits>0&&t.supported!==false);
 const pitches=proposals({...db,market:snapshot}).map(t=>t.pitch);
 const reason=leader?'按已报单曲净额优先，收藏率打破平局':(explore?'保留一轮探索':'样本不足，轮换测试')+(theme?' · 榜单标题线索：'+theme.name:'');
 return {scores,choice,reason,pitches,theme:theme?.name||''};
}
function concept(db,requested,skip=0){
 const pick=strategy(db),style=requested??pick.choice;
 const offset=db.tracks.filter(t=>t.style===style).length+skip;
 const [base,a,b,c,d]=scenes[(style+offset)%scenes.length];
 const subject=pick.theme||['夜路','想念','季节','回家'][offset%4];
 const lines={
  '夜路':['把车票夹在旧书里','走过最后一家花店','让脚步替我回答','天亮以前再走一站'],
  '想念':['把晚安写了又擦去','你那边的灯还亮吗','有句话绕了很远的路','才敢说我想你'],
  '季节':['风把落叶送回窗边','雨在屋檐上停了一拍','我把冬天藏进抽屉','等一声春天的消息'],
  '告白':['我把心事写成地址','投进街边蓝色邮筒','收件人站在身旁','正笑着拆那封信'],
  '告别':['杯子各自有了纸箱','书架空出半边天空','你说楼下的车到了','我替你按亮了电梯'],
  '回家':['门边还放着我的拖鞋','饭菜的香从楼梯口飘来','那句你回来啦','是我走过最远的路']
 }[subject];
 const turn=offset%4;
 let title=offset?base+' · '+subject:base;
 if(db.tracks.some(t=>t.title===title)){
  let n=offset+1;
  while(db.tracks.some(t=>t.title===base+' · '+subject+' '+n))n++;
  title=base+' · '+subject+' '+n;
 }
 const alt=scenes[(style+offset+1+Math.floor(offset/4)%4)%scenes.length];
 const lyrics=style===1?'[Intro]\n[Instrumental]\n[Outro]\n[End]':
  ['[Intro]','[Verse]',a,b,lines[turn],lines[(turn+1)%4],'[Pre-Chorus]',c,'[Chorus]',d,lines[3],d,'[Bridge]',lines[2],offset?alt[2]:b,'[Outro]',d,'[End]'].join('\n');
 if(style!==1&&db.tracks.some(t=>t.lyrics===lyrics)){
  if(skip>=79)throw Error('当前主题的歌词模板已用完，请改用其他方向或手动修改旧稿');
  return concept(db,requested,skip+1);
 }
 return {title,style,prompt:styles[style][1],lyrics,reason:requested===undefined?pick.reason:'指定方向 · '+subject,subject};
}
module.exports={styles,library,market,strategy,concept,totals};
