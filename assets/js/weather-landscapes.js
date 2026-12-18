// Original, small-scale vector landscapes drawn for the weather card.
// The architectural silhouettes are stylized, not measured reconstructions.
const ink=(d,color,alpha=1,width=1)=>`<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill=(d,color,alpha=1)=>`<path d="${d}" fill="${color}" fill-opacity="${alpha}"/>`;
const grad=(id,stops,sideways=false)=>`<linearGradient id="${id}" x1="0" y1="0" x2="${sideways?1:0}" y2="${sideways?0:1}">${stops.map(([at,c,a=1])=>`<stop offset="${at}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const sheen=(id,color)=>`<radialGradient id="${id}" cx=".76" cy=".65" r=".64" gradientTransform="translate(0 .18) scale(1 .72)"><stop stop-color="${color}" stop-opacity=".43"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const tinted=(id,defs,art)=>`<defs>${defs}${grad(id+'-fade',[[0,'#fff',0],[.19,'#fff',.2],[.64,'#fff',.94],[1,'#fff',1]])}<mask id="${id}-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="720" height="185"><rect width="720" height="185" fill="url(#${id}-fade)"/></mask></defs><g mask="url(#${id}-mask)">${art}</g>`;
const mist=(d,color,alpha=.25)=>ink(d,color,alpha,1.4);
const cypress=(x,y,s,color)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0c3 10 6 25 7 40 1 14 2 23-1 29-4 5-9 5-12 0-3-6-2-16-1-29C-6 25-3 10 0 0Z" fill="${color}"/><path d="M0 38v43" stroke="${color}" stroke-width="2"/></g>`;
const pine=(x,y,s,color)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0-7 12l4-1-9 11 7-2-12 12c6 2 10 2 16 1l1 9 2-9c6 1 11 1 16-1L6 20l6 2L3 11l4 1Z" fill="${color}"/></g>`;
const palm=(x,y,s,angle=0)=>`<g transform="translate(${x} ${y}) scale(${s}) rotate(${angle})"><path d="M-3 2C-2 21-9 51-9 65h6C-1 47 3 20 3 2Z" fill="#796c53"/><path d="M0 1C-10-16-25-19-38-11c14-3 25 0 35 13-16-9-30-7-41 2 14-4 28-5 43-1-17 3-26 11-28 22C-20 15-12 10 0 4-4 14-3 26 2 34 1 22 1 13 3 4c8 10 15 17 19 23 0-10-5-18-16-24 13 2 25 3 38 10C33 0 20-5 5 1c12-12 23-20 40-19-16-6-29 0-42 17C2-12-3-23-11-28-7-16-4-7 0 1Z" fill="#515e4b"/><path d="M0 1c14-10 24-15 36-16M0 1C-16-12-25-14-34-12M1 1c11 3 22 6 34 11" fill="none" stroke="#83947b" stroke-opacity=".56" stroke-width="1.2" stroke-linecap="round"/></g>`;

const tkuarchal=tinted('agwx-t',
 grad('agwx-t-back',[[0,'#718d91'],[1,'#26383e']])+
 grad('agwx-t-ridge',[[0,'#4d6768'],[1,'#202e33']])+
 grad('agwx-t-near',[[0,'#3f5551'],[1,'#1b2b2d']])+
 grad('agwx-t-water',[[0,'#678d94'],[1,'#243e48']])+
 grad('agwx-t-stone',[[0,'#c8b795'],[.35,'#9a9983'],[1,'#555e56']])+
 sheen('agwx-t-light','#86a8a2'),
 `<rect width="720" height="185" fill="url(#agwx-t-light)"/>`+
 fill('M0 72C50 53 79 51 109 64c36-10 66-37 99-47 23 2 40 16 61 25 34 10 55 7 84-4 27-11 55-35 89-31 37 3 65 34 96 51 55 22 106-6 182-43v170H0Z','url(#agwx-t-back)',.49)+
 mist('M15 77c101 20 161-31 244-32 91-1 125 23 207 22 57 0 102-25 189-28','#9fbbaf',.38)+
 fill('M0 79c63-16 105-8 155 21 53 30 80 41 136 45 50 2 70-7 114-25 39-16 49-36 76-52 21-7 45-8 61 0 54 10 104-12 178-27v144H0Z','url(#agwx-t-ridge)',.89)+
 mist('M0 89c78-21 122 8 174 29 46 18 81 23 122 21 61-4 97-29 128-51 44-30 67-26 105-15 58 18 111-5 191-22','#96aaa0',.31)+
 fill('M0 124c51-10 94-10 140 3 37 9 54 27 103 34 64 9 132 5 170-13 58-26 83-41 154-38 44 2 103 9 153-6v81H0Z','url(#agwx-t-near)')+
 fill('M335 185c22-8 84-11 119-24 35-12 46-16 49-29 5-7 14-9 38-16 18-5 37-9 56-10-18 5-43 11-58 20-17 10 6 20-21 34-37 19-104 22-120 25Z','url(#agwx-t-water)',.91)+
 mist('M381 184c34-8 111-13 139-30 15-10 9-15 18-23 11-9 38-15 58-20m-162 67c34-1 67-9 86-20m-55 9c13-2 24-5 32-9','#b6c7bd',.48)+
 [pine(282,122,.68,'#344943'),pine(305,116,.72,'#445750'),pine(330,128,.54,'#39504a'),pine(634,99,.94,'#394e47'),pine(654,88,1.07,'#3d554b'),pine(684,78,1.31,'#30453e'),pine(708,93,1.05,'#30443e')].join('')+
 // Curved deck and two open arches across the valley, with no buildings.
 `<path d="M321 107C406 102 489 99 593 76l41 1v11c-12 2-25 6-38 9l-11 49-8 1-1-33c-14-13-39-5-51 13l-5 30-10 3-2-34c-27-15-61-5-78 20l-5 20-11 1-2-34c-13-10-36-6-51 8l-19-7v-16l-21 1Z" fill="url(#agwx-t-stone)" stroke="#b6ad90" stroke-opacity=".50" stroke-width="1.2"/>`+
 ink('M321 106c85-5 170-10 272-32l41 1M323 114c87-5 174-10 275-33l34-1','#e0cba7',.94,1.7)+
 ink('M342 119c40-3 71-3 109-9m8-1 41-6m8-1 46-10m6-2 35-9M360 134c12-12 35-13 52-3m18 14c21-23 52-28 78-20m18 2c15-19 36-22 50-13','#e5d2ad',.42,1.2)+
 ink('M343 111v5m17-6v4m18-6v5m19-6v5m20-7v5m21-8v5m21-7v5m19-8v5m23-9v5m19-8v5m23-10v5m20-10v6m21-11v5','#5c6560',.88,1)+
 mist('M20 155c88-20 158-12 202-1m-175 12c77-13 130-10 180-1m374-5 13-4m12-2 58-10m-81 25c40-8 62-9 110-14','#97a899',.34)
);

const coast=tinted('agwx-s',
 grad('agwx-s-hill',[[0,'#6d8a88'],[1,'#314949']])+
 grad('agwx-s-water',[[0,'#547d81'],[1,'#253e48']])+
 grad('agwx-s-pave',[[0,'#9a8d74'],[1,'#484740']])+
 grad('agwx-s-stone',[[0,'#d6c4a7'],[.47,'#a8a38f'],[1,'#6f776c']])+
 sheen('agwx-s-light','#a9bbae'),
 `<rect width="720" height="185" fill="url(#agwx-s-light)"/>`+
 fill('M0 79c82-16 113-27 155-40 27-7 46 7 69 12 27 6 50-6 74-9 34-3 60 12 103 10 105-4 161-21 319-43v176H0Z','url(#agwx-s-hill)',.41)+
 mist('M0 85c118-17 170-32 249-21s182-8 296-26c64-9 121-10 175-27','#9eb3a9',.34)+
 fill('M0 90c177 3 333 7 490-3 81-5 156-7 230-4v102H0Z','url(#agwx-s-water)',.83)+
 mist('M0 103c98-4 197 4 289 3m-270 9c87-5 137 4 215 2m-184 11 151-3m-189 13 113-1m35-1h62m-125 16 100-1m-178 12 141-3','#a6c0bb',.43)+
 fill('M227 185c49-14 90-24 125-42 41-24 72-53 126-63 72-13 158 4 242 7v98Z','url(#agwx-s-pave)',.82)+
 ink('M224 184c54-15 98-29 131-47 42-25 77-52 125-61 73-14 157 4 240 7','#c3b197',.66,2)+
 ink('M299 185c58-21 100-54 159-70m-91 70c64-25 113-53 164-55m-42 55c46-15 94-29 151-23','#c3b197',.24,1.1)+
 [cypress(372,50,.85,'#4a6257'),cypress(389,34,1.02,'#475e55'),cypress(574,19,1.23,'#405a50'),cypress(598,28,1.15,'#51665c'),cypress(698,30,1.23,'#455e55')].join('')+
 // Seaside colonnade: broad entablature, six open bays, domed pavilion at right.
 fill('M384 94c66-18 157-19 237-3v14c-83-13-158-12-237 6z','url(#agwx-s-stone)')+
 ink('M384 94c66-18 157-19 237-3m-237 17c79-19 154-20 237-6M386 113c81-17 158-18 236-5','#e3d1b5',.89,1.7)+
 [ [395,105,133],[425,100,129],[456,96,127],[489,94,126],[523,93,126],[555,95,128],[590,98,130] ].map(([x,y,h])=>`
   <path d="M${x-4} ${y}h9l-1 ${h-y}h-7Z" fill="url(#agwx-s-stone)"/>
   <path d="M${x-6} ${y+2}h13m-1 ${h-y-2}h-11m${5} ${-4}V${y+6}" fill="none" stroke="#ead6b8" stroke-opacity=".67" stroke-width="1.2"/>
 `).join('')+
 fill('M612 88v-9h6c3-16 15-27 32-29 16 2 29 13 34 29h6v9Z','url(#agwx-s-stone)')+
 ink('M609 90h82m-73-11h66m-66 1c5-17 16-27 32-31 15 3 26 13 33 30m-33-33v-7m-11 39c3-15 6-23 11-28 5 7 9 16 12 30','#e4d0b2',.78,1.35)+
 [614,632,666,685].map(x=>`<path d="M${x} 90h6l-1 46h-5Z" fill="url(#agwx-s-stone)"/>`).join('')+
 ink('M609 138h84m-86 5h91M384 135c67-13 145-13 232 2m-230 2c66-11 146-10 229 2','#e2cdb0',.80,1.35)+
 mist('M246 154h74m-179 4h73m322-4 59 3m-80 17 147-4','#ded0ae',.36)
);

const gal=tinted('agwx-g',
 grad('agwx-g-sky',[[0,'#a49269'],[1,'#4d5948']])+
 grad('agwx-g-land',[[0,'#7c8261'],[1,'#3b453b']])+
 grad('agwx-g-house',[[0,'#c9b48b'],[1,'#767961']])+
 grad('agwx-g-near',[[0,'#515940'],[1,'#30392f']])+
 sheen('agwx-g-light','#d1b67b'),
 `<rect width="720" height="185" fill="url(#agwx-g-light)"/>`+
 fill('M0 83c93 4 133-13 224-21 81-8 149 10 218 6 64-4 122-25 278-26v143H0Z','url(#agwx-g-sky)',.48)+
 mist('M8 87c84-6 171-20 263-12 75 6 166 3 235-2m-248-10c87 7 178 12 248-2 76-15 128-14 212-16','#cfbd8e',.43)+
 fill('M0 114c133-9 206-21 311-17 90 2 147-11 206-10 67 1 154 5 203 0v98H0Z','url(#agwx-g-land)',.94)+
 fill('M0 149c78-15 140-15 240-11 77 2 166-11 248-11 89-1 159 9 232 4v54H0Z','url(#agwx-g-near)')+
 mist('M0 127c91-5 174-14 250-9 95 5 159-6 246-7m-490 28c120-10 214-11 278-2m-240 13c86-9 155-9 245-1','#b2ad82',.30)+
 `<path d="M295 117c-13-1-19-8-17-15-8-7-1-15 6-17 0-10 9-15 19-11 9-10 21-7 25 1 10 0 17 8 12 16 7 9 0 18-12 18-9 9-22 10-33 8Z" fill="#52604b"/><path d="M306 100v26m0-16-12-8m12 10 11-10" fill="none" stroke="#7b8365" stroke-width="1.5"/>`+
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
 palm(665,81,1.30,-4)+palm(696,87,.82,6)+
 mist('M199 185c134-11 294-24 510-23M257 185c121-9 269-17 439-16m-647-5c80-3 137-4 190-1m-98 12 60-2','#b6aa79',.51)
);
const gudauta=tinted('agwx-gu',
 grad('agwx-gu-distance',[[0,'#8d9c91'],[1,'#536659']])+
 grad('agwx-gu-meadow',[[0,'#65745b'],[1,'#283b34']])+
 grad('agwx-gu-wall',[[0,'#cbb18b'],[1,'#7c7860']])+
 grad('agwx-gu-tiles',[[0,'#a57858'],[1,'#665547']])+
 sheen('agwx-gu-glow','#c2b48b'),
 `<rect width="720" height="185" fill="url(#agwx-gu-glow)"/>`+
 fill('M0 69c67-15 118-11 160-24 40-13 66-32 100-30 25 2 46 22 74 27 21 3 48-14 85-16 43-3 61 15 92 20 43 6 104-20 209-32v171H0Z','url(#agwx-gu-distance)',.52)+
 mist('M0 81c104-22 162-18 246-41 32-9 56 2 91 7 50 6 56-12 105-12 40 0 58 13 101 11 58-4 114-18 177-20','#b6bb9c',.53)+
 fill('M0 106c89-15 166-6 213-20 56-17 86-12 126-2 77 20 190-7 255-19 43-8 84 0 126 4v116H0Z','url(#agwx-gu-meadow)',.87)+
 fill('M0 126c107-12 193-11 269-7 75 4 173-1 272-10 80-7 129-8 179-7v83H0Z','#56654f',.62)+
 // Rows of low tiled houses, with the prominent pointed corner tower.
 [[223,115,32,20,.61],[269,119,41,18,.59],[319,113,35,19,.67],[367,111,46,23,.78],[600,106,44,22,.84],[649,113,38,20,.75],[685,102,28,19,.61]].map(([x,y,w,h,a])=>
   fill(`M${x} ${y}h${w}v${h}h-${w}Z`,'url(#agwx-gu-wall)',a)+
   fill(`M${x-5} ${y}l${w*.31} -11h${w*.53}l${w*.32} 11z`,'url(#agwx-gu-tiles)',a)+
   ink(`M${x+w*.24} ${y+7}v5m${w*.30} -5v5m${w*.23} -5v5`,'#3b4a43',a,2)
 ).join('')+
 fill('M404 109 457 93 506 96 514 114 565 104 581 108 585 145 405 151Z','url(#agwx-gu-wall)',.91)+
 fill('M452 99v-12l8-9V66l6-6 7-18 5 17 8 7v12l8 8v12Z','#9d9b7b')+
 fill('M460 69l12-24 3-8 3 8 11 24-7-1-7-10-8 10Z','#b2916c')+
 ink('M453 100V87l8-9V69l14-31 13 31v9l7 8v13m-36-11h29m-25-13h19m-15-5v8m11-8v8m-6-17h6','#dfc7a0',.82,1.65)+
 ink('M400 112l55-15m39 0 15 5 7 11 49-10 22 6M406 119l53-15h32l24 13 47-10 19 7m-176 19 54-15h39l18 13 69-15','#d3b891',.63,1.2)+
 [418,433,449,469,486,503,524,541,560,574].map((x,i)=>ink(`M${x} ${i<6?124-(i%3)*2:123-(i-6)*1.8}v6`,'#50604f',.90,2.6)).join('')+
 fill('M0 152c82-8 157-2 232 1 92 3 168-12 239-9 95 6 174 4 249-9v50H0Z','#36483d',.93)+
 mist('M6 163c150-14 218 7 343-5 83-7 203 8 371-12m-606 26c100 6 169 4 232-6m38 8c86-3 141 6 216 0','#b3a77d',.33)+
 [cypress(351,98,.60,'#546551'),cypress(380,105,.47,'#4b5b48'),palm(623,94,.66,-8),palm(704,101,.77,5)].join('')
);

const ochamchyra=tinted('agwx-oc',
 grad('agwx-oc-sea',[[0,'#6a959b'],[1,'#25434c']])+
 grad('agwx-oc-cloud',[[0,'#afbec1'],[1,'#49616b']])+
 grad('agwx-oc-stone',[[0,'#a9a891'],[1,'#4d615c']])+
 grad('agwx-oc-woods',[[0,'#61776b'],[1,'#314640']])+
 sheen('agwx-oc-glow','#83b8b9'),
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
 [pine(627,56,.88,'#49625a'),pine(646,47,1.03,'#486158'),pine(663,48,1.12,'#536c63'),pine(682,36,1.43,'#48645b'),pine(711,31,1.57,'#405950')].join('')+
 ink('M526 101v-15m32 1v-13m32 4V67m33 6v-9M525 85c36-18 66-22 99-23','#e0d0ae',.70,1.1)+
 mist('M273 171c62-16 102-45 183-63m-96 38c45-25 63-35 101-44','#d8e4d9',.51)
);

const afon=tinted('agwx-af',
 grad('agwx-af-back',[[0,'#909a75'],[1,'#364a40']])+
 grad('agwx-af-green',[[0,'#6f805f'],[1,'#273c35']])+
 grad('agwx-af-stone',[[0,'#cbb798'],[1,'#857d64']])+
 grad('agwx-af-gilt',[[0,'#e4be76'],[.47,'#c79354'],[1,'#836443']])+
 sheen('agwx-af-glow','#d4ac7a'),
 `<rect width="720" height="185" fill="url(#agwx-af-glow)"/>`+
 fill('M0 84c56-11 86-29 136-33 28-2 47 10 74 7 41-5 71-39 106-41 32-3 54 13 80 27 39 19 99 21 139 4 55-17 104-24 185-22v159H0Z','url(#agwx-af-back)',.57)+
 mist('M0 82c77 3 115-23 180-14 73 12 109-37 163-36 67 2 102 35 182 23 64-13 114-24 195-20','#bcbd98',.41)+
 fill('M0 112c51-13 112-12 156-4 86 16 133 5 196-9 52-12 93-10 137-17 44-8 69-29 111-30 37-1 82 10 120 2v131H0Z','url(#agwx-af-green)',.82)+
 fill('M0 132c111-17 204 0 275-3 75-2 100-25 156-27 85-6 158 2 289-27v110H0Z','#3e5543',.83)+
 [cypress(353,55,1.20,'#3c5143'),cypress(379,72,.91,'#4a624c'),cypress(650,44,1.48,'#445c49'),cypress(676,60,1.23,'#50664e'),cypress(707,65,.98,'#4c614a')].join('')+
 // Rounded domes and the taller, tiered bell tower above the monastery roofline.
 fill('M384 125 417 113 461 114l22-10h46l22 7 37-7 44 14 2 29-250 2Z','url(#agwx-af-stone)')+
 fill('M400 119l31-16 35 4 22-14 42 5 23 7 41-10 40 17-2 7-41-12-36 12-26-8-41-4-18 10-38-1-24 10Z','#a87c58')+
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
 mist('M10 163c96-23 204-14 285-4 99 13 148 9 214 3m-473 15c91-9 160-10 246-1m245-16c76-9 125-10 193-30','#a5ab7e',.44)
);

const gagra=tinted('agwx-ga',
 grad('agwx-ga-hill',[[0,'#748577'],[1,'#344b44']])+
 grad('agwx-ga-water',[[0,'#5e8583'],[1,'#2c4e55']])+
 grad('agwx-ga-pave',[[0,'#98907a'],[1,'#454b43']])+
 grad('agwx-ga-stone',[[0,'#dfc8a4'],[.49,'#b1ab92'],[1,'#7a7e6b']])+
 sheen('agwx-ga-light','#b5b49a'),
 `<rect width="720" height="185" fill="url(#agwx-ga-light)"/>`+
 fill('M0 96c71-9 113-27 172-39 40-8 69-11 104-5 38 6 50 3 75-8 37-17 59-28 90-23 26 5 45 20 74 20 38 0 76-17 116-23 35-5 64-4 89 4v163H0Z','url(#agwx-ga-hill)',.58)+
 fill('M0 111c83-13 160-36 234-38 59-1 89 6 131-3 52-12 87-36 140-36 46 1 77 16 114 9 28-5 62-17 101-13v155H0Z','url(#agwx-ga-hill)',.48)+
 mist('M16 97c82-6 137-35 214-32 64 1 115-1 161-19 46-17 69-19 102-15m63 15c61 4 112-22 164-20','#b6bdac',.36)+
 fill('M0 109c136 2 206-5 310-2 77 2 116 10 155 18v60H0Z','url(#agwx-ga-water)',.81)+
 mist('M2 121c80 4 150-6 233-3m-217 17c70-5 133 3 204-3m-164 17h118m-141 13 96-4','#b9d0c6',.39)+
 fill('M181 185c64-31 109-50 158-56 68-8 150 2 214-6 60-8 99-12 167-10v72Z','url(#agwx-ga-pave)',.91)+
 ink('M182 184c69-35 115-51 163-56 67-6 149 1 204-6m-267 62 100-40m192 39 49-31m-6 29 73-29','#d6c19f',.28,1.15)+
 [cypress(299,51,.96,'#485b4d'),cypress(321,39,1.07,'#465749'),cypress(347,54,.87,'#52624f'),cypress(648,26,1.20,'#4a5c4e'),cypress(672,37,1.11,'#4e6153'),cypress(700,21,1.38,'#435b4d')].join('')+
 // A shallow U-shaped arcade with two square pylons; the fountain sits forward in the plaza.
 fill('M332 82c80 35 228 37 319-7l3 13c-87 47-239 46-323 6Z','url(#agwx-ga-stone)')+
 ink('M332 81c79 37 228 39 319-7m-319 18c83 38 234 44 322-5m-319 13c79 35 230 38 315-6','#efdbb8',.89,1.6)+
 [[341,94,122,17],[369,102,128,18],[399,108,133,20],[431,112,135,20],[465,114,136,21],[501,113,135,21],[537,110,133,20],[572,103,129,19],[604,94,124,18],[633,84,118,12]].map(([x,y,h,w])=>`<path d="M${x} ${h}V${y+7}a${w/2} 8 0 0 1 ${w} 0v${h-y-7}" fill="none" stroke="url(#agwx-ga-stone)" stroke-width="4"/><path d="M${x-2} ${h}h6m${w-6} 0h6m${-w-2} ${y-h+10}a${w/2} 8 0 0 1 ${w} 0" fill="none" stroke="#ead1aa" stroke-opacity=".58" stroke-width="1"/>`).join('')+
 fill('M315 122V79h-6v-7h10V60h24v12h10v7h-6v43h-8V89q-8-11-16 0v33Zm322-3V73h-6v-7h10V54h25v12h10v7h-6v46h-8V85q-8-11-17 0v34Z','url(#agwx-ga-stone)')+
 ink('M307 74h48m-39-15h31m-33 65h34m281-57h49m-39-14h30m-33 68h36M332 126c72 16 137 20 200 13 42-4 86-14 119-22','#e4cfaa',.82,1.35)+
 `<ellipse cx="510" cy="164" rx="72" ry="13" fill="#6f7161" stroke="#dcc6a6" stroke-opacity=".72" stroke-width="1.5"/><ellipse cx="510" cy="160" rx="67" ry="9" fill="url(#agwx-ga-water)" stroke="#8f9e8a" stroke-width="1.2"/>`+
 ink('M505 160h11m-8-1 2-13 2 13m-8-14 6-2 5-4m-5 4 5 2m-5 3q-10-7-20 6m20-6q11-7 20 6m-57 6h17m39 1h20','#ecd6b6',.80,1.1)+
 mist('M355 171h67m-78 5h95m128-27 77-9m-56 31 79-12','#e0caa7',.33)
);

const pitsunda=tinted('agwx-p',
 grad('agwx-p-ridge',[[0,'#779891'],[1,'#304d50']])+
 grad('agwx-p-bay',[[0,'#5a9b9d'],[.50,'#467d88'],[1,'#284e63']])+
 grad('agwx-p-cape',[[0,'#76907a'],[1,'#324c43']])+
 grad('agwx-p-shore',[[0,'#b7b59a'],[1,'#667a6c']])+
 sheen('agwx-p-light','#83beb0'),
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
 [pine(384,94,.53,'#54796a'),pine(408,88,.69,'#5d816e'),pine(431,80,.71,'#4d7161'),pine(456,75,.88,'#5a806d'),pine(481,69,.98,'#527763'),pine(518,63,1.12,'#4c6e5e'),pine(556,57,1.17,'#567a66'),pine(594,53,1.27,'#496f60'),pine(640,49,1.27,'#587762'),pine(684,45,1.37,'#4c705c')].join('')+
 // Foreground coastal pines: open-sided trunks and spreading asymmetric crowns.
 [[428,95,.54,'#64846d'],[477,81,.73,'#597c66'],[524,69,.91,'#547861'],[573,61,1.03,'#446c57'],[632,49,1.19,'#527a64'],[693,42,1.32,'#426b57']].map(([x,y,s,c])=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 57-2 20-5 14l3-2 6 9-1 36Z" fill="#86836b"/><path d="M0 27-11 16m12 15 14-15" fill="none" stroke="#9b987c" stroke-opacity=".72" stroke-width="1.6" stroke-linecap="round"/><path d="M-31 19c-5-4-1-10 7-12 1-5 7-8 14-7 3-8 21-9 28-3 8-1 14 4 14 9 9 0 14 7 10 12-4 4-10 4-16 1-6 6-16 6-23 1-9 5-18 2-23-1-4 3-8 3-11 0Z" fill="${c}"/><path d="M-28 13c6-5 10-3 15-5 4-7 13-6 18-4 5-5 13-4 17 2 8 1 12 3 14 7m-43 3 12-2m10-3 11 3" fill="none" stroke="#a0b599" stroke-opacity=".53" stroke-width="1.1" stroke-linecap="round"/></g>`).join('')+
 mist('M379 126c73-11 143-11 205-21 51-8 94-12 136-13m-318 37c66-10 100-8 160-14m45 4 96-14m-258 31 73-8m82 27 92-14','#a7c1a8',.39)
);

export const illustratedCities=Object.freeze({tkuarchal,sukhum:coast,gal,gagra,pitsunda,gudauta,ochamchyra,afon});
