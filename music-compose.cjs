'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process'),{promisify}=require('node:util');
const {WaveFile}=require('wavefile');
const exec=promisify(execFile);
const windows=process.platform==='win32';
const voice=windows?'Microsoft Huihui':'eSpeak NG';
const root=windows&&fs.existsSync('F:/codex/owt-text')?'F:/codex/owt-text':path.join(__dirname,'data','synthesis');
const rate=44100,tau=2*Math.PI,sin=Math.sin;
const freq=m=>440*2**((m-69)/12);
async function write(idea){
 fs.mkdirSync(root,{recursive:true});
 const dir=fs.mkdtempSync(path.join(root,'song-')),input=path.join(dir,'in.json'),out=path.join(dir,'out.json');
 try{
  fs.writeFileSync(input,JSON.stringify(idea));
  await exec(process.execPath,[path.join(__dirname,'music-writer.cjs'),input,out],{windowsHide:true,timeout:180000,env:{...process.env,TEMP:root,TMP:root}});
  return JSON.parse(fs.readFileSync(out,'utf8'));
 }catch(e){
  if(e.stderr?.includes('找不到本机 Qwen'))throw Error('找不到本机 Qwen 文字模型，请检查模型目录');
  throw Error(e.killed?'作词超时，请稍后重试':e.stderr?.includes('歌词不完整')?'歌词过短或重复，请调整创意后重试':'本机文字模型未能完成作词，请检查模型文件和可用内存');
 }finally{for(const f of [input,out])fs.rmSync(f,{force:true});fs.rmdirSync(dir)}
}
async function vowels(lines){
 const dir=path.join(root,windows?'huihui':'espeak-ng');fs.mkdirSync(dir,{recursive:true});
 const chars=[...new Set(lines.join(''))];
 const file=c=>path.join(dir,c.charCodeAt(0)+'.wav');
 const missing=chars.filter(c=>!fs.existsSync(file(c)));
 if(!windows){
  for(const c of missing){
   const tmp=file(c)+'.part';
   try{
    await exec('espeak-ng',['-v','cmn','-w',tmp,c],{timeout:10000});
    fs.renameSync(tmp,file(c));
   }catch{fs.rmSync(tmp,{force:true});throw Error('请检查 eSpeak NG 普通话语音包')}
  }
 }else if(missing.length){
  const script='$ErrorActionPreference="Stop";Add-Type -AssemblyName System.Speech;'+
   '$v=New-Object System.Speech.Synthesis.SpeechSynthesizer;$v.SelectVoice("Microsoft Huihui Desktop");'+
   'try{foreach($i in ($env:OWT_CODES -split ",")){$f=Join-Path $env:OWT_SPEECH ($i+".wav");'+
   '$v.SetOutputToWaveFile($f+".part");$v.Speak([string][char][int]$i);$v.SetOutputToNull();Move-Item -LiteralPath ($f+".part") -Destination $f}}finally{$v.Dispose()}';
  try{
   await exec('C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe',['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,timeout:90000,env:{...process.env,TEMP:root,TMP:root,OWT_CODES:missing.map(c=>c.charCodeAt(0)).join(','),OWT_SPEECH:dir}});
  }catch{throw Error('无法生成中文发音，请检查 Windows 的 Microsoft Huihui Desktop 语音')}
 }
 return new Map(chars.map(c=>{
  const w=new WaveFile(fs.readFileSync(file(c)));
  if(w.fmt.numChannels!==1||w.fmt.sampleRate!==22050)throw Error('中文语音采样格式不匹配');
  const x=w.getSamples(true,Float32Array);
  let peak=0,center=0;
  for(let i=0;i<x.length;i++)if(Math.abs(x[i])>peak){peak=Math.abs(x[i]);center=i}
  if(!peak)throw Error('未取得汉字发音');
  const start=Math.max(0,x.findIndex(a=>Math.abs(a)>peak*.015)-140);
  const end=Math.min(x.length,x.findLastIndex(a=>Math.abs(a)>peak*.024)+110);
  const src=x.slice(start,end).map(a=>a/peak);
  return [c,{src,center:center-start}];
 }));
}
// Preserve the consonant, then overlap short, phase-aligned vowel grains at the sung pitch.
function sing({src,center},midi,length){
 const n=Math.round(rate*length),out=new Float32Array(n);
 const onset=Math.min(n*.31,Math.max(0,center-540)*2,3200)|0;
 for(let i=0;i<onset;i++)out[i]=src[i>>1]*Math.min(1,i/100,(onset-i)/400);
 const body=Math.max(onset/2,Math.min(src.length*.68,center+350));
 const polarity=src[center]>0?1:-1;
 for(let i=onset;i<n;){
  const t=(i-onset)/(n-onset),seconds=i/rate;
  const pitch=freq(midi-.54*Math.exp(-seconds*32)+.115*sin(tau*5.4*seconds)*Math.min(1,seconds*3));
  const period=rate/pitch;
  let pos=Math.round(t<.32?onset/2+(body-onset/2)*t/.32:body+(src.length-body)*((t-.32)/.68)**2.6);
  let best=-Infinity,anchor=pos;
  for(let j=Math.max(0,pos-78);j<=Math.min(src.length-1,pos+78);j++){
   const score=polarity*src[j]-.002*Math.abs(pos-j);
   if(score>best){best=score;anchor=j}
  }
  const radius=Math.ceil(period);
  for(let k=-radius;k<=radius;k++){
   const dest=Math.round(i)+k,j=anchor+Math.floor(k/2);
   if(dest<0||dest>=n||j<0||j+1>=src.length)continue;
   const sample=(k&1)?(src[j]+src[j+1])*.5:src[j];
   out[dest]+=sample*(.5+.5*Math.cos(Math.PI*k/radius));
  }
  i+=period;
 }
 let energy=0;
 for(let i=0;i<n;i++){out[i]*=Math.min(1,i/130,(n-i)/1100);energy+=out[i]**2}
 const gain=Math.min(3,.18/Math.sqrt(energy/n));
 return out.map(x=>Math.tanh(x*gain));
}

// Each line spans two bars. Harmonic anchors move with the bass, with a higher chorus.
function render(song,bank){
 const {lines,bpm}=song,beat=60/bpm;
 const soft=/安静|梦幻|舒缓/.test(song.style),key=[-2,0,2][[...song.title].reduce((n,c)=>n+c.charCodeAt(0),0)%3];
 const frames=Math.ceil(74*beat*rate),voice=new Float32Array(frames),left=new Float32Array(frames),right=new Float32Array(frames);
 const chords=[[41,57,60,64,67],[43,55,59,62,69],[40,55,59,62,64],[45,57,60,64,67],
 [41,57,60,64,67],[43,55,59,62,67],[36,55,60,64,71],[36,55,60,64,67]];
 const motifs=[[57,60,62,64,62,60,57,60,57],[59,62,64,62,59,57,55,57,59],
 [55,59,60,62,64,62,60,59,55],[57,60,64,62,60,59,57,55,57],
 [65,64,60,62,65,67,65,64,60],[62,64,67,69,67,64,62,59,62],
 [64,62,60,64,67,64,62,60,64],[62,64,67,64,62,60,59,57,60]];
 const rhythms={5:[0,1.5,3,4,5.5],6:[0,1,2.5,3.5,4,5.5],7:[0,1,1.5,2.5,3.5,4,5.5],8:[0,.75,1.5,2,3,4,4.75,5.5],9:[0,.5,1,2,2.75,3.5,4,5,5.5]};
 for(const [line,text] of lines.entries()){
  const steps=rhythms[text.length];
  for(let j=0;j<steps.length;j++){
   const start=Math.round((4+line*8+steps[j])*beat*rate);
   const last=j===steps.length-1;
   const note=sing(bank.get(text[j]),motifs[line][last?8:j]+key,((steps[j+1]??7.54)-steps[j])*beat*.96);
   voice.set(note,start);
  }
 }
 let seed=851,node=0;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2147483648-1;
 function put(at,duration,pan,gen){
  const start=Math.round(at*beat*rate),count=Math.min(frames-start,Math.round(duration*beat*rate));
  for(let j=0;j<count;j++){
   const a=gen(j/rate)*Math.min(1,j/90,(count-j)/700);
   left[start+j]+=a*(1-pan);right[start+j]+=a*(1+pan);
  }
 }
 for(let bar=0;bar<18;bar++){
  const k=Math.max(0,Math.min(7,Math.floor((bar-1)/2))),ch=chords[k].map(n=>n+key),a=bar*4,chorus=bar>=9;
  for(let j=1;j<5;j++){
   const w=tau*freq(ch[j]);
   put(a,4.6,j%2?.28:-.28,t=>.044*(sin(w*t)+.38*sin(w*1.003*t)+.14*sin(w*t*2))*Math.min(1,t*13)*Math.exp(-t*.68));
  }
  for(let j=0;j<8;j++){
   const w=tau*freq(ch[[1,3,2,4,3,2,4,3][j]]+12);
   put(a+j*.5,1.42,j%2?.48:-.48,t=>(bar===0||bar===17?.062:chorus?.031:.022)*(sin(w*t)+.28*sin(w*2.004*t))*Math.exp(-t*6.8));
  }
  if(!bar||bar===17)continue;
  for(const j of [0,1.5,2.5,3.5]){
   const w=tau*freq(ch[0]+(j===3.5?12:0));
   put(a+j,j===0?1.45:j===3.5?.44:.92,0,t=>.111*(sin(w*t)+.27*sin(2*w*t))*Math.exp(-t*1.9));
  }
  if(soft&&!chorus)continue;
  for(const j of chorus?[0,1.5,2,3.5]:[0,2]){
   put(a+j,.55,0,t=>.255*sin(tau*(52*t+2.5*(1-Math.exp(-t*38))))*Math.exp(-t*13));
  }
  for(const j of [1,3])put(a+j,.42,-.05,t=>.079*(rand()+.45*sin(tau*185*t))*Math.exp(-t*19));
  for(let j=0;j<8;j++)put(a+j*.5,.15,.24,t=>{const x=rand(),y=x-node;node=x;return y*(j%2?.038:.016)*Math.exp(-t*57)});
 }
 const out=new Int16Array(frames*2);
 const delay=Math.round(rate*beat*.75);
 for(let i=0;i<frames;i++){
  const gain=Math.min(1,(frames-i)/(rate*beat*3));
  const echo=(voice[i-delay]||0)*.125+(voice[i-delay*2]||0)*.05;
  out[2*i]=Math.round(29300*gain*Math.tanh(1.65*(left[i]+voice[i]+echo)));
  out[2*i+1]=Math.round(29300*gain*Math.tanh(1.65*(right[i]+voice[i]+.6*echo+.062*(voice[i-1731]||0))));
 }
 const wav=new WaveFile();wav.fromScratch(2,rate,'16',out);return Buffer.from(wav.toBuffer());
}
function checkSong(song){
 if(!song||!Array.isArray(song.lines)||song.lines.length!==8||song.lines.some(s=>typeof s!=='string'||!/^[一-龥]{5,9}$/.test(s)))throw Error('请写满八行，每行 5–9 个汉字，不含标点');
 if(!Number.isInteger(song.bpm)||song.bpm<80||song.bpm>112)throw Error('速度为 80–112 BPM');
}
async function compose(song){
 checkSong(song);
 const bytes=render(song,await vowels(song.lines));
 return {bytes,lyrics:['[Verse]',...song.lines.slice(0,4),'[Chorus]',...song.lines.slice(4)].join('\n'),chorus:36*60/song.bpm};
}
module.exports={compose,write,checkSong,voice};
