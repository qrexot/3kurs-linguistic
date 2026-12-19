// Device unlock: WebAuthn PRF with required local user verification.
// Only a wrapped, salt-bound vault key and public credential metadata are persisted.
const utf8=new TextEncoder();
const rng=n=>crypto.getRandomValues(new Uint8Array(n));
const text64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const context=(owner,salt)=>utf8.encode(JSON.stringify(['aguvault-device-v1',location.origin,owner,salt]));
const storageKey=owner=>'agu-vault-device-v1:'+owner;
const fail=()=>{throw Error('device_unsupported')};
export function available(){
 return isSecureContext&&!!window.PublicKeyCredential&&!!navigator.credentials?.get&&!!navigator.credentials?.create;
}
export function readDevice(owner,salt){
 try{
  const value=JSON.parse(localStorage.getItem(storageKey(owner)));
  if(!value||value.v!==1||value.salt!==salt||typeof value.id!=='string'||value.id.length>1400||!from64(value.id).length||from64(value.seed).length!==32||from64(value.iv).length!==12||from64(value.wrapped).length!==48)return null;
  return value
 }catch{return null}
}
export function forgetDevice(owner){localStorage.removeItem(storageKey(owner))}
export async function enrollDevice(owner,signal){
 if(!available())fail();
 const can=await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
 if(!can)fail();
 if(signal.aborted)throw new DOMException('Cancelled','AbortError');
 const credential=await navigator.credentials.create({signal,publicKey:{
  challenge:rng(32),rp:{name:'AGU Notes',id:location.hostname},
  user:{id:utf8.encode(owner),name:'AGU Notes Vault',displayName:'AGU Notes · Хранилище'},
  pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
  authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'discouraged',userVerification:'required'},
  timeout:60000,attestation:'none',extensions:{prf:{}}
 }});
 if(!credential||credential.getClientExtensionResults().prf?.enabled!==true)fail();
 return {id:text64(credential.rawId),seed:text64(rng(32))}
}
async function wrappingKey(reg,usage,signal){
 if(!available())fail();
 const out=await navigator.credentials.get({signal,publicKey:{
  challenge:rng(32),rpId:location.hostname,
  allowCredentials:[{type:'public-key',id:from64(reg.id),transports:['internal']}],
  userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:from64(reg.seed)}}}
 }});
 if(!out||text64(out.rawId)!==reg.id)fail();
 const auth=new Uint8Array(out.response.authenticatorData);
 if(auth.length<37||!(auth[32]&4))fail();
 const prf=out.getClientExtensionResults().prf?.results?.first;
 if(!prf||prf.byteLength!==32)fail();
 const bytes=new Uint8Array(prf);
 try{return await crypto.subtle.importKey('raw',bytes,{name:'AES-GCM',length:256},false,[usage])}
 finally{bytes.fill(0)}
}
export function confirmDevice(reg,signal){return wrappingKey(reg,'wrapKey',signal)}
export async function protectDevice(owner,salt,reg,vaultKey,wrap){
 const iv=rng(12);
 const wrapped=await crypto.subtle.wrapKey('raw',vaultKey,wrap,{name:'AES-GCM',iv,additionalData:context(owner,salt)});
 return {v:1,salt,id:reg.id,seed:reg.seed,iv:text64(iv),wrapped:text64(wrapped)}
}
export function saveDevice(owner,reg){localStorage.setItem(storageKey(owner),JSON.stringify(reg))}
export async function openDevice(owner,salt,reg,signal){
 // Do not apply a stored device key after master-password rotation.
 if(reg.salt!==salt)fail();
 const wrap=await wrappingKey(reg,'unwrapKey',signal);
 return crypto.subtle.unwrapKey('raw',from64(reg.wrapped),wrap,{name:'AES-GCM',iv:from64(reg.iv),additionalData:context(owner,salt)},{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
