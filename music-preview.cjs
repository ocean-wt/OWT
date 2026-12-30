'use strict';
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
if(!isMainThread){
 require('./music-compose.cjs').fullDemo(workerData)
  .then(bytes=>parentPort.postMessage({bytes},[bytes.buffer]))
  .catch(e=>parentPort.postMessage({error:e.message}));
}
module.exports=song=>new Promise((resolve,reject)=>{
 const worker=new Worker(__filename,{workerData:song});
 const timer=setTimeout(()=>{worker.terminate();reject(Error('样歌制作超时'))},360000);
 worker.once('message',({bytes,error})=>{
  if(error)reject(Error(error));else resolve(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength));
 });
 worker.once('error',reject);
 worker.once('exit',()=>{clearTimeout(timer);reject(Error('样歌制作进程已退出'))});
});
