// Fixed public points: approximate settlement centres, not the reader's position.
export const places=[
 ['sukhum','Сухум',43.000,41.020,'#d48c70','сухуми sokhumi sukhumi'],
 ['gagra','Гагра',43.279,40.271,'#d7ac80','гагры gagra'],
 ['pitsunda','Пицунда',43.159,40.340,'#87b9a1','бичвинта pitsunda'],
 ['gudauta','Гудаута',43.102,40.622,'#87b5ca','gudauta'],
 ['afon','Новый Афон',43.084,40.819,'#c6ab82','афон novy afon akhali atoni'],
 ['ochamchyra','Очамчыра',42.712,41.469,'#7db9c5','очамчира очамчире ochamchire'],
 ['tkuarchal','Ткуарчал',42.840,41.680,'#aab0cb','ткварчели ткварчал tkuarchal tqvarcheli tkvarcheli'],
 ['gal','Гал',42.627,41.738,'#a5b877','гали галь gali'],
 ['bzypta','Бзыпта',43.233,40.377,'#93bbaa','бзыбь бзипи бзып bzipi bzybta'],
 ['tsandrypsh','Цандрыпш',43.381,40.079,'#dfb7a4','цандрипш гантиади tsandripsh gantiadi'],
 ['mysra','Мысра',43.159,40.479,'#8ab4a1','мюссера мюсера мюсра miusera'],
 ['gulrypsh','Гулрыпш',42.931,41.103,'#baaa83','гульрыпш гульрипш гулрипш gulripshi'],
 ['dranda','Дранда',42.872,41.153,'#d6a081','dranda'],
 ['lykhny','Лыхны',43.147,40.615,'#abc284','likhni lykhny'],
 ['kyndyg','Кындыг',42.810,41.317,'#9ac0b3','киндыг киндги киндгы kyndyg kindghi'],
].map(([id,name,lat,lon,color,aliases],i)=>({id,name,lat,lon,color,aliases,urban:i<8}));

/* Original panoramic illustrations. All measurements use the same 420 × 64 viewBox. */
const fill=(d,alpha)=>`<path d="${d}" fill="currentColor" opacity="${alpha}"/>`;
const ink=(d,alpha='.56',weight='1')=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round" opacity="${alpha}"/>`;
const ridge=(d,alpha)=>fill(d+'V64H0Z',alpha);
const horizon=(id,back,front,details)=>{
 const tint='wx-fade-'+id;
 return `<defs><linearGradient id="${tint}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".01"/><stop offset="1" stop-color="currentColor" stop-opacity=".11"/></linearGradient></defs>`+
 ridge(back,'.10')+ridge(front,'.19')+ink(front,'.32','.75')+details+
 `<path d="M0 49H420V64H0Z" fill="url(#${tint})"/>`;
};
const ripples=(y)=>ink(`M8 ${y}h57m10 0h27m24 3h52m14 4h79m16-6h32m8 4h61m16-6h39m-398 10h54m109-2h30`,'.30','.72');
const grove=(points)=>points.map(([x,y,s])=>`<g transform="translate(${x} ${y}) scale(${s})">`+
 fill('M0 1Q4 8 8 11L5 11Q8 15 12 18L8 18L15 25Q8 26 1 25Q-8 26-15 25L-8 18H-12Q-8 15-5 11H-8Q-3 6 0 1Z','.27')+
 ink('M0 19v13m-10-7h20','.56','.9')+'</g>').join('');
