const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../admin/assets/geo-labels.js'),'utf8'),context);
const label=context.window.AdminGeoLabels.locationLabel;
const cases=[
 [{city:'Sokhumi',country:'Georgia'},'Сухум, Абхазия'],
 [{city:'Sukhumi',country:'Georgia'},'Сухум, Абхазия'],
 [{city:'Сухуми',country:'Грузия'},'Сухум, Абхазия'],
 [{city:"Tqvarch’eli",country:'Georgia'},'Ткуарчал, Абхазия'],
 [{city:'Ochamchire',country:'Georgia'},'Очамчыра, Абхазия'],
 [{city:'Gali',country:'Georgia'},'Гал, Абхазия'],
 [{city:'Gudauta',country:'Georgia'},'Гудаута, Абхазия'],
 [{city:'Bichvinta',country:'Georgia'},'Пицунда, Абхазия'],
 [{city:'Gulripshi',country:'Georgia'},'Гулрыпш, Абхазия'],
 [{city:'Псху',country:'Грузия'},'Псху, Абхазия'],
 [{city:'Tbilisi',country:'Georgia'},'Tbilisi, Georgia'],
 [{city:'Batumi',country:'Georgia'},'Batumi, Georgia'],
 [{city:'Amsterdam',country:'Netherlands'},'Amsterdam, Netherlands'],
 [{city:'Gantiadi',country:'Georgia',region:'Abkhazia'},'Цандрыпш, Абхазия'],
 [{city:'Gantiadi',country:'Georgia'},'Gantiadi, Georgia'],
 [{city:'Gagra',country:'Georgia',region:'Adjara'},'Gagra, Georgia'],
 [{city:'Незнакомый',country:'Abkhazia'},'Незнакомый, Абхазия'],
 [{city:'',country:'Georgia'},'Georgia'],
 [{city:'',country:''},'']
];
for(const [record,expected] of cases){const copy=JSON.stringify(record);assert.equal(label(record),expected);assert.equal(JSON.stringify(record),copy);}
console.log('Geo location labels:',cases.length,'tests passed; input records unchanged.');
