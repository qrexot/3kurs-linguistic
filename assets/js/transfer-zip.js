'use strict';
// Stored ZIP entries. Read only a block at a time for CRC; keep file slices as Blob references.
const table=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);
 return n>>>0;
});
function fields(...values){
 const out=new Uint8Array(values.reduce((n,[size])=>n+size,0)),v=new DataView(out.buffer);
 let pos=0;
 for(const [n,x] of values){
  if(n===8)v.setBigUint64(pos,BigInt(x),true);
  else if(n===4)v.setUint32(pos,x,true);
  else v.setUint16(pos,x,true);
  pos+=n;
 }
 return out;
}
const u=n=>[2,n],d=n=>[4,n],q=n=>[8,n],MAX=0xffffffff;
const extra=a=>a.length?fields(u(1),u(a.length*8),...a.map(q)):new Uint8Array();
async function build(files,name,paths){
 const chunks=[],directory=[],encoder=new TextEncoder(),used=new Set();
 let offset=0,dirSize=0,read=0,stamp=0;
 for(const [index,file] of files.entries()){
  const raw=paths[index]||file.webkitRelativePath||file.name;
  const clean=raw.split('/').map(s=>s.replace(/[\\:*?"<>|\x00-\x1f\u202a-\u202e]/g,'_').replace(/[. ]+$/,'')||'_').join('/');
  let path=clean,n=1;
  while(used.has(path.toLowerCase()))path=clean.replace(/(\.[^./]+)?$/,(_,ext)=>' ('+(++n)+')'+(ext||''));
  used.add(path.toLowerCase());
  const label=encoder.encode(path);if(label.length>65535)throw Error('path');
  let crc=-1;
  for(let i=0;i<file.size;i+=4194304){
   const buf=new Uint8Array(await file.slice(i,i+4194304).arrayBuffer());
   for(let j=0;j<buf.length;j++)crc=table[(crc^buf[j])&255]^(crc>>>8);
   read+=buf.length;
   if(Date.now()-stamp>120){postMessage({read,index});stamp=Date.now()}
  }
  crc=(crc^-1)>>>0;
  const size=file.size,big=size>=MAX,far=offset>=MAX,length=Math.min(size,MAX);
  const sizes=big?[size,size]:[],local=extra(sizes),central=extra(far?[...sizes,offset]:sizes);
  const date=new Date(file.lastModified||315532800000);
  const time=(date.getUTCHours()<<11)|(date.getUTCMinutes()<<5)|(date.getUTCSeconds()>>1);
  const day=(Math.min(127,Math.max(0,date.getUTCFullYear()-1980))<<9)|((date.getUTCMonth()+1)<<5)|date.getUTCDate();
  const common=[u(big||far?45:20),u(2048),u(0),u(time),u(day),d(crc),d(length),d(length),u(label.length)];
  const header=fields(d(0x04034b50),...common,u(local.length));
  const entry=fields(d(0x02014b50),u(45),...common,u(central.length),u(0),u(0),u(0),d(0),d(Math.min(offset,MAX)));
  chunks.push(header,label,local,file);
  directory.push(entry,label,central);
  dirSize+=entry.length+label.length+central.length;
  offset+=header.length+label.length+local.length+size;
 }
 const n=files.length,num=Math.min(n,65535);
 if(n>=65535||offset>=MAX||dirSize>=MAX){
  directory.push(fields(d(0x06064b50),q(44),u(45),u(45),d(0),d(0),q(n),q(n),q(dirSize),q(offset)),
   fields(d(0x07064b50),d(0),q(offset+dirSize),d(1)));
 }
 directory.push(fields(d(0x06054b50),u(0),u(0),u(num),u(num),d(Math.min(dirSize,MAX)),d(Math.min(offset,MAX)),u(0)));
 return new File(chunks.concat(directory),name,{type:'application/zip'});
}
self.onmessage=async({data})=>{
 try{postMessage({file:await build(data.files,data.name,data.paths)})}catch{postMessage({error:true})}
};
