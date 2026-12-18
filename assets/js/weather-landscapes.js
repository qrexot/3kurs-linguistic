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
export const illustratedCities=Object.freeze({tkuarchal,sukhum:coast,gal});
