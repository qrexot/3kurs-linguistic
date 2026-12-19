'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const asset=(name,alternate)=>readFileSync(process.env.AGU_TEST_COMMS_TMP?path.join(process.env.AGU_TEST_COMMS_TMP,alternate):path.join(__dirname,'../assets/js',name),'utf8');
function slice(source,start,end){
 const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
 assert(i>=0&&j>i);
 return source.slice(i,j);
}

async function chat(){
 const script=slice(asset('chats.js','chats.js'),'    async function sync(state,','\n    try {\n      const startup=');
 let now=1000, active=true, ban=false;
 const calls=[], state={peer:'reader',loaded:true,posts:[{id:2}]};
 const root={dataset:{pane:'thread'}};
 const context=vm.createContext({
  root,room:state,initial:state,active,Date:{now:()=>now},
  threads:[],groups:[],threadsCheckedAt:-Infinity,groupsCheckedAt:-Infinity,
  DB:{rpc:async(name,args)=>{
   calls.push([name,args]);
   if(name==='chat_timeline_v2')return [];
   if(name==='chat_display_status')return {mode:ban?'ban':'',revision:'0'};
   return [];
  }},
  list(){},receive(){},fetchAvatars:async()=>{},applyRestriction(s,access){s.mode=access.mode;},
 });
 const run=(forced=false)=>vm.runInContext('sync(initial,'+forced+')',context);
 vm.runInContext(script,context);
 await run();
 assert.deepEqual(calls.splice(0).map(([name])=>name),['chat_timeline_v2','chat_threads','chat_groups_list','chat_display_status']);
 now+=4000;ban=true;await run();
 assert.deepEqual(calls.splice(0).map(([name])=>name),['chat_timeline_v2','chat_display_status']);
 assert.equal(state.mode,'ban','moderation still runs on the fast tick');
 now+=4000;ban=false;await run(true);
 assert.equal(calls.splice(0).length,4,'refresh immediately on user action');
 assert.equal(state.mode,'');
 root.dataset.pane='list';now+=8000;await run();
 assert.equal(calls.splice(0).length,4,'room lists refresh faster when visible');
 now+=4000;await run();
 assert.equal(calls.splice(0).length,2,'no redundant list queries on an idle tick');
 context.active=false;await run(true);
 assert.equal(calls.length,0,'route disposal stops pending refreshes');
}

async function rtc(){
 const source=asset('private-calls.js','private-calls.js');
 const fn=slice(source,' async function recoverDirectConnection(){',' async function replaceVideo()');
 let creates=0, sends=0, reject=true;
 const offer={type:'offer',sdp:'test-offer'};
 const instance={
  signalingState:'stable',
  async createOffer(options){assert.equal(options.iceRestart,true);creates++;return offer;},
  async setLocalDescription(desc){assert.equal(desc,offer);this.signalingState='have-local-offer';this.localDescription={toJSON:()=>desc};}
 };
 const ctx=vm.createContext({
  pc:instance,call:{id:'active',outgoing:true},bridge:{live:false},
  pendingRestartOffer:null,iceRestartTried:false,ready:true,connected:false,
  Date:{now:()=>4000},iceRestartDue:3000,localIce:['previous'],iceGeneration:0,
  async send(kind,data){assert.equal(kind,'offer');assert.equal(data,offer);sends++;if(reject){reject=false;throw Error('offline');}}
 });
 vm.runInContext(fn,ctx);const run=()=>vm.runInContext('recoverDirectConnection()',ctx);
 await run();
 assert.equal(ctx.pendingRestartOffer,offer);
 assert.equal(ctx.ready,false,'new ICE candidates wait until the restart offer was sent');
 await run();
 assert.equal(sends,2);
 assert.equal(creates,1,'transient RPC failure reuses the current offer');
 assert.equal(ctx.ready,true);
 assert.equal(ctx.pendingRestartOffer,null);
 assert.equal(ctx.localIce.length,0,'discard candidates from the previous generation');
 assert.equal(ctx.iceGeneration,1);
 ctx.pc.signalingState='stable';ctx.iceRestartDue=3000;
 await run();assert.equal(creates,1,'one direct restart attempt per outage');
 ctx.iceRestartTried=false;ctx.call.outgoing=false;
 await run();assert.equal(creates,1,'receiver never races the original caller');
 ctx.call.outgoing=true;ctx.bridge.live=true;
 await run();assert.equal(creates,1,'working fallback is not interrupted');
}

async function receivingRerun(){
 const source=asset('private-calls.js','private-calls.js');
 const fn=slice(source,' async function handleSignals(x){',' async function toggleCam()');
 const answer={type:'answer',sdp:'existing-answer'};
 const offer={type:'offer',sdp:'same-offer'};
 let applied=0,created=0,sendAttempts=0;
 const instance={remoteDescription:null,
  async setRemoteDescription(desc){applied++;this.remoteDescription=desc;},
  async createAnswer(){created++;return answer;},
  async setLocalDescription(desc){this.localDescription={toJSON:()=>desc};},
 };
 const ctx=vm.createContext({
  pc:instance,call:{id:'incoming',outgoing:false,state:'accepted'},stream:{},setup(){},
  bridge:{live:false},display:null,cam:null,answeredOffer:null,ready:true,iceGeneration:0,localIce:[],ice:[],last:0,
  async localTracks(){},
  async send(kind,data){if(kind==='answer'){assert.equal(data,answer);if(++sendAttempts===1)throw Error('offline');}},
  async flushIce(){},async recoverDirectConnection(){},offer
 });
 vm.runInContext(fn,ctx);
 const run=id=>{ctx.id=id;return vm.runInContext("handleSignals({signals:[{id,kind:'offer',data:offer}]})",ctx);};
 await assert.rejects(run(1),/offline/);
 await run(1);
 await run(2);
 assert.equal(applied,1);
 assert.equal(created,1);
 assert.equal(sendAttempts,3);
 assert.equal(ctx.last,2);
}

(async()=>{await chat();await rtc();await receivingRerun();console.log('Chat moderation/list cadence and direct ICE recovery passed');})().catch(error=>{console.error(error);process.exitCode=1;});
