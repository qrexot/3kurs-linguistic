// Original, small-scale vector landscapes drawn for the weather card.
// The architectural silhouettes are stylized, not measured reconstructions.
const ink=(d,color,alpha=1,width=1)=>`<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill=(d,color,alpha=1)=>`<path d="${d}" fill="${color}" fill-opacity="${alpha}"/>`;
const grad=(id,stops,sideways=false)=>`<linearGradient id="${id}" x1="0" y1="0" x2="${sideways?1:0}" y2="${sideways?0:1}">${stops.map(([at,c,a=1])=>`<stop offset="${at}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const sheen=(id,color)=>`<radialGradient id="${id}" cx=".76" cy=".65" r=".64" gradientTransform="translate(0 .18) scale(1 .72)"><stop stop-color="${color}" stop-opacity=".43"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const tinted=(id,defs,art)=>`<defs>${defs}${grad(id+'-fade',[[0,'#fff',0],[.19,'#fff',.2],[(id==='agwx-s'||id==='agwx-gu') ? .64 : .46,'#fff',.94],[1,'#fff',1]])}<mask id="${id}-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="185"><rect width="720" height="185" fill="url(#${id}-fade)"/></mask></defs><g mask="url(#${id}-mask)">${art}</g>`;
const mist=(d,color,alpha=.25)=>ink(d,color,alpha,1.4);
const cypress=(x,y,s,color)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0c3 10 6 25 7 40 1 14 2 23-1 29-4 5-9 5-12 0-3-6-2-16-1-29C-6 25-3 10 0 0Z" fill="${color}"/><path d="M0 38v43" stroke="${color}" stroke-width="2"/></g>`;
const pine=(x,y,s,color)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0L-5 11L-2 10L-10 20L-6 19L-14 27L-8 26L-16 35L-2 33L-1 41H2L2 34L16 35L9 27L13 28L6 19L10 21L3 10L6 12Z" fill="${color}"/></g>`;
const palm=(x,y,s,angle=0)=>`<g transform="translate(${x} ${y}) scale(${s}) rotate(${angle})"><path d="M-3 2C-2 21-9 51-9 65h6C-1 47 3 20 3 2Z" fill="#796c53"/><path d="M0 1C-10-16-25-19-38-11c14-3 25 0 35 13-16-9-30-7-41 2 14-4 28-5 43-1-17 3-26 11-28 22C-20 15-12 10 0 4-4 14-3 26 2 34 1 22 1 13 3 4c8 10 15 17 19 23 0-10-5-18-16-24 13 2 25 3 38 10C33 0 20-5 5 1c12-12 23-20 40-19-16-6-29 0-42 17C2-12-3-23-11-28-7-16-4-7 0 1Z" fill="#515e4b"/><path d="M0 1c14-10 24-15 36-16M0 1C-16-12-25-14-34-12M1 1c11 3 22 6 34 11" fill="none" stroke="#83947b" stroke-opacity=".56" stroke-width="1.2" stroke-linecap="round"/></g>`;

const repeatArt=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const disc=(x,y,r,c,a=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${a}"/>`;
const sunset=(id,x,y,c)=>`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="159"><stop stop-color="${c}"/><stop offset=".42" stop-color="${c}" stop-opacity=".41"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><rect width="720" height="185" fill="url(#${id})"/>`;
const ripple=(x,y,w,c,n)=>ink(repeatArt(n,i=>`M${Math.round(x-w*.5+Math.sin(i*5)*w*.38)} ${y+i*4}h${Math.round(w*(.72+.28*Math.cos(i*3)))}`),c,.62,1.6);
const fronds=(x,y,k,lean)=>`<g transform="translate(${x} ${y}) scale(${k}) rotate(${lean})">`+
 fill('M-4 1Q-2-44 9-87L12-86Q3-44 4 1Z','#192e31')+
 ink('M3-5Q2-40 11-82','#ae7954',.6,1.5)+
 '<g transform="translate(10 -85)">'+[-32,3,37,72,-45,0,32,63].map((angle,i)=>
 `<g transform="scale(${i<4?1:-1} 1) rotate(${angle}) scale(${i%4===3?.65:.94} 1.12)">`+
 fill('M0 0Q24-31 48 6Q38-7 33-8L36-5L28-9L30-5L23-8L24-4L19-7L18-3L14-5L13-2L9-3Z',i%2?'#193739':'#244244')+
 ink('M1-1Q21-19 43-7','#88a185',.44,1)+'</g>').join('')+'</g></g>';
const lamp=(x,y)=>disc(x,y,9,'#ffae49',.23)+disc(x,y,3,'#fff1b5');
const grove=(x,y,n,dx,k)=>repeatArt(n,i=>{
 const size=k*(.64+.36*Math.cos(i*4)**2);
 return pine(x+i*dx,y-size*40,size,i%2?'#193e3d':'#24524a');
});
const swifts=(x,y)=>ink(`M${x} ${y}q7-4 12 2q3-7 10-7m9 10q5-3 9 2q2-5 8-5`,'#342d3a',.82,2);
const sail=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">`+
 fill('M-23 0H23L14 7H-15Z','#233743')+fill('M0-40V-4H-20Z','#ffe6b4')+
 fill('M4-32V-4H19Z','#d47851')+ink('M1-42V0M-20 1H19','#fff3d7',.87,1.6)+ripple(0,10,24,'#dbb088',3)+'</g>';
const pathLights=(points)=>points.map(([x,y,h])=>ink(`M${x} ${y}v-${h}`,'#223433',1,2.7)+lamp(x,y-h)).join('');
const glade=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">`+
 fill('M-3 0L-1-25L-13-39L1-30L16-43L4-25L4 0Z','#4e4030')+
 fill('M-34-36Q-45-53-23-55Q-12-72 7-62Q27-66 30-51Q49-36 22-31Q10-23-4-32Q-21-26-34-36Z','#1b423b')+
 fill('M-36-41Q-40-54-21-54Q-8-71 7-62Q21-65 26-54Q12-58 4-49Q-4-55-13-48Q-26-50-36-41Z','#638361')+
 ink('M-31-48q6-6 14-4q8-10 17-8','#c8bf79',.7,2)+'</g>';
const windows=(x,y,n,dx,dy=0)=>repeatArt(n,i=>fill(`M${x+i*dx} ${y+i*dy}v-7a3 3 0 0 1 6 0v7Z`,i%3?'#503a35':'#ffdb88'));
const surf=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">`+
 ink('M0 0q19-4 39-1t36-1m5 1l11-1M12 5q8-2 28-1m14 0h9','#c4eee6',.72,1.8)+'</g>';

// A continuous parapet and three vaulted spans seated in the gorge.
const tkuarchal=tinted('agwx-t',
 grad('tk-sky',[[0,'#635d7d'],[1,'#ffc18b']])+
 grad('tk-stone',[[0,'#f2ce99'],[.36,'#b38a69'],[1,'#605451']])+
 grad('tk-water',[[0,'#a3d6cb'],[1,'#267586']]),
 fill('M0 0H720V185H0Z','url(#tk-sky)')+
 sunset('tk-glow',464,84,'#fcb67e')+
 fill('M0 85L133 48L186 76L282 39L383 90L431 64L451 74L502 49L562 86L624 54L720 97V185H0Z','#635d76')+
 fill('M405 78L431 64L451 74L502 49L544 75L508 63L517 76L498 62L480 77L483 68L452 81L428 71Z','#e9c8b6')+
 fill('M0 69Q143 43 292 90T478 103Q535 82 592 87L720 45V185H0Z','#425a68')+
 fill('M0 83Q101 67 207 107T432 131Q499 119 548 129L720 90V185H0Z','#2b4b50')+
 fill('M487 133Q583 142 500 158Q443 171 493 185H340Q372 166 463 155Q550 141 487 133Z','url(#tk-water)')+
 ink('M395 182Q421 173 483 162M453 169l30-5m-6-8q56-10 44-15','#d0eee0',.81,2)+
 grove(246,124,9,14,.83)+grove(607,115,8,15,.95)+
 fill('M0 129Q123 93 224 125Q331 115 368 136L409 158L340 185H0ZM594 151L664 97L720 90V185H514Z','#1b363a')+
 '<g transform="rotate(-4 490 100)">'+
 [326,438,550].map(x=>`<g transform="translate(${x} 0)">`+
 fill('M0 102H112V158H98V150A40 37 0 0 0 18 150V158H0Z','#413b3c')+
 fill('M0 96H112V155H105V148A49 43 0 0 0 7 148V155H0Z','url(#tk-stone)')+
 ink('M3 149A53 48 0 0 1 109 149M0 100H112','#ffdfad',.9,2)+
 ink('M56 101v5M24 111l4 4m56 0 4-4M9 130l5 2m84 0 5-2','#84634b',.87,1.7)+'</g>').join('')+
 [438,550].map(x=>fill(`M${x-7} 136h14l3 26h-20Z`,'#98765d')+ink(`M${x-8} 136h16m-17 21h18`,'#e1b687',.85,3)).join('')+
 fill('M319 91H669V97H319Z','#625458')+
 ink('M319 91H669M319 85H669','#ffe1b0',1,2)+
 ink(repeatArt(30,i=>'M'+(319+i*12)+' 85v6'),'#cda67b',1,2)+
 [330,438,550,657].map(x=>ink(`M${x} 91V74`,'#463d42',1,2)+lamp(x,73)).join('')+'</g>'+
 fill('M0 154Q215 134 280 111L326 99L354 133L395 149L450 153L465 162L419 169L327 185H0ZM720 77L658 78L634 132L596 150L559 145L531 151L523 162L492 185H720Z','#152d32')+
 fill('M395 165L424 155L451 155L463 161L432 167Z M521 161L539 150L565 149L595 161Z','#1a3235')+
 ink('M311 117l30 22 36 12M649 123l-17 20-44 17M553 174l26-9','#69877a',.72,2)+
 grove(204,139,8,15,1.12)+grove(649,130,5,16,1.4)
);

const promenadeWing=flip=>`<g transform="translate(525 0) scale(${flip} 1)">`+
 fill('M24 145V93H135V145H125V121Q115 99 105 121V145H99V121Q89 99 79 121V145H73V121Q63 99 53 121V145H47V113Q38 90 30 113V145Z','url(#su-marble)')+
 fill('M48 94H138V102H48Z M20 86H53V95H20Z','#efd3aa')+
 fill('M21 95H53L48 99H24ZM52 102H138L134 106H52Z','#996a52')+
 ink('M20 86H53M54 94H138M23 91H50M55 99H136','#fff1c7',1,2)+
 [27,50,76,102,129].map((x,i)=>ink(`M${x-2} 117v26m-2-26h8m-8 25h8`,'#fff0cc',.91,2)+
 (i<2?disc(x,82,3.5,'#ffe4ae'):disc(x,90,2.8,'#ffe4ae'))).join('')+
 ink('M23 145H136M19 149H140','#f1cf9d',1,3)+'</g>';
const panoramaHeight='<style>@container forecast (min-width:410px) and (max-width:543.99px){.local-weather[data-illustrated=true] .wx-horizon{height:25cqi}}</style>';
const coast=tinted('agwx-s',
 grad('su-marble',[[0,'#fff0ce'],[.55,'#eed0a3'],[1,'#ae8069']])+
 grad('su-bay',[[0,'#938584'],[.24,'#526879'],[1,'#19374a']])+
 grad('su-sky',[[0,'#34354b'],[.65,'#bf7270'],[1,'#ebad79']]),
 fill('M0 0H720V185H0Z','url(#su-sky)',.64)+sunset('su-light',332,116,'#ff9d52')+
 fill('M0 88Q73 40 134 75Q190 53 234 77T328 110Q412 71 480 91Q612 29 720 64V128H0Z','#4c5062',.58)+
 disc(332,111,16,'#ffe3a2')+
 fill('M0 89Q124 80 214 113L293 124H361Q417 104 495 116Q612 59 720 76V138H0Z','#303e4e')+
 fill('M0 124H720V185H0Z','url(#su-bay)')+
 ripple(332,127,39,'#ffc485',14)+ripple(333,126,15,'#ffe8b0',8)+
 ripple(207,135,57,'#8ca6af',5)+ripple(430,158,18,'#daa574',7)+ripple(621,157,25,'#daa574',7)+
 fill('M245 144H285L277 150H254Z M266 112V141H245Z','#192f40')+
 fill('M269 120L282 141H269Z','#f2ca95')+
 ink('M266 111V144M244 152H279','#ffc794',.8,1.4)+
 fill('M369 145H720V165L371 154Z','#203039')+
 promenadeWing(1)+promenadeWing(-1)+
 fill('M477 144H573L590 158H460Z','#976e5b')+
 repeatArt(4,i=>ink(`M${477-i*5} ${145+i*4}h${96+i*10}`,'#ffdaa5',.91,2))+
 [390,660].map(x=>ink(`M${x} 148V113`,'#202931',1,3)+disc(x,111,10,'#ffc16b',.24)+disc(x,111,4,'#fff0b5')).join('')+
 fronds(371,151,.64,-17)+fronds(685,157,.78,-14)+fronds(712,159,.51,-22)+
 fill('M720 160Q681 157 658 168Q636 170 604 185H720Z','#142e33')+
 ink('M301 81q6-4 11 2q2-6 9-6m32 14q4-3 8 1q2-5 7-5','#372f40',.9,2)
);

const gal=tinted('agwx-g',
 grad('agwx-g-sky',[[0,'#a49269'],[1,'#4d5948']])+
 grad('agwx-g-land',[[0,'#7c8261'],[1,'#3b453b']])+
 grad('agwx-g-house',[[0,'#c9b48b'],[1,'#767961']])+
 grad('agwx-g-near',[[0,'#515940'],[1,'#30392f']])+
 sheen('agwx-g-light','#d1b67b'),
 sunset('gal-haze',437,96,'#f6ad62')+
 `<rect width="720" height="185" fill="url(#agwx-g-light)"/>`+
 fill('M0 83c93 4 133-13 224-21 81-8 149 10 218 6 64-4 122-25 278-26v143H0Z','url(#agwx-g-sky)',.48)+
 mist('M8 87c84-6 171-20 263-12 75 6 166 3 235-2m-248-10c87 7 178 12 248-2 76-15 128-14 212-16','#cfbd8e',.43)+
 fill('M0 114c133-9 206-21 311-17 90 2 147-11 206-10 67 1 154 5 203 0v98H0Z','url(#agwx-g-land)',.94)+
 fill('M0 149c78-15 140-15 240-11 77 2 166-11 248-11 89-1 159 9 232 4v54H0Z','url(#agwx-g-near)')+
 mist('M0 127c91-5 174-14 250-9 95 5 159-6 246-7m-490 28c120-10 214-11 278-2m-240 13c86-9 155-9 245-1','#b2ad82',.30)+
 // Low station façade with recessed colonnade; no lettering or simulated photograph.
 fill('M358 94 624 85 652 95l-3 34-291 15Z','#333e35')+
 fill('M344 89 627 77l31 13-1 9-312 13Z','url(#agwx-g-house)')+
 fill('M345 105 657 93v6l-312 13Z','#92896b')+
 ink('M344 88 627 76l31 13m-313 15 312-12m-312 20 312-13','#e1c89b',.86,1.55)+
 fill('M358 139 650 124v7l-292 17z','#a49c78',.62)+
 [ [360,111,143],[387,109,141],[416,108,140],[446,106,137],[478,105,136],[510,103,134],[542,102,132],[575,100,130],[607,99,128],[641,97,127] ].map(([x,y,h])=>`
  <path d="M${x} ${y}h6v${h-y}h-6Z" fill="url(#agwx-g-house)"/><path d="M${x-2} ${h}h10M${x-1} ${y+1}h9" stroke="#e0c99f" stroke-width="1" stroke-opacity=".69"/>
 `).join('')+
 ink('M367 129 647 116m-289 32 293-16m-285 22 280-17','#c6b78a',.43,1.2)+
 windows(371,128,9,32,-1.5)+
 fill('M457 96L496 67L534 93Z','#b96044')+
 ink('M455 96L496 67L535 93M459 97L533 94','#ffdfac',1,3)+
 disc(496,86,8,'#ffdb97')+ink('M496 80v6l4 2','#394341',1,2)+
 fronds(665,156,.78,-8)+glade(293,156,.81)+
 pathLights([[341,153,29],[624,142,27]])+
 
 mist('M199 185c134-11 294-24 510-23M257 185c121-9 269-17 439-16m-647-5c80-3 137-4 190-1m-98 12 60-2','#b6aa79',.51)+
  ink('M171 185L720 147M334 185L720 156','#c3a678',.94,3)+
 repeatArt(12,i=>ink(`M${369+i*29} ${178-i*1.9}l13 6`,'#594937',1,3))
);
// Gudauta: original vector architecture study; reference: Maxim Grachev, Gudauta1.jpg,
// Wikimedia Commons, CC BY-SA 2.5, https://commons.wikimedia.org/wiki/File:Gudauta1.jpg
const gudauta=tinted('agwx-gu',
 grad('gu-water',[[0,'#93c7bd'],[.32,'#448e91'],[1,'#19425a']])+
 grad('gu-ridge',[[0,'#8195aa'],[1,'#344e69']])+
 grad('gu-sand',[[0,'#eed5a3'],[1,'#937c66']]),
 sunset('gu-air',462,116,'#ffcf93')+
 fill('M0 98Q95 54 129 59T224 93Q300 53 366 91L414 61L441 74L486 43L523 73L546 63L606 93L685 52L720 73V129H0Z','#708895',.65)+
 fill('M125 121L257 91L319 104L383 82L400 87L452 62L467 73L504 52L528 73L541 69L589 103L651 82L720 96V129Z','url(#gu-ridge)')+
 fill('M352 94L383 82L400 87L452 62L467 73L504 52L528 73L541 69L570 90L536 77L543 85L521 75L505 62L517 83L499 70L473 89L483 74L464 80L452 68L447 81L440 75L402 93L381 87Z','#e4e7db')+
 fill('M0 110Q155 81 301 116Q346 93 389 101T493 97Q532 87 579 106L720 79V128H0Z','#345961')+
 fill('M0 123H720V185H0Z','url(#gu-water)')+
 ink('M8 127h96m47 0h118m-166 9h87m-35 15h64m-166 14h63m89 9h49M370 137h64m-19 22h13','#a5cfca',.42,1.4)+
 ripple(338,128,62,'#abd2c5',6)+ripple(394,161,34,'#6ab0b3',5)+
 fill('M379 124Q459 118 491 114Q562 88 648 108L720 88V185H606Q685 146 613 137Q532 127 379 124Z','#254a47')+
 [[507,107,23],[544,102,32],[589,106,21]].map(([x,y,w])=>
 fill(`M${x} ${y}h${w}v13h-${w}Z`,'#efcb95')+
 fill(`M${x-4} ${y}l9-8h${w-10}l9 8Z`,'#a4543d')+
 ink(`M${x+6} ${y+4}v5m7-5v5`,'#3e5352',1,3)).join('')+
 [498,538,582,625,638].map((x,i)=>cypress(x,i%2?78:90,i%2?.55:.4,'#173a39')).join('')+
 fill('M407 124Q686 126 720 145V185H521Q765 135 407 124Z','url(#gu-sand)')+
 ink('M430 126C641 130 717 146 507 185M562 134Q694 150 486 182','#e2efe0',.84,2)+
 fill('M431 146L720 157V167L431 150Z','#422f2a')+
 ink('M432 145L720 156','#f5bd82',1,3)+
 [438,464,497,539,591,654].map((x,i)=>ink(`M${x} ${138+i*1.5}v${[20,24,28,29,24,26][i]}`,'#382f2d',1,4+i*.6)+ink(`M${x-2} ${138+i*1.5}h5`,'#f4cf95',1,2)).join('')+
 fill('M288 155Q314 161 342 154L331 165H300Z','#6a342c')+
 ink('M288 155Q314 161 342 154M308 152L324 162','#ffcd8d',1,3)+ripple(315,168,22,'#c4946c',3)+
 fill('M689 185Q711 135 662 93L667 90L698 119L693 79L699 78L707 129L720 108V185Z','#182f31')+
 fill('M720 62Q702 46 680 61Q639 53 618 79Q595 84 606 93Q626 100 650 91Q667 102 682 92Q698 104 720 94Z','#183f3b')+
 ink('M608 89Q631 81 647 85M632 74Q660 63 679 69M679 86Q701 76 716 83','#618167',.68,3)
);

const ochamchyra=tinted('agwx-oc',
 grad('agwx-oc-sea',[[0,'#6a959b'],[1,'#25434c']])+
 grad('agwx-oc-cloud',[[0,'#afbec1'],[1,'#49616b']])+
 grad('agwx-oc-stone',[[0,'#a9a891'],[1,'#4d615c']])+
 grad('agwx-oc-woods',[[0,'#61776b'],[1,'#314640']])+
 sheen('agwx-oc-glow','#83b8b9'),
 sunset('ochamchyra-haze',359,96,'#fda87f')+
 `<rect width="720" height="185" fill="url(#agwx-oc-glow)"/>`+
 fill('M0 53c94-17 173-21 234-13 58 7 106 22 186 13 54-7 165-7 300-21v53H0Z','url(#agwx-oc-cloud)',.30)+
 mist('M75 52c73-9 133-1 191 4m116-5c92-6 175-6 256-19m-367 32c76 3 152-3 245-13','#bbc9c6',.27)+
 fill('M0 78c163 4 300 5 459 1 96-2 181-2 261-3v109H0Z','url(#agwx-oc-sea)',.96)+
 ink('M0 81c149 4 298 5 468 1l252-3','#add0cc',.46,1.25)+
 mist('M11 96c104-9 173 3 248-4s158-6 227-4m-444 19c80-6 134 1 192-5m-92 16c92-8 158-5 219-16m-266 30c84-7 173-5 247-16m-92 17 65-9m-314 22c73-7 150-14 211-13m-169 24c76-11 132-13 201-16m-200 30c74-15 136-17 216-20','#cae0d6',.46)+
 fill('M720 71c-69 0-136 10-186 28-64 23-117 58-191 86h377Z','#788483',.78)+
 fill('M720 76c-74-1-135 13-180 35-57 29-101 63-157 74h337Z','url(#agwx-oc-stone)',.92)+
 // The seawall recedes toward the tree-lined shore; layered swell stays open to the left.
 ink('M342 185c76-30 130-66 194-90 45-17 113-26 184-25m-343 113c53-18 106-56 163-79 49-20 112-29 180-28','#d0c8aa',.83,1.55)+
 ink('M393 185c47-19 91-53 156-78 51-20 101-27 171-25m-271 103c43-29 86-53 138-65m-72 65c36-25 87-44 131-54','#d4c7a9',.36,1.25)+
 ink('M411 169l16 2m5-15 20 3m1-18 21 5m1-19 24 3m11-19 22 6m8-15 26 4m13-16 26 3m13-10 25 3','#617571',.9,1.1)+
 fill('M720 64c-24-7-50-9-76-3-27-6-50 0-72 6 18-4 44 1 63 5 27-6 55-8 85-5v118h-143c28-29 53-45 85-54 10-5 13-20 19-34 14-10 20-9 39-14Z','url(#agwx-oc-woods)',.93)+
 sail(312,122,.85)+sail(211,99,.42)+
 [pine(627,56,.88,'#49625a'),pine(646,47,1.03,'#486158'),pine(663,48,1.12,'#536c63'),pine(682,36,1.43,'#48645b'),pine(711,31,1.57,'#405950')].join('')+
 ink('M526 101v-15m32 1v-13m32 4V67m33 6v-9M525 85c36-18 66-22 99-23','#e0d0ae',.70,1.1)+
 mist('M273 171c62-16 102-45 183-63m-96 38c45-25 63-35 101-44','#d8e4d9',.51)+
  fronds(668,112,.48,-17)+fronds(700,112,.51,-9)+
 pathLights([[615,92,19],[575,104,27],[518,129,37],[447,167,58]])+
 ink('M508 185Q574 123 720 102M546 185Q609 132 720 116','#f1cb95',.72,2.5)+
 surf(105,142,1.44)+surf(300,155,.77)+swifts(386,64)
);

const afon=tinted('agwx-af',
 grad('agwx-af-back',[[0,'#909a75'],[1,'#364a40']])+
 grad('agwx-af-green',[[0,'#6f805f'],[1,'#273c35']])+
 grad('agwx-af-stone',[[0,'#ffe0ac'],[1,'#857d64']])+
 grad('agwx-af-gilt',[[0,'#fff09f'],[.47,'#c79354'],[1,'#be6a29']])+
 sheen('agwx-af-glow','#d4ac7a'),
 sunset('afon-haze',503,96,'#ffbe70')+
 `<rect width="720" height="185" fill="url(#agwx-af-glow)"/>`+
 fill('M0 84c56-11 86-29 136-33 28-2 47 10 74 7 41-5 71-39 106-41 32-3 54 13 80 27 39 19 99 21 139 4 55-17 104-24 185-22v159H0Z','url(#agwx-af-back)',.57)+
 mist('M0 82c77 3 115-23 180-14 73 12 109-37 163-36 67 2 102 35 182 23 64-13 114-24 195-20','#bcbd98',.41)+
 fill('M0 112c51-13 112-12 156-4 86 16 133 5 196-9 52-12 93-10 137-17 44-8 69-29 111-30 37-1 82 10 120 2v131H0Z','url(#agwx-af-green)',.82)+
 fill('M0 132c111-17 204 0 275-3 75-2 100-25 156-27 85-6 158 2 289-27v110H0Z','#3e5543',.83)+
 '<g transform="translate(117 44) scale(.77)">'+
 [cypress(353,55,1.20,'#3c5143'),cypress(379,72,.91,'#4a624c'),cypress(650,44,1.48,'#445c49'),cypress(676,60,1.23,'#50664e'),cypress(707,65,.98,'#4c614a')].join('')+
 // Rounded domes and the taller, tiered bell tower above the monastery roofline.
 fill('M384 125 417 113 461 114l22-10h46l22 7 37-7 44 14 2 29-250 2Z','url(#agwx-af-stone)')+
 fill('M400 119l31-16 35 4 22-14 42 5 23 7 41-10 40 17-2 7-41-12-36 12-26-8-41-4-18 10-38-1-24 10Z','#b9633b')+
 [ [459,82,22,1],[513,75,28,1],[553,94,14,1] ].map(([x,y,w])=>`
  <path d="M${x-w*.63} ${y}h${w*1.26}v30h-${w*1.26}Z" fill="url(#agwx-af-stone)"/>
  <path d="M${x-w} ${y}c${w*.13} -${w*.39} ${w*.68} -${w*.52} ${w} -${w*.92}c${w*.29} ${w*.39} ${w*.82} ${w*.52} ${w} ${w*.92}Z" fill="url(#agwx-af-gilt)"/>
  <path d="M${x} ${y-w*.92}v-9m-4 4h8M${x-w} ${y}h${w*2}m-${w*.68} 4h-${w*.64}" fill="none" stroke="#e5c68f" stroke-opacity=".84" stroke-width="1.2"/>
  <path d="M${x-6} ${y+15}v7m12-7v7" fill="none" stroke="#626b57" stroke-width="2.8" stroke-linecap="round"/>
 `).join('')+
 fill('M575 120V76h5V63h3V49h6V41h19v8h6v14h4v13h5v44Z','url(#agwx-af-stone)')+
 fill('M580 41c2-10 11-15 18-23 8 8 17 13 19 23Z','url(#agwx-af-gilt)')+
 ink('M598 18V7m-5 5h10m-25 29h41m-38 8h35m-37 14h40m-45 13h50m-40 15h31m-38 20h44','#e5cda4',.88,1.4)+
 ink('M591 60V54a2 2 0 0 1 4 0v6m8 0V54a2 2 0 0 1 4 0v6m-17 24v-8m17 8v-8m-9 30v-8','#625f50',.86,2.8)+
 ink('M402 136h229m-200-10v7m17-8v7m19-8v7m20-8v7m19-7v7m22-6v7m20-8v7m60-3v7','#6b6655',.83,2.2)+
 fill('M0 149c115-14 195-15 293-4 82 10 158 8 219 3 74-5 128-6 208-29v66H0Z','#354b3e',.96)+
 mist('M10 163c96-23 204-14 285-4 99 13 148 9 214 3m-473 15c91-9 160-10 246-1m245-16c76-9 125-10 193-30','#a5ab7e',.44)+
  windows(414,133,13,16)+
 ink('M388 137H630M415 142H605','#ffdda2',.76,2)+'</g>'+
 fill('M454 185Q521 172 494 157Q551 151 563 185Z','#c39c67')+
 ink('M505 163h31m-35 5h46m-53 6h58m-71 7h77','#ffe1a2',.82,2)+
 glade(383,165,.79)+glade(666,166,.94)+swifts(296,78)
);

const gagra=(()=>{
 const stone='url(#agwx-ga-stone)';
 const dado='url(#agwx-ga-dado)';
 const pavilion=(x,y)=>{
  const opening=`M${x-10} ${y+50}V${y+30}c0-7 5-12 10-15 5 3 10 8 10 15v20Z`;
  return `<path d="M${x-19} ${y+50}V${y+11}h-4v-5h5V${y}h36v6h5v5h-4v39Z ${opening}" fill="${stone}" fill-rule="evenodd"/>`+
   ink(`M${x-22} ${y+6}h44m-43 5h42M${x-10} ${y+49}V${y+30}c0-7 5-12 10-15 5 3 10 8 10 15v19`,'#efdfc4',.76,1.3)+
   ink(`M${x-17} ${y+17}v32m34-32v32m-38 2h12m18 0h12`,'#ffefcf',.60,1.05)+
   ink(`M${x-18} ${y}h36m-24 56h15m18 0h15`,'#6c7062',.80,1.15);
 };
 const gallery=(from,to,y,slope)=>{
  const height=28,pitch=(to-from)/8,spread=slope/8;
  const mask=Array.from({length:8},(_,i)=>{
   const x=from+i*pitch+1.8,w=pitch-3.6,right=x+w;
   const yL=y+(x-from)*slope/(to-from)+height,yR=y+(right-from)*slope/(to-from)+height,top=y+i*spread;
   const t=n=>n.toFixed(2),middle=x+w/2,spring=top+17,crown=top+10;
   return `M${t(x)} ${t(yL)}V${t(spring)}C${t(x)} ${t(crown+3)} ${t(middle-2)} ${t(crown+1)} ${t(middle)} ${t(crown)}C${t(middle+2)} ${t(crown+1)} ${t(right)} ${t(crown+3)} ${t(right)} ${t(spring)}V${t(yR)}`;
  });
  const bands=`M${from} ${y}L${to} ${y+slope}v${height}L${from} ${y+height}Z`;
  return `<path d="${bands} ${mask.map(d=>d+'Z').join(' ')}" fill="${stone}" fill-rule="evenodd"/>`+
   ink(`M${from} ${y}L${to} ${y+slope}m${from-to} ${3-slope}L${to} ${y+slope+3}`,'#ffefcf',.8,1.35)+
   ink(mask.join(' '),'#eddbc0',.49,.75);
 };
 return tinted('agwx-ga',
  grad('agwx-ga-hill',[[0,'#7a8b7e'],[1,'#374f47']])+
  grad('agwx-ga-water',[[0,'#539b9c'],[1,'#385b60']])+
  grad('agwx-ga-pave',[[0,'#9a907b'],[1,'#4d5347']])+
  grad('agwx-ga-stone',[[0,'#eddebf'],[.42,'#c1b59b'],[1,'#8c8e78']])+
  grad('agwx-ga-dado',[[0,'#b6ad96'],[1,'#797d6e']])+
  sheen('agwx-ga-light','#aebda9'),
 sunset('gagra-haze',214,96,'#fb9766')+
  `<rect width="720" height="185" fill="url(#agwx-ga-light)"/>`+
  fill('M0 99c91-19 163-51 240-45 66 4 104 20 146-5 51-29 98-26 148-22 55 4 108-29 186-20v178H0Z','url(#agwx-ga-hill)',.53)+
  fill('M0 111c108-26 176-38 231-27 57 12 90 4 156-15 77-22 115-24 154-22 65 4 127-25 179-22v160H0Z','url(#agwx-ga-hill)',.53)+
  mist('M14 103c82-11 160-42 233-31 55 8 111 14 169-17 33-17 75-14 118-13m22-4c68-6 116-28 164-27','#b7c5ae',.39)+
  fill('M0 105c104 1 173 6 246-1l136 25v56H0Z','url(#agwx-ga-water)',.76)+
  mist('M12 120c91-5 144 2 227 0m-209 13c60 1 94-5 152-4m-133 17 114-4m-124 23 103-4','#cae0d5',.34)+
  fill('M125 185c88-39 158-51 220-59 74-10 122-4 159-2 37-2 86-8 153 1l63 8v52Z','url(#agwx-ga-pave)',.91)+
  ink('M134 184c87-38 153-50 213-58 60-7 111-5 157-2m-265 61 101-41m-22 41 71-42m188 41-28-36m112 36-74-38m127 31-79-31','#d1bd9d',.24,1.1)+
  [cypress(280,50,.99,'#4a6253'),cypress(298,60,.88,'#587261'),cypress(366,58,.71,'#536b5b'),cypress(611,61,.62,'#4c6657'),cypress(706,42,1.13,'#465f52')].join('')+
  // Four identical arched pavilions and three galleries, foreshortened around the square.
  fronds(263,133,.73,-21)+
  disc(216,92,13,'#ffcd8c')+ripple(216,110,28,'#ffbf80',6)+
  gallery(336,423,92,5)+gallery(458,544,97,0)+gallery(578,665,97,-5)+
  pavilion(319,70)+pavilion(441,75)+pavilion(561,75)+pavilion(682,70)+
  fill('M299 122l122 7h160l122-7v6l-122 7H421l-122-7Z',dado,.87)+
  ink('M297 122l124 7h160l124-7m-404 7 120 7h160l120-8','#e1c9a8',.71,1.35)+
  // Circular basin in perspective; its central pedestal carries a tiny dove silhouette.
  `<ellipse cx="501" cy="163" rx="66" ry="12.5" fill="${dado}" stroke="#dfc7a4" stroke-opacity=".8" stroke-width="1.3"/><ellipse cx="501" cy="159" rx="62" ry="9.1" fill="url(#agwx-ga-water)" stroke="#d7c9a8" stroke-opacity=".78" stroke-width="1.35"/>`+
  fill('M493 159h16l-4-4-1-13h-6l-1 13Z','#c6baa2')+
  fill('M499 142l-5-3-4-5 9 2 3 3 5-3 3-5 2 4 4 1-4 2-3 4-6 2Z','#f2e4cb')+
  ink('M497 156q-10-9-19-1m27 1q9-9 18-1m-59 5h16m41 0h16m-48 3h23','#d2e1d5',.71,1)+
  mist('M364 171h61m-43 7h56m125-4 61 1m-51-23 48-5','#dfccb0',.35)+
  [319,441,561,682].map((x,i)=>{
 const y=i===0||i===3?70:75;
 return fill(`M${x-19} ${y}l5-7h28l5 7Z`,'#ce8b65')+
 ink(`M${x-19} ${y}h38m-34 3h30`,'#ffe4bb',1,2)+lamp(x,y+9);
 }).join('')+
 pathLights([[301,145,31],[386,142,21],[616,142,21],[704,145,31]])+
 ink('M463 165q36 5 76 0M488 168h20','#c3f3ec',.8,1.8)+swifts(352,65)
 );
})();

const pitsunda=tinted('agwx-p',
 grad('agwx-p-ridge',[[0,'#779891'],[1,'#304d50']])+
 grad('agwx-p-bay',[[0,'#5a9b9d'],[.50,'#467d88'],[1,'#284e63']])+
 grad('agwx-p-cape',[[0,'#76907a'],[1,'#324c43']])+
 grad('agwx-p-shore',[[0,'#b7b59a'],[1,'#667a6c']])+
 sheen('agwx-p-light','#83beb0'),
 sunset('pitsunda-haze',325,96,'#70cbbd')+
 `<rect width="720" height="185" fill="url(#agwx-p-light)"/>`+
 fill('M0 86c74-10 138-35 207-32s108 18 169 2c56-15 70-29 105-33 48-6 68 14 99 16 63 3 103-17 140-18v164H0Z','url(#agwx-p-ridge)',.52)+
 mist('M16 90c77-10 142-27 202-20 81 10 136 11 208-14 71-24 103-7 168-8','#b7d0c1',.39)+
 fill('M0 94c126 2 243 2 380 4 120 2 202-10 340-10v97H0Z','url(#agwx-p-bay)',.91)+
 mist('M18 108c82-5 177 3 264 1m-222 9c69-3 115 5 196 0m-195 13 147 1m-118 12 153-3m-119 14h96m-132 14c59-5 121-6 189-1m-16 15h108','#b8dad1',.47)+
 // The curved pale beach defines the cape against the clearly visible blue bay.
 fill('M332 115c70-28 139-38 203-44l185-13v127H554c-66-15-183-28-231-45-16-6-12-17 9-25Z','url(#agwx-p-cape)')+
 fill('M318 135c23 20 141 31 224 50h56c-96-26-161-30-225-47-24-6-33-11-24-15 35-16 95-28 141-34-72 6-127 20-164 36-4 2-11 7-8 10Z','url(#agwx-p-shore)',.80)+
 ink('M487 88c-61 10-116 22-151 39-21 10 22 21 57 29 52 10 102 15 151 29m-224-43c26 16 94 24 135 31m-93-11 56 12m-62-52c44-16 93-24 145-29','#cee0c8',.59,1.65)+
 ink('M318 144c20 14 69 22 97 28m-107-26c12 10 41 18 67 22m-92-15 33 11m169 12 35 7m51-10c56 3 104 1 149-6','#c3e2d7',.44,.95)+
 sail(264,129,.8)+surf(82,158,1.5)+swifts(307,69)+
 [pine(384,94,.53,'#54796a'),pine(408,88,.69,'#5d816e'),pine(431,80,.71,'#4d7161'),pine(456,75,.88,'#5a806d'),pine(481,69,.98,'#527763'),pine(518,63,1.12,'#4c6e5e'),pine(556,57,1.17,'#567a66'),pine(594,53,1.27,'#496f60'),pine(640,49,1.27,'#587762'),pine(684,45,1.37,'#4c705c')].join('')+
 // Foreground coastal pines: open-sided trunks and spreading asymmetric crowns.
 [[428,95,.54,'#64846d'],[477,81,.73,'#597c66'],[524,69,.91,'#547861'],[573,61,1.03,'#446c57'],[632,49,1.19,'#527a64'],[693,42,1.32,'#426b57']].map(([x,y,s,c])=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 57-2 20-5 14l3-2 6 9-1 36Z" fill="#86836b"/><path d="M0 27-11 16m12 15 14-15" fill="none" stroke="#9b987c" stroke-opacity=".72" stroke-width="1.6" stroke-linecap="round"/><path d="M-31 19c-5-4-1-10 7-12 1-5 7-8 14-7 3-8 21-9 28-3 8-1 14 4 14 9 9 0 14 7 10 12-4 4-10 4-16 1-6 6-16 6-23 1-9 5-18 2-23-1-4 3-8 3-11 0Z" fill="${c}"/><path d="M-28 13c6-5 10-3 15-5 4-7 13-6 18-4 5-5 13-4 17 2 8 1 12 3 14 7m-43 3 12-2m10-3 11 3" fill="none" stroke="#a0b599" stroke-opacity=".53" stroke-width="1.1" stroke-linecap="round"/></g>`).join('')+
 mist('M379 126c73-11 143-11 205-21 51-8 94-12 136-13m-318 37c66-10 100-8 160-14m45 4 96-14m-258 31 73-8m82 27 92-14','#a7c1a8',.39)+
  fill('M530 185Q611 143 720 156V185Z','#1a3d35')+
 glade(673,174,1.54)+glade(591,178,1.13)+
 ink('M313 140Q346 163 442 185M320 137q23 16 69 27','#effddc',.85,2.4)
);

const bzypta=tinted('agwx-bz',
 grad('agwx-bz-mist',[[0,'#849e91'],[1,'#354c43']])+
 grad('agwx-bz-ridge',[[0,'#6c8a72'],[1,'#2a4139']])+
 grad('agwx-bz-bank',[[0,'#597a65'],[1,'#293e35']])+
 grad('agwx-bz-river',[[0,'#71caca'],[.48,'#5d9794'],[1,'#375c64']])+
 grad('agwx-bz-stone',[[0,'#dfb783'],[.47,'#a39c81'],[1,'#656e5b']])+
 sheen('agwx-bz-light','#a6bca0'),
 sunset('bzypta-haze',477,96,'#9ac5de')+
 `<rect width="720" height="185" fill="url(#agwx-bz-light)"/>`+
 fill('M0 46c42-10 80-13 123-8 58 8 75 24 117 30 39 4 61-16 96-31 35-14 73-10 106-1 25 7 56 4 83-3 68-18 136-23 195-20v172H0Z','url(#agwx-bz-mist)',.57)+
 mist('M0 52c80-14 124-4 179 15 40 14 76 21 118 0s71-29 122-17c51 13 92-3 141-12 58-10 97-10 160-13','#b5c7b2',.41)+
 fill('M0 67c56-3 93 10 127 23 51 19 93 49 151 49 33 0 65-6 99-22 43-21 67-46 105-59 45-16 84-10 117-21 49-17 83-28 121-25v173H0Z','url(#agwx-bz-ridge)',.87)+
 fill('M0 100c53-2 108 14 155 36 36 17 76 22 124 20 64-2 136-33 183-52 48-20 81-35 131-28 49 7 79 14 127 1v108H0Z','url(#agwx-bz-bank)')+
 mist('M8 104c69-3 126 15 191 43 53 18 96 12 149-5 43-14 69-27 107-41m149-26c40 5 75 11 116-3m-463 86c63 5 126-17 170-34','#a6bca3',.39)+
 fill('M198 185c103-9 141-18 188-39 27-12 38-23 73-26 42-4 66 3 104 1 44-3 94-14 157-31-65 28-124 41-158 45-45 4-63-3-90 1-35 3-40 19-83 33-27 10-53 14-80 16Z','url(#agwx-bz-river)',.96)+
 ink('M202 184c109-12 148-22 188-40 25-12 46-22 71-23 35-4 64 3 103 1 51-4 93-14 156-31m-385 92c34-6 75-18 94-32 18-14 33-19 58-19m32 0c59 5 113-5 169-27','#c6d6c3',.61,1.45)+
 mist('M266 182c39-2 71-11 104-23m14-3 43-19m-31 34 42-18m12-10 30-7m89-4 43-7m16-4 68-19','#cae0d2',.48)+
 // Broken hilltop curtain wall rather than a regular castle silhouette.
 fill('M377 116Q470 85 608 87L627 108Q516 135 377 116Z','#324c39')+
 '<g transform="translate(-34 17) scale(1.05)">'+
 fill('M468 91v-9l8-2 1-16 9-5 3-13 11-3 6 4 6-3 5 4 7-1 2 23 13 5 5-4 13 3 4-8 11 2 6-9 16-1 3 12 11 3 2 11-23 7-44 3-31 10-42-2Z','url(#agwx-bz-stone)',.92)+
 ink('M468 91v-9l8-2 1-16 9-5 3-13 11-3 6 4 6-3 5 4 7-1 2 23 13 5 5-4 13 3 4-8 11 2 6-9 16-1 3 12 11 3m-133 19 32 1 43-10 35-4 20-6m-125-21 11-1 2-8 13-3 9 5','#ddc5a2',.77,1.5)+
 ink('M475 86l17-2m-12-10 10-3m7 18 11-4 21-1m-4 7 21-7m-1-5 16-2m12 1 15-3m-10 10 20-6m-106-20 13-4 10 3','#6b7160',.84,1.3)+
 fill('M500 89v-9c0-10 13-15 16-5l1 11Z','#474d41',.84)+
 [pine(398,79,.60,'#52725b'),pine(421,73,.80,'#516f57'),pine(445,72,.71,'#4b6854'),pine(460,77,.54,'#496553'),pine(611,64,.82,'#4a6b55'),pine(632,56,1.03,'#45664f'),pine(656,46,1.14,'#3d614b'),pine(683,51,1.22,'#496b54'),pine(708,37,1.34,'#42674f')].join('')+
 mist('M480 104c38-7 60-9 104-10m-135 19 40-6m95-4c44-1 81-10 120-18m-605 70 70 10','#a4b69e',.40)+
  ink('M495 62v7m11-8v6m9-7v7m66 2v8m7-8v7','#493b34',1,3)+
 ink('M480 74h14m22 2h8m11 9h11m13-4h15m-9 5h10','#f6d3a1',.9,2)+'</g>'+
 grove(309,119,6,18,.9)+grove(636,96,6,16,.92)+
 ink('M297 182Q350 171 389 152M450 137q23-11 61-8','#dbfbdf',.86,2)+swifts(226,71)
);

const tsandrypsh=tinted('agwx-ts',
 grad('agwx-ts-ridge',[[0,'#82978b'],[1,'#3b5751']])+
 grad('agwx-ts-water',[[0,'#63969b'],[.57,'#477a89'],[1,'#305465']])+
 grad('agwx-ts-rock',[[0,'#e0d5bb'],[.39,'#c4c0a8'],[1,'#858e80']])+
 grad('agwx-ts-shadow',[[0,'#a3a894'],[1,'#5c7771']])+
 sheen('agwx-ts-light','#b7cabb'),
 sunset('tsandrypsh-haze',284,96,'#97c3dc')+
 `<rect width="720" height="185" fill="url(#agwx-ts-light)"/>`+
 fill('M0 82c80-8 143-20 209-16 49 4 82 15 116 11 48-7 85-26 119-30 48-6 68 1 114-7 50-9 115-30 162-33v178H0Z','url(#agwx-ts-ridge)',.49)+
 mist('M14 88c70-8 137-17 207-13 78 4 128 13 218-20 34-13 90-8 125-16 61-13 100-24 156-28','#b6c9bb',.37)+
 fill('M0 96c117 1 241 8 358 4 134-4 240-19 362-16v101H0Z','url(#agwx-ts-water)',.93)+
 mist('M0 109c105 2 207 4 289 1m-211 11c74-1 142 4 235-1m-300 13 146 2m29 4 103-3m-203 14 162 1m-93 11 105 1m-131 10 102-1','#bddadd',.48)+
 // Chalk-white, diagonally folded ledges shelter a strip of narrow shingle beach.
 sail(228,125,.59)+surf(93,146,1.3)+
 fill('M342 123c40-29 69-37 111-61 33-18 68-20 105-28 45-9 103-28 162-31v147c-90 3-158 7-223 15-81 12-142 6-187-14l-13-9Z','url(#agwx-ts-rock)',.93)+
 fill('M345 120l58-22 48-41 56-14 20-14 37 1 22-9 50-8 49-16h35v27c-31 1-60 13-103 17-60 6-105 19-155 41-54 24-92 39-141 52Z','url(#agwx-ts-ridge)',.88)+
 fill('M327 136l18-16 33-9 15-13 43-12 45-29 85-20 43-18 44-5 67-13v25L565 83l-75 20-63 37-58 13Z','url(#agwx-ts-rock)',.72)+
 fill('M359 135l45-8 31-17 58-21 49-37 56-13 60-24 62-8v13l-52 23-69 21-56 24-51 33-57 13-44 16Zm107 28 47-31 57-16 56-37 94-25v25l-36 30-64 10-71 33Z','url(#agwx-ts-shadow)',.76)+
 ink('M307 142l38-22 32-10 17-13 42-12 45-28 85-20 42-18 46-5 66-14m-384 144 66-18 33-17 59-22 48-36 57-13 60-25 61-7m-348 149 69-15 38-28 52-16 63-27c57-21 103-30 126-43m-264 133 57-30 57-15 56-37 94-25m-171 96 71-32 65-10 35-30','#f0e3c4',.70,1.55)+
 ink('M401 138l19-9 10 1m2-26 33-12-1-6m43-7 18-15 18-3m23 20 21-16 38-7m16 11 42-13m-39 57 16-9 26-4 32-12m-111 27 23-14m-266 45 29-11','#777f72',.74,1.2)+
 fill('M282 155c41-1 77 13 114 14 63 3 117-13 194-15 50-1 92 4 130 3v21c-48-4-93-4-145 0-79 7-166 9-208 7-36-2-66-16-85-30Z','#abb19b',.57)+
 // Broken glints of foam, not an uninterrupted geometric line.
 ink('M240 155c40-5 66 6 97 15 41 13 89 11 149 4 87-10 139-17 234-11m-464 0c24 0 36 3 56 10m8 2c24 7 48 10 72 10m15-1 56-4m20-1 35-5m18-1 62-5m18-1 32 1m19 0 44 1','#dceae0',.76,1.55)+
 mist('M272 176c29-2 47 6 68 9m79-3 79-3m-321-27 63-1m-25 17 38-1','#d5e6e6',.43)+
  fill('M338 127L451 73L426 109L384 122L411 104Z M453 130L570 65L528 106L481 127L506 103Z M550 129L680 68L615 114Z','#fff3d5',.83)+
 ink('M365 142l74-19 39-33M527 132l79-37 26-33M648 116l43-22','#648386',.86,3)+
 surf(300,171,1.54)+surf(515,160,1.22)+swifts(302,68)
);

const dranda=tinted('agwx-dr',
 grad('agwx-dr-ridge',[[0,'#8c9d86'],[1,'#40574d']])+
 grad('agwx-dr-field',[[0,'#647d61'],[1,'#293f38']])+
 grad('agwx-dr-river',[[0,'#5d8e91'],[.54,'#477882'],[1,'#2f515c']])+
 grad('agwx-dr-stone',[[0,'#d0b28e'],[.55,'#a89072'],[1,'#67645a']])+
 grad('agwx-dr-roof',[[0,'#aa785a'],[1,'#65564e']])+
 sheen('agwx-dr-light','#a2b494'),
 sunset('dranda-haze',508,96,'#ffc48f')+
 `<rect width="720" height="185" fill="url(#agwx-dr-light)"/>`+
 fill('M0 90c77-5 120-13 174-28 52-14 87-41 141-32 48 8 82 33 131 28 71-7 96-42 154-46 43-3 74 10 120 10v163H0Z','url(#agwx-dr-ridge)',.54)+
 mist('M12 94c117-6 151-20 219-41 80-25 113-1 182 13 71 13 113-21 161-31 57-12 91 2 146-4','#bcceb0',.38)+
 fill('M0 109c96-15 165-9 236-9 85 0 146-28 222-21 97 9 161 1 262-9v115H0Z','url(#agwx-dr-field)',.94)+
 fill('M151 185c96-14 173-29 181-41 9-16-110-15-80-33 18-11 68-13 155-19-62 9-113 18-109 23 11 8 150 6 126 32-19 19-72 28-122 38Z','url(#agwx-dr-river)')+
 ink('M167 184c112-17 168-30 172-42 3-12-79-13-85-23-9-12 70-21 129-24m-61 87c62-13 84-24 94-38 15-16-83-19-106-21','#bdd2bf',.55,1.5)+
 mist('M227 181c71-13 104-23 117-32m10-4c11-6-11-11-21-13m37 36c13-4 23-8 31-14m-125-37 14 5M23 146c71-11 119-12 192-14','#b2cfc3',.44)+
 [cypress(414,84,.60,'#52705a'),cypress(432,69,.77,'#526950'),cypress(450,77,.62,'#536e54'),cypress(655,57,.97,'#465c50'),cypress(677,67,.87,'#506450'),cypress(702,49,1.10,'#41574a')].join('')+
 // Compact cross-domed cathedral, its drum, red roof and three stepped apses.
 '<g transform="translate(59 28) scale(.88)">'+
 fill('M441 132v-28l30-19 36 4 20-6 33 6 30-11 39 23v35l-24 12-136 1Z','url(#agwx-dr-stone)')+
 fill('M438 105l32-24 37 4 22-11 32 12 30-12 42 27-5 5-37-24-31 12-31-11-23 11-36-6-29 22Z','url(#agwx-dr-roof)')+
 fill('M513 91V61l11-8 18-3 19 10v31l-17 7-18-1Z','url(#agwx-dr-stone)')+
 fill('M510 63q1-12 12-20l16-11 16 10q10 7 11 20l-6 4-18-10-17 4-11 7Z','url(#agwx-dr-roof)')+
 fill('M560 139v-25q0-9 12-14 11 2 13 10v27l-10 9Zm26-1v-29q1-10 13-14 12 3 15 12v24l-15 12Zm29-7v-23q1-6 8-7l7 4v22l-6 6Z','url(#agwx-dr-stone)')+
 ink('M438 104l32-23 36 4 8-4m49 5 28-11 41 26M509 64q3-15 16-24l13-8 14 9q11 8 13 20m-52 5 11-7 17-4 18 10m-21-33v-7m-4 2h8m-29 64 14 7 17 1 17-8m-14 54 11-5v-26q0-9 13-14 11 2 13 10v27m1-1v-27q2-10 13-14 12 3 15 12v24','#e0c49f',.81,1.35)+
 ink('M451 114l56-8m-54 17 54-7m-49 15 49-6m-37 15 75-3m-89 9 87 4m-22-74v7m12-11v8m13-9v8m9-4v8m15 33v9m27-14v8','#655f50',.67,1.25)+
 fill('M487 143v-15q0-9 7-10 8 1 8 9v17Zm38-13v-16q0-7 6-9 7 1 7 7v16Z','#424943',.77)+
 fill('M432 152c54 3 83 4 124 0 45-5 103-22 164-20v53H309c46-12 82-14 123-33Z','#384b3e',.96)+
 mist('M427 163c61 4 108 1 150-9 58-12 101-15 143-17m-279 36c57 1 91-6 131-14m33 14c34-10 71-13 115-13','#a1ad85',.44)+
  windows(519,86,3,14)+
 ink('M514 66h47m-45 27h42M537 38V22m-6 6h12','#fcd094',1,2)+'</g>'+
 glade(645,157,.87)+glade(689,168,1.26)+
 grove(418,148,2,13,.74)+swifts(314,81)
);

const lykhny=tinted('agwx-ly',
 grad('agwx-ly-ridge',[[0,'#aaa58b'],[1,'#566854']])+
 grad('agwx-ly-meadow',[[0,'#859069'],[1,'#3c5543']])+
 grad('agwx-ly-wall',[[0,'#c8b28c'],[1,'#777b60']])+
 grad('agwx-ly-roof',[[0,'#8d8064'],[1,'#4b5549']])+
 grad('agwx-ly-tree',[[0,'#738463'],[.44,'#536b55'],[1,'#2e493d']])+
 sheen('agwx-ly-light','#ccc18f'),
 sunset('lykhny-haze',352,96,'#eacc83')+
 `<rect width="720" height="185" fill="url(#agwx-ly-light)"/>`+
 fill('M0 89c69-8 130-33 199-34 68-1 101 14 165 2 75-13 110-36 155-36 68 1 110 27 201 24v140H0Z','url(#agwx-ly-ridge)',.48)+
 mist('M11 94c78-11 129-33 186-33 86-3 105 17 177 3 61-11 111-34 158-34 47 0 77 21 183 18','#d7c9a1',.41)+
 fill('M0 106c108-1 172-16 262-17 66 0 111 16 173 11 75-6 150-30 285-23v108H0Z','url(#agwx-ly-meadow)')+
 fill('M0 148c110-11 189-13 269-9 98 5 150 21 231 16 94-6 137-21 220-16v46H0Z','#416047',.61)+
 mist('M0 121c82-3 180-17 267-15 46 1 90 6 137 10m-397 21c90-14 188-18 286-10m-242 28c89-11 159-10 235-4m-214 15c116-16 185-7 233-1m-100 10c34-2 89 0 139 7m63-15c93 5 137-12 231-15','#d2cb9d',.40)+
 // Distant low basilica: center drum, hipped side roofs, and projecting apse.
 '<g transform="translate(26 26) scale(.93)">'+
 fill('M373 120V96l22-12h35l12-8 35 5 21 15v21l-15 8-90 2Z','url(#agwx-ly-wall)')+
 fill('M369 98l24-18h36l12-7 37 6 24 17-4 5-23-16-33-6-12 8h-35l-22 16Z','url(#agwx-ly-roof)')+
 fill('M426 85V67l12-7 15 1 11 9v14l-16 6Zm-4-17 21-20 23 21-3 2-12-9-12-1-13 10Z','url(#agwx-ly-roof)')+
 fill('M429 69l10-6 12 1 10 7v12l-13 4-19-4Z','url(#agwx-ly-wall)')+
 fill('M483 124v-20q0-6 8-6l7 3v17Z','url(#agwx-ly-wall)')+
 ink('M369 98l24-18h35m39-3 11 2 24 17M423 68l20-20 23 21m-23-21v-6m-3 2h6m-17 25 10-6 12 1 11 7m-64 22v7m28-6v8m17-34v5m10-4v6m-12 24v10m11-12v9m-72 13 98-3','#e4cfa5',.78,1.15)+
 fill('M404 125v-12q0-7 6-7 6 1 6 7v12Z','#424e43',.83)+
 // Fine trails and meadow grass keep the historical clearing visibly open.
 fill('M410 185c15-12 38-22 64-35 14-7 28-13 29-21-6 9-29 15-56 23-40 12-73 24-96 33Z','#afa784',.32)+
 mist('M370 184c33-15 58-21 85-31m-21 30c26-15 42-22 58-30m-180-1 29 4m-71 10 27 3m216-35 38-6','#d5c6a1',.33)+
 // The old broadleaf stands off to the right with exposed spreading branches.
 fill('M572 156c10-13 11-37 12-62l-18-22-19-8 3-5 23 7 14 15 6-30 8-2-3 29 14-14 16-9 3 5-19 15-13 21-3 39 11 18-10 3-10-11-13 14Z','#696853')+
 fill('M530 92c-17-2-27-13-23-23 2-6 10-11 21-11-7-10 6-24 24-23 5-13 24-18 39-10 10-13 34-10 43 2 16-4 34 1 37 13 16 0 29 9 26 18 11 7 9 17-4 24-11 7-27 5-39 2-9 10-26 12-38 7-11 9-28 9-41 2-13 4-31 6-45-1Z','url(#agwx-ly-tree)')+
 fill('M518 76c14-6 26-3 36-10 10-8 22-6 31-1 12-10 24-11 37-7 17-8 31-5 42 1 9-3 20-2 29 3l-7 15c-7 6-21 7-32 3-12 10-25 10-38 6-12 10-29 7-40 1-17 8-36 7-58-11Z','#3b5846',.69)+
 ink('M514 65c9-6 18-9 35-7 6-13 23-17 38-10 6-10 25-14 39-5 12-7 32-1 37 8 12-2 20 1 27 7m-140-8c5-10 15-14 25-13m29-4c8-4 17-2 24 3m-35 52-4 27-2 28m9-50 11-14 17-8m-37 31-11-16-14-9','#bfc5a0',.53,1.35)+
 mist('M532 152c37 4 50 7 84 0 31-6 61-10 104-8m-201 16c43 5 78 4 115-5m-100 18c48 5 102 0 158-12','#b8b692',.40)+
  windows(428,117,3,16)+ink('M440 56V39m-5 6h10M374 121h26m19 0h63','#ffe5b4',.9,2)+'</g>'+
 glade(320,154,.8)+
 repeatArt(19,i=>disc(235+i*19,163+Math.round(Math.sin(i*4)*8),1.7,i%2?'#ffbd65':'#fcdfb2'))
);


// Мысра: лесной берег и низкие каменные арки Амбара.
const mysra=tinted('agwx-my',
 grad('agwx-my-ridge',[[0,'#7b988b'],[1,'#405b52']])+
 grad('agwx-my-forest',[[0,'#718465'],[1,'#304a42']])+
 grad('agwx-my-sea',[[0,'#579ca5'],[1,'#2b4c56']])+
 grad('agwx-my-stone',[[0,'#e4c699'],[1,'#72785f']])+
 sheen('agwx-my-light','#a7c3a3'),
 sunset('mysra-haze',315,96,'#fcc07d')+
 fill('M0 132c155-7 228-14 310-49 50-22 107-19 171-32 73-14 146-38 239-33v167H0Z','url(#agwx-my-ridge)',.66)+
 mist('M0 129c121 3 207-15 307-48 74-27 117-9 217-42 70-22 134-30 196-30','#d2d6ae',.47)+
 fill('M0 143c122-9 200-11 258-14 93-4 155-41 212-61 64-24 163-36 250-18v135H0Z','url(#agwx-my-forest)',.92)+
 fill('M0 130c133-6 238-12 304 2 34 7 74 10 98 22-60 13-103 26-115 31H0Z','url(#agwx-my-sea)')+
 ink('M282 184c31-20 87-27 120-41 57-26 92-50 139-65 64-20 115-18 179-20','#b0b59a',.7,1.8)+
 mist('M8 148c93-4 169 4 248-5m-228 18c81-4 150 1 204-7m-180 20c71-4 151-12 213-14m-119 18c77-8 111-11 158-20','#c0d7cc',.6)+
 [pine(375,107,.77,'#547263'),pine(410,91,1.05,'#5b7563'),pine(444,85,1.11,'#4b6858'),pine(573,51,1.10,'#536f57'),pine(611,48,1.28,'#4b674e'),pine(645,38,1.37,'#49654c'),pine(677,45,1.16,'#4b644f'),pine(701,39,1.33,'#405e4d')].join('')+
 glade(456,142,.96)+glade(598,128,1.02)+
 '<g transform="translate(-155 -42) scale(1.3)">'+
 fill('M478 141v-28l23-15 29 8 27-11 24 14v27l-53 10Z','url(#agwx-my-stone)',.97)+
 fill('M507 142v-15a5 6 0 0 1 10 0v17m16-2v-16a5 6 0 0 1 10 0v15m14-1v-15a5 6 0 0 1 10 0v13Z','#3d5347',.92)+
 ink('M479 113l22-15 30 8 26-12 25 15m-104 33 50 4 52-10m-93-17 17-2 19 5m15-6 19-8 16 6','#d6c2a2',.73,1.3)+
 fill('M455 185c61-20 147-20 265-33v33Z','#304b43')+
 mist('M452 180c104-24 189-18 268-37m-168 40c61-5 113-6 166-18','#9db998',.55)+
  ink('M482 119h13m-8 6h11m21-15h9m22 5h10m-33 1h12','#f5ce96',.84,1.5)+'</g>'+
 glade(663,173,1.45)+glade(710,158,.85)+
 surf(183,155,1.12)+sail(281,144,.58)+swifts(322,85)
);

// Гулрыпш: лесные террасы и белый корпус санатория Смецкого.
const gulrypsh=tinted('agwx-gv',
 grad('agwx-gv-haze',[[0,'#aaa285'],[1,'#5c705b']])+
 grad('agwx-gv-land',[[0,'#819069'],[1,'#3a4e40']])+
 grad('agwx-gv-villa',[[0,'#dfcaae'],[1,'#909178']])+
 sheen('agwx-gv-light','#cbbb92'),
 sunset('gulrypsh-haze',490,96,'#d99e8f')+
 fill('M0 98c112-12 158-14 236-42 59-21 86-21 131-11 60 14 100 3 148-4 83-11 116-38 205-26v170H0Z','url(#agwx-gv-haze)',.59)+
 mist('M2 105c167-18 226-42 319-57 72-10 111 16 207-5 69-15 128-25 192-24','#d7cfaa',.46)+
 fill('M0 118c104-10 171-5 245-21 77-17 117-20 186-14 63 6 176-23 289-30v132H0Z','url(#agwx-gv-land)',.9)+
 fill('M0 154c88-14 187-10 259-25 75-16 120-43 197-43 75-1 143 4 264-20v119H0Z','#576c53',.81)+
 fill('M0 171c106-18 190-12 270-27 70-12 133-36 201-33 92 1 176-13 249-27v101H0Z','#3f5647',.76)+
 mist('M4 151c142-20 227-8 352-45m-274 65c98-5 197-16 251-36m-80 47c60-12 133-42 195-47m-47 42c118-18 210-29 319-48','#cfbc94',.57)+
 '<g transform="translate(61 31) scale(.88)">'+
 [cypress(354,70,.94,'#506752'),cypress(385,65,.98,'#526951'),cypress(627,43,1.30,'#4b6450'),cypress(650,56,1.18,'#526b56'),palm(695,74,.93,3)].join('')+
 fill('M399 133v-28l27-13 36 3 22-13 45 6 24-13 45 8v49l-128 17Z','url(#agwx-gv-villa)')+
 fill('M396 104l29-16 37 5 20-16 48 6 24-12 46 8 8 7-53-7-24 13-47-6-22 15-36-6-27 15Z','#a98e71')+
 fill('M467 126V71h6V58h8V48h20v10h7v13h6v51Z','url(#agwx-gv-villa)')+
 fill('M473 59l18-22 18 22Z','#ae9678')+
 ink('M472 60l19-23 19 23m-36 12h34m-41 29h45m-111 9 25-14 34 4m58-8 37-13 44 8m-200 46 71 15 128-16','#ead0ad',.87,1.4)+
 [[415,113],[434,110],[452,111],[482,79],[495,79],[482,100],[495,100],[529,103],[547,100],[565,98],[585,96]].map(([x,y])=>fill('M'+(x-3)+' '+(y+8)+'v-5a3 3 0 0 1 6 0v5Z','#566a59',.86)).join('')+
 mist('M410 145c64-3 140-14 220-28m-213 42c62-5 159-19 246-37m-206 54c113-15 155-22 257-53','#d5c397',.55)+
  windows(410,140,4,13)+windows(524,131,5,13,-1)+
 ink('M468 93h45m-45 16h45M399 114l65 4m53-19 79-7','#ffe4b4',.86,2)+'</g>'+
 pathLights([[415,163,23],[585,143,22]])+
 fronds(344,161,.84,-23)+fronds(661,146,.66,9)+
 glade(693,156,.68)+glade(299,174,.65)
);

// Кындыг: каскад тёплых купелей и пар над водой.
const kyndyg=tinted('agwx-ky',
 grad('agwx-ky-ground',[[0,'#909976'],[1,'#3d5549']])+
 grad('agwx-ky-pool',[[0,'#68d5cd'],[1,'#3f6970']])+
 grad('agwx-ky-bank',[[0,'#c2ac86'],[1,'#6e6954']])+
 grad('agwx-ky-steam',[[0,'#dee6cd',0],[.5,'#dee6cd',.65],[1,'#e0e6cd',.14]])+
 sheen('agwx-ky-light','#b9caa1'),
 sunset('kyndyg-haze',483,96,'#a2dbcf')+
 fill('M0 101c151-7 247-22 346-39 123-22 227 13 374-18v141H0Z','url(#agwx-ky-ground)',.73)+
 mist('M4 110c142-8 233-25 352-35 147-14 216 7 362-18','#bfccaa',.52)+
 fill('M0 132c153-13 204-9 310-32 76-16 114-13 169-9 81 7 145-6 241-17v111H0Z','url(#agwx-ky-ground)',.9)+
 [pine(280,93,.66,'#52694e'),pine(310,80,.84,'#536a52'),pine(336,84,.78,'#5b7156'),pine(620,69,.91,'#597257'),pine(649,55,1.19,'#506950'),pine(687,54,1.24,'#4c6550')].join('')+
 glade(308,131,.86)+glade(685,120,1.04)+
 fill('M249 185c49-27 68-35 101-47 54-18 119-20 161-18 55 3 124-1 209-15v80Z','url(#agwx-ky-bank)')+
 fill('M315 180c51-25 102-30 160-27 73 4 136 4 245-17v49H305Z','url(#agwx-ky-pool)')+
 fill('M407 146c49-20 88-24 145-24 69 1 122-5 168-15v22c-48 11-97 14-163 14-58-1-105 4-142 14Z','url(#agwx-ky-pool)',.88)+
 ink('M301 183c43-20 89-29 135-32 55-3 112 3 165 4 46 0 88-4 119-13m-313 8c44-16 85-22 141-23 71 0 117-5 172-17','#dbcbab',.81,2)+
 mist('M356 173c34-10 83-11 131-9m31 8c62-1 119-1 172-10m-228-23c36-8 85-8 116-8m41-3 71-8m-187 60c70 1 136-2 214-9','#cce0cd',.51)+
 [ [469,115,.83],[504,105,1],[548,124,1.13],[598,116,.94],[648,103,.73] ].map(([x,y,s])=>'<path transform="translate('+x+' '+y+') scale('+s+')" d="M0 9C15-4-9-10 5-24c7-7 5-13 0-19" fill="none" stroke="url(#agwx-ky-steam)" stroke-width="3.8" stroke-linecap="round"/>').join('')+
 mist('M15 166c144-14 239-17 311-31m-139 43c55-4 100-16 137-27','#bdb798',.44)+
  fill('M356 105V77H453V102H445V82H364V105Z','#694529')+
 fill('M344 77L373 58H434L464 77Z','#bc7047')+
 ink('M344 77H464M373 58H434M379 62l-15 12m33-12-6 12m25-12 7 12m6-12 15 12','#ecc081',1,2)+
 ink('M345 111h124m-118-5h111M388 83v18m27-18v18','#a1774f',1,4)+
 ripple(536,127,38,'#dafbe6',4)+ripple(447,162,53,'#c3e8ce',5)+
 ink('M469 116q-14-9 0-23t-2-25m65 43q-12-8 0-19t-1-22m68 36q-14-9 0-18t-2-22','#fde5c4',.51,3)
);

const panoramas={tkuarchal,sukhum:coast,gal,gagra,pitsunda,gudauta,ochamchyra,afon,bzypta,tsandrypsh,mysra,gulrypsh,dranda,lykhny,kyndyg};
export const illustratedCities=Object.freeze(Object.fromEntries(Object.entries(panoramas).map(([name,svg])=>[name,panoramaHeight+svg])));
