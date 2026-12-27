import init from './rnnoise-sync.js';
// RNNoise runs on 10 ms mono frames at 48 kHz. Its return value is speech probability.
const lib=init();
class Voice extends AudioWorkletProcessor {
 constructor(){
  super();this.ptr=lib._malloc(1920);this.state=lib._rnnoise_create(0);
  this.buf=new Float32Array(480);this.q=new Float32Array(4800);
  this.at=0;this.pos=0;this.frame=0;this.hold=0;this.peak=0;this.amp=0;this.clean=true;this.gate=false;this.level=100;
  this.port.onmessage=({data})=>{if(data.stop){this.stop=true;return}this.clean=data.clean;this.gate=data.gate;this.level=data.level}
 }
 process(inputs,outputs){
  if(this.stop){lib._rnnoise_destroy(this.state);lib._free(this.ptr);return false}
  const x=inputs[0]?.[0],y=outputs[0][0],q=this.q;
  for(let i=0;i<y.length;i++){
   let v=x?.[i]||0;
   this.buf[this.at++]=v;
   if(this.at===480){
    const p=this.ptr>>2,heap=lib.HEAPF32;
    for(let j=0;j<480;j++)heap[p+j]=32768*this.buf[j];
    const prob=lib._rnnoise_process_frame(this.state,this.ptr,this.ptr);
    if(prob>.57||(this.hold&&prob>.34))this.hold=28;else if(this.hold)this.hold--;
    for(let j=0;j<480;j++){
     let z=(this.clean?heap[p+j]/32768:this.buf[j])*this.level/100;
     q[(this.pos+1+j)%q.length]=Math.max(-1,Math.min(1,z));this.peak=Math.max(this.peak,Math.abs(z))
    }
    this.at=0;
    if(++this.frame%5===0){this.port.postMessage({talk:this.hold>0,peak:this.peak});this.peak=0}
   }
   this.amp+=((this.gate&&!this.hold?0:1)-this.amp)*.014;
   y[i]=q[(this.pos+(this.gate?960:0))%q.length]*this.amp;
   this.pos=(this.pos+1)%q.length
  }
  return true
 }
}
registerProcessor('agu-voice',Voice);