const arches=(start,count,pitch,y)=>Array.from({length:count},(_,i)=>`M${start+i*pitch} ${y}v-7a${(pitch-4)/2} ${(pitch-4)/2} 0 0 1 ${pitch-4} 0v7`).join('');
const sand=()=>ink('M0 57q75-3 123-1t88 0m30 5h58m11-6h75m3 6h27','.29','.76');
export const scenery={
 sukhum:horizon('sukhum',
 'M0 33C43 26 65 14 96 19s47 14 81 12c47-3 65-20 102-22s72 19 141-3',
 'M0 46c31-3 46-8 81-6s58 9 103 7c57-3 70-14 101-12 25 1 42 10 69 8l66-8',
 fill('M221 54V45l11-3 14 3 31-1 31-5 41 1 10-6 11 2 8-6 9 6 16 1 17-7v24Z','.14')+
 ink('M195 53h225m-71-7v-7h13v7m5 0v-9l9-5 10 5v8m11 0v-6h9m-4 12h12m-178 1h96','.62')+ripples(55)),
 gagra:horizon('gagra',
 'M0 43c68-2 91-15 147-14l60-11 30 3 35-10 42 5 35-13 29 7 42-8',
 'M0 48l56-5 28-6 28 5 36-12 42 6 43-14 45 10 45-14 31 6 66-10',
 fill('M195 55V41h13V29h25v8h111v-8h25v12h14v14Z','.18')+
 ink('M191 55h197m-188 0V40h11V30h23v8h109v-8h23v10h12v15m-147-13h115m-127 0v5m141-5v5'+arches(236,7,15,55),'.8')+ripples(57)),
 pitsunda:horizon('pitsunda',
 'M0 35q81-23 158-5t159-5l103-17',
 'M0 46q74-8 135-2t98 1c60 0 87-16 187-11',
 grove([[204,26,.69],[229,19,.88],[257,15,1.02],[285,20,.8],[314,10,1.17],[343,17,.91],[371,7,1.19],[396,14,1.12],[416,20,.95]])+
 ink('M104 53q56-7 106-6 34 1 65-6m-55 16 71-6m20 2 84-7','.42')+ripples(56)),
 gudauta:horizon('gudauta',
 'M0 40l57-5 23-8 34 2 34-11 22 3 41-11 24 7 25-11 31 10 28-7 25 11 28-8 48 13',
 'M0 47q46-5 82-11t70 2q41 6 73 1t82-6q56 0 113 1',
 ink('M224 19l15 4 21-9 18 6m-21-3 4 7 7-5m32-3 17-3 18 7','.46','.75')+
 ink('M0 50q94-6 182 0t238-4m-245 9h111m45 3h62m-331 2h39','.53')+ripples(57)),
 afon:horizon('afon',
 'M0 48l51-13 47 6 30-9 48 5 36-14 27 4 32-11 39 5 42-14 29 8 39-14',
 'M0 54q64-14 111-9t83-8q41-11 69-8t80 5q44 3 77-12',
 fill('M223 54V36h12v-8q7-10 14 0v8h19v-9q5-6 10 0v9h11V22q12-17 24 0v14h11v-9q5-6 10 0v9h18v-8q7-10 14 0v8h11v18Z','.2')+
 ink('M220 54h161m-145-1V36h14v-8q7-10 14 0v8h12v-8q5-7 10 0v8h13V23q10-18 20 0v13h12v-8q5-7 10 0v8h11v-8q7-10 14 0v8h12v17m-69-41V7m-4 3h8m-57 11v-3m103 3v-3M304 53V43h10v10m-67-11h8m94 0h8','.75')+sand()),
 ochamchyra:horizon('ochamchyra',
 'M0 40q59-6 115-4t123 1q119-8 182 1',
 'M0 45q76-10 144 0t140 1q67-7 136-5',
 ink('M197 53h205m-122-3v-8h108m-101 0v10m20-10v10m21-10v10m21-10v10m21-10v10m17-9V29m-5 0h10m-10 3h10m-7-4 2-5 2 5','.70')+
 fill('M384 36h7l5-2-5-2h-7Z','.25')+ripples(56)),
 tkuarchal:horizon('tkuarchal',
 'M0 15l49-7 58 14 36 14 54 10 39-27 46-8 38 6 43-11 57 11',
 'M0 28l39-9 51 10 42 17 45 9 41-9 36-23 29 6 49-15 31 9 57-2',
 ink('M112 49h185m-176 0v12m167-12v12m-145-3q17-17 34 0m7 0q17-17 34 0m7 0q17-17 34 0m-148-12h186','.77')+
 ink('M120 63q44-8 80-3t69 0l32-8m-117 11q32-2 57 1M275 34v-5h12v3m6-2v-9h9v7m7-1v-11h7v9','.48')+
 fill('M320 29v-9h12v-5h4v5h17v9Z','.21')),
 gal:horizon('gal',
 'M0 36q54-9 119 0t122 1q74-7 179-2',
 'M0 47q91-14 165-3t147-2q58-7 108 0',
 fill('M250 47v-9l13-9 13 9v9Zm54-1v-10l12-8 13 8v10Zm43-1v-8l10-7 12 7v8Z','.21')+
 ink('M250 47v-9l13-9 13 9v9m28-1v-10l12-8 13 8v10m19-1v-8l9-7 12 7v8M0 56q63-12 150-8m-80 15 118-14m-26 15 76-13m9 13 61-14m11 14 80-16','.54')+
 ink('M390 43V24m0 11q-13-2-12-8 5-9 12-7 11-5 14 4-1 8-14 11','.61')),
 bzypta:horizon('bzypta',
 'M0 18l52 5 42 13 56 7 49-17 43-9 52 2 44-13 35 8 47-4',
 'M0 28l52 5 40 13 67 9 47-11 43-18 34 5 44-17 40 13 53-6',
 fill('M287 41v-9h9v-9h6v-6h7v6h6v11h20v7Z','.27')+
 ink('M284 41h55m-43-1V23h6v-6h7v6h6v11h19v6m-31-11v4m-171 29q30-13 63-9t54-9m-78 20q24-4 46-3t58-14','.68')),
 tsandrypsh:horizon('tsandrypsh',
 'M0 35q101-7 190 2l35-11 24 5 23-11 39 4 39-16 36 9 34-12',
 'M0 47q84-8 172-4l47-5 32-13 36 1 26 10 28-18 33 4 46-10',
 fill('M228 49l23-24 36 1 27 10 27-18 33 4 46-10v36Z','.24')+
 ink('m256 29 9 10 16 3m-11-14 11 8 18 2m42-10 11 10 16 3m-1-15 13 8 23-3m-18-6 18-5m-173 34h190','.47')+ripples(55)),
 mysra:horizon('mysra',
 'M0 43c86-4 133-24 207-20s133 14 213-20',
 'M0 52q73-1 156-16t155-3q50 5 109-17',
 grove([[177,21,.57],[200,20,.66],[222,16,.77],[245,13,.82],[270,15,.82],[295,18,.78],[320,16,.79],[345,12,.9],[372,7,.91],[400,4,1.05]])+
 ink('M0 57q71 1 124-10 70-14 111-7t67-1q78-10 118-18m-403 41h75m18-6h47','.48')),
 gulrypsh:horizon('gulrypsh',
 'M0 46l57-3 55-10 54 4 43-13 43 4 48-13 51 3 69-12',
 'M0 50q110-1 180-17 68-14 116-9t124-10',
 ink('M0 54q67-1 124-8m-53 16q86-16 171-20t178-15m-230 36q88-13 153-17l77-12m-82 29 82-14','.43')+
 fill('M254 41V30l14-8 15 8v11Zm45-6V24l11-7 13 7v11Zm43-6v-8l11-7 11 7v8Z','.22')+
 ink('M254 41V30l14-8 15 8v11m-22-8h3m10 0h3m22 2V24l11-7 13 7v11m19-6v-8l11-7 11 7v8','.61')),
 dranda:horizon('dranda',
 'M0 41q49-9 115-5t114-4q76-11 191-5',
 'M0 49q58-12 128-3t103-5q51-9 92-4t97-10',
 fill('M225 50V36h18v-7h17v-7q11-16 22 0v7h17v7h17v14Z','.25')+
 ink('M222 50h98m-95-1V36h18v-7h17v-7q11-16 22 0v7h17v7h17v13m-44-34V8m-4 3h8m-13 13v4m9-4v4m9-4v4m-15 21V38q5-6 10 0v11m-33-8v4m56-4v4','.71')+
 ink('M0 56q86-11 152-2t125 3q81-11 143-6m-400 11q80-10 132-2t104 1','.45')),
 lykhny:horizon('lykhny',
 'M0 41l57-5 37-6 47 3 41-11 45 8 63-14 28 7 44-8 58 9',
 'M0 49q73-6 110-5t102-5q93-10 208 4',
 fill('M235 52V38l12-7 8 4v-6q8-13 16 0v5l13 7v11Zm83 1V30q-20-2-19-11 5-9 19-9 8-4 19 3 11 9-19 17v23Z','.22')+
 ink('M235 51V38l12-7 8 4v-6q8-13 16 0v5l13 7v10m-22-32v-7m-3 3h6m-18 36v-8h5m66 9V24m0 6q-20-2-19-11 5-9 19-9 8-4 19 3 11 9-19 17','.66')+sand()),
 kyndyg:horizon('kyndyg',
 'M0 42q62-10 141-3t124-4q65-8 155-8',
 'M0 48q70-7 128 0t105-2q89-10 187-8',
 fill('M165 55q31-11 91-11t93 7q-37 10-92 10t-92-6Z','.18')+
 ink('M165 54q31-10 91-10t93 7m-164 6q33 6 79 4t67-6m-97-16q-8-5 0-10t0-11m21 21q-7-5 0-10t0-15m23 24q-7-5 0-10t0-12m17 22q-5-4 0-8','.68')+sand()),
};
