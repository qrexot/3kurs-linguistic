window.SiteSearch=(()=>{
 const fold=s=>String(s??'').toLowerCase().replaceAll('ё','е');
 function compile(query,normalized=false){
  const raw=fold(query).trim();
  const words=[...new Set(raw.match(/[\p{L}\p{N}]+/gu)||[])];
  return value=>{
   const text=normalized?value:fold(value);
   if(!words.length)return text.includes(raw);
   let missing=0,strong=0;
   for(const word of words){
    if(text.includes(word)){if(word.length>2)strong++}
    else if(++missing>1)return false;
   }
   return !missing||strong>=2;
  }
 }
 function highlight(text,query,escape){
  const words=[...new Set(fold(query).match(/[\p{L}\p{N}]+/gu)||[])].sort((a,b)=>b.length-a.length);
  if(!words.length)return escape(text);
  const re=new RegExp(words.join('|').replaceAll('е','[её]'),'giu');
  let out='',last=0;
  for(const m of text.matchAll(re)){
   out+=escape(text.slice(last,m.index))+'<mark>'+escape(m[0])+'</mark>';
   last=m.index+m[0].length;
  }
  return out+escape(text.slice(last));
 }
 return {compile,highlight,fold};
})();
