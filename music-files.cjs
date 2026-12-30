'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {WaveFile}=require('wavefile'),{PNG}=require('pngjs'),{zipSync,strToU8}=require('fflate');
const channels={'汽水音乐':'https://music.douyin.com/','QQ音乐':'https://y.tencentmusic.com/','网易云音乐':'https://music.163.com/st/musician'};
const digest=data=>crypto.createHash('sha256').update(data).digest('hex');
function save(file,bytes){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const tmp=file+'.'+crypto.randomUUID()+'.tmp';fs.writeFileSync(tmp,bytes);fs.renameSync(tmp,file);
}
function inspect(bytes){
 if(bytes.length<44||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE'||bytes.readUInt32LE(4)+8!==bytes.length)throw Error('请选择完整的 PCM WAV 文件');
 let wav;try{wav=new WaveFile(bytes)}catch{throw Error('无法读取 WAV 文件')}
 const {sampleRate:rate,numChannels:ch,bitsPerSample:bits,audioFormat}=wav.fmt;
 const raw=Buffer.from(wav.data.samples.buffer,wav.data.samples.byteOffset,wav.data.samples.byteLength);
 const width=bits/8;
 if(audioFormat!==1||![16,24].includes(bits)||![1,2].includes(ch)||rate<8000||rate>192000||!raw.length||raw.length%(width*ch)||wav.data.chunkSize!==raw.length)throw Error('仅支持 16/24 位、单声道或立体声 PCM WAV');
 const seconds=raw.length/width/ch/rate,max=2**(bits-1),n=raw.length/width;
 let peak=0,sum=0,clipped=0,quiet=0,longest=0;
 for(let j=0;j<raw.length;j+=width){
  const x=Math.abs((width===2?raw.readInt16LE(j):raw.readIntLE(j,3))/max);
  sum+=x*x;if(x>peak)peak=x;if(x>=1-1/max)clipped++;
  quiet=x<.0001?quiet+1:0;if(quiet>longest)longest=quiet;
 }
 const db=x=>Math.round(200*Math.log10(Math.max(1e-6,x)))/10;
 const issues=[];
 if(seconds<30||seconds>600)issues.push('时长超出 30 秒至 10 分钟');
 if(rate<44100)issues.push('采样率低于 44.1 kHz');
 if(peak<.001)issues.push('接近静音');
 if(clipped/n>.001)issues.push('满幅采样过多');
 if(longest/ch/rate>=8)issues.push('连续静音至少 8 秒');
 return {hash:digest(raw),seconds:Math.round(seconds),duration:seconds,rate,ch,bits,peak:db(peak),rms:db(Math.sqrt(sum/n)),fullScaleRatio:clipped/n,longestSilence:longest/ch/rate,issues};
}
// Original geometric sleeve, separate from the source audio. No remote artwork.
function cover(t,size){
 const img=new PNG({width:size,height:size}),seed=parseInt(t.id.slice(0,8),16);
 const [a,b]=[[[34,28,79],[250,152,126]],[[19,60,66],[239,225,149]],[[68,19,26],[253,188,117]],[[27,34,85],[149,180,255]],[[76,53,40],[208,217,145]]][t.style];
 const offset=(seed%81-40)/300,tilt=(seed%7+2)/10;
 for(let y=0;y<size;y++){
  const v=y/size-.5, stripe=Math.floor(y*102/size)%2;
  for(let x=0;x<size;x++){
   const u=x/size-.5, dx=u+v*tilt*.52;
   const r=dx*dx+(v-offset)**2,disc=r<.117;
   let mix=disc?.78-.5*v:.08+.14*(u-v);
   if(v>.06+offset+u*.16&&stripe)mix=disc?.18:.48;
   if((r>.133&&r<.135)||(r>.156&&r<.157))mix=.78;
   const i=(y*size+x)*4;
   for(let c=0;c<3;c++)img.data[i+c]=Math.max(0,Math.min(255,a[c]+(b[c]-a[c])*mix));
   img.data[i+3]=255;
  }
 }
 return PNG.sync.write(img,{deflateLevel:3});
}
function plainLyrics(t){return t.lyrics.replace(/^\[.*?\]\s*$/gm,'').trim()}
function previewOnly(v){
 return !!v&&(v.previewOnly===true||(v.provider==='suno.cn'&&v.source?.includes('试听版')===true));
}
function publishable(t){
 const m=t.versions.find(v=>v.hash===t.master);
 if(!m||!t.approval||m.issues.length)throw Error('需要先完成试听和发行授权核对');
 if(previewOnly(m))throw Error('此版本仅供试听，不能用于发行');
 return m;
}
function bundle(dir,t){
 const m=publishable(t);
 const audio=fs.readFileSync(path.join(dir,'audio',m.hash+'.wav'));
 if(digest(audio)!==m.fileHash)throw Error('音频已变化，请重新核对');
 const sheet={id:t.id,title:t.title,artist:t.approval.artist,credits:t.approval.credits,aiGenerated:true,provider:m.provider||null,reviewedAt:t.approval.at,channels:t.approval.channels,sha256:m.fileHash};
 return zipSync({'master.wav':audio,'cover.png':cover(t,3000),'metadata.json':strToU8(JSON.stringify(sheet,null,2)),
  'lyrics.txt':strToU8(plainLyrics(t)),'creation.txt':strToU8(t.prompt+'\n\n'+t.lyrics)},{level:0});
}
module.exports={previewOnly,publishable,plainLyrics,save,channels,inspect,cover,bundle,digest};
