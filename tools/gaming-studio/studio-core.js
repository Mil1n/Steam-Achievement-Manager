(function expose(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StudioCore=api;})(globalThis,function(){
'use strict';
const STATUS=Object.freeze({wishlist:'Хочу пройти',playing:'Играю',completed:'Пройдено',paused:'Отложено'});
const LIMITS=Object.freeze({games:2000,achievements:10000,goals:2000,sessions:10000,snapshots:60,bytes:4*1024*1024});
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function error(msg){throw new Error(msg);}
function string(v,max,name,required=false){
 if(typeof v!=='string')error('Неверное поле: '+name);
 v=v.trim();if((required&&!v)||v.length>max||/\u0000/.test(v))error('Неверное поле: '+name);
 return v;
}
function bool(v,name){if(typeof v!=='boolean')error('Неверное поле: '+name);return v;}
function id(v){if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(v)||['__proto__','constructor','prototype'].includes(v))error('Некорректный идентификатор.');return v;}
function newId(){if(globalThis.crypto?.randomUUID)return crypto.randomUUID();return 'g-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);}
function date(v,allowBlank=false){
 if(allowBlank&&v==='')return '';
 if(typeof v!=='string'||!/^(?:19\d{2}|20\d{2}|21\d{2})-\d{2}-\d{2}$/.test(v))error('Укажи корректную дату.');
 const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)error('Укажи корректную дату.');
 return v;
}
function today(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function iso(d){return d.toISOString().slice(0,10);}
function daysBefore(day,count){date(day);const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-count);return iso(d);}
function blank(){return {format:'mil1n-sam-gaming-studio',version:1,games:[],achievements:[],goals:[],sessions:[],snapshots:[]};}
function game(g){
 if(!obj(g))error('Некорректная игра.');
 const status=g.status;if(!own(STATUS,status))error('Неверный статус игры.');
 const total=g.total===null?null:g.total,earned=g.earned===null?null:g.earned;
 if((total===null)!==(earned===null)||total!==null&&(!int(total,1,100000)||!int(earned,0,total)))error('Укажи общее и полученное число достижений или оставь оба пустыми.');
 return {id:id(g.id),name:string(g.name,120,'Название игры',true),status,
   favorite:bool(g.favorite,'Избранное'),total,earned,notes:string(g.notes,500,'Заметки')};
}
function achievement(a,games){
 if(!obj(a))error('Некорректное достижение.');const gameId=id(a.gameId);if(!games.has(gameId))error('Игра достижения не найдена.');
 const rarity=a.rarity===null?null:a.rarity;
 if(rarity!==null&&(typeof rarity!=='number'||!Number.isFinite(rarity)||rarity<0||rarity>100))error('Редкость должна быть от 0 до 100%.');
 const earned=bool(a.earned,'Получено');const earnedOn=date(a.earnedOn,true);
 if(!earned&&earnedOn)error('Дата получения есть у неполученного достижения.');
 return {id:id(a.id),gameId,title:string(a.title,120,'Достижение',true),earned,rarity,earnedOn};
}
function goal(g,games){
 if(!obj(g))error('Некорректная цель.');const gameId=g.gameId===''?'':id(g.gameId);if(gameId&&!games.has(gameId))error('Игра цели не найдена.');
 return {id:id(g.id),gameId,title:string(g.title,200,'Цель',true),done:bool(g.done,'Готово'),due:date(g.due,true)};
}
function session(s,games){
 if(!obj(s))error('Некорректная сессия.');const gameId=id(s.gameId);if(!games.has(gameId))error('Игра сессии не найдена.');
 if(!int(s.minutes,1,1440))error('Минуты должны быть целым числом от 1 до 1440.');
 return {id:id(s.id),gameId,date:date(s.date),minutes:s.minutes,notes:string(s.notes,500,'Заметки')};
}
function unique(items,norm,limit,label){
 if(!Array.isArray(items)||items.length>limit)error('Некорректный список: '+label);
 const set=new Set();return items.map(v=>{const x=norm(v);if(set.has(x.id))error('Повторяющийся ID: '+label);set.add(x.id);return x;});
}
function snapshot(s){
 if(!obj(s)||!Array.isArray(s.rows)||s.rows.length>LIMITS.games)error('Некорректный снимок.');
 const stamp=s.at;if(typeof stamp!=='string'||!Number.isFinite(new Date(stamp).getTime())||new Date(stamp).toISOString()!==stamp)error('Некорректная дата снимка.');
 const rows=unique(s.rows,r=>{
   if(!obj(r)||!own(STATUS,r.status)||!int(r.minutes,0,1440*LIMITS.sessions)||!int(r.earned,0,100000)||!int(r.total,0,100000)||r.earned>r.total||!['counter','checklist'].includes(r.basis))error('Некорректная строка снимка.');
   return {id:id(r.id),name:string(r.name,120,'Название',true),status:r.status,minutes:r.minutes,earned:r.earned,total:r.total,basis:r.basis};
 },LIMITS.games,'игры снимка');
 return {id:id(s.id),at:stamp,label:string(s.label,80,'Название снимка',true),rows};
}
function validate(raw){
 if(!obj(raw)||raw.format!=='mil1n-sam-gaming-studio'||raw.version!==1)error('Это не резервная копия SAM Gaming Studio v1.');
 const games=unique(raw.games,game,LIMITS.games,'игры');
 const names=new Set();for(const g of games){const key=g.name.toLocaleLowerCase('ru');if(names.has(key))error('Названия игр должны быть уникальными.');names.add(key);}
 const gset=new Set(games.map(g=>g.id));
 const achievements=unique(raw.achievements,a=>achievement(a,gset),LIMITS.achievements,'достижения');
 const goals=unique(raw.goals,g=>goal(g,gset),LIMITS.goals,'цели');
 const sessions=unique(raw.sessions,s=>session(s,gset),LIMITS.sessions,'сессии');
 const snapshots=unique(raw.snapshots,snapshot,LIMITS.snapshots,'снимки');
 return {...blank(),games,achievements,goals,sessions,snapshots};
}
function bytes(text){return new TextEncoder().encode(text).length;}
function parseBackup(text){if(typeof text!=='string'||bytes(text)>LIMITS.bytes)error('Файл больше 4 МиБ.');let value;try{value=JSON.parse(text);}catch{error('Некорректный JSON.');}return validate(value);}
function serialize(d){const text=JSON.stringify(validate(d),null,2);if(bytes(text)>LIMITS.bytes)error('Хранилище превышает 4 МиБ. Выгрузи резервную копию и освободи место.');return text;}
function copy(d){return JSON.parse(JSON.stringify(d));}
function summary(d,start='',end=''){
 if(start)date(start);if(end)date(end);if(start&&end&&start>end)error('Дата начала позже даты окончания.');
 const sessions=d.sessions.filter(s=>(!start||s.date>=start)&&(!end||s.date<=end));
 const play=new Map(),ach=new Map();
 for(const s of sessions)play.set(s.gameId,(play.get(s.gameId)||0)+s.minutes);
 for(const a of d.achievements){const c=ach.get(a.gameId)||{total:0,earned:0};c.total++;if(a.earned)c.earned++;ach.set(a.gameId,c);}
 const rows=d.games.map(g=>{
   const c=ach.get(g.id)||{total:0,earned:0};
   const manual=g.total!==null;
   return {id:g.id,name:g.name,status:g.status,minutes:play.get(g.id)||0,earned:manual?g.earned:c.earned,total:manual?g.total:c.total,basis:manual?'counter':'checklist'};
 });
 const total=rows.reduce((n,r)=>n+r.total,0),earned=rows.reduce((n,r)=>n+r.earned,0);
 return {rows,minutes:sessions.reduce((n,s)=>n+s.minutes,0),sessions:sessions.length,days:new Set(sessions.map(s=>s.date)).size,played:play.size,games:d.games.length,completed:d.games.filter(g=>g.status==='completed').length,earned,total,
  percent:total?Math.round(1000*earned/total)/10:null,
  rare:d.achievements.filter(a=>a.earned&&a.rarity!==null&&a.rarity<=10).length,
  rarest:d.achievements.filter(a=>a.earned&&a.rarity!==null).sort((a,b)=>a.rarity-b.rarity||a.title.localeCompare(b.title,'ru')).slice(0,5),
  goals:d.goals.length,goalsDone:d.goals.filter(g=>g.done).length};
}
function groupingKey(day,granularity){
 const d=new Date(day+'T00:00:00Z');
 if(granularity==='month')return day.slice(0,7);
 if(granularity==='week'){d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return iso(d);}
 if(granularity==='day')return day;
 error('Неверный период.');
}
function timeline(d,granularity='day',start='',end=''){
 if(start)date(start);if(end)date(end);if(start&&end&&start>end)error('Дата начала позже даты окончания.');
 if(!['day','week','month'].includes(granularity))error('Неверный период.');
 const m=new Map();
 for(const s of d.sessions){if(start&&s.date<start||end&&s.date>end)continue;const k=groupingKey(s.date,granularity);m.set(k,(m.get(k)||0)+s.minutes);}
 if(start&&end){let cursor=start,count=0;while(cursor<=end&&count++<50000){const k=groupingKey(cursor,granularity);if(!m.has(k))m.set(k,0);cursor=daysBefore(cursor,-1);}if(count>=50000)error('Слишком длинный период.');}
 return [...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([period,minutes])=>({period,minutes}));
}
function calendar(d,month){
 if(typeof month!=='string'||!/^\d{4}-\d{2}$/.test(month))error('Неверный месяц.');
 const first=date(month+'-01'),n=new Date(first+'T00:00:00Z');const offset=(n.getUTCDay()+6)%7;
 const end=new Date(n);end.setUTCMonth(end.getUTCMonth()+1);const size=new Date(end-86400000).getUTCDate();
 const totals=new Map();for(const s of d.sessions)if(s.date.startsWith(month+'-')){const old=totals.get(s.date)||{minutes:0,count:0};old.minutes+=s.minutes;old.count++;totals.set(s.date,old);}
 return {offset,days:Array.from({length:size},(_,i)=>{const day=month+'-'+String(i+1).padStart(2,'0');return {date:day,...(totals.get(day)||{minutes:0,count:0})};})};
}
function makeSnapshot(d,label,at=new Date().toISOString()){
 return snapshot({id:newId(),at,label,rows:summary(d).rows});
}
function compare(a,b){
 a=snapshot(a);b=snapshot(b);
 const old=new Map(a.rows.map(x=>[x.id,x])),next=new Map(b.rows.map(x=>[x.id,x]));
 const all=[...new Set([...old.keys(),...next.keys()])];
 return all.map(key=>{
 const x=old.get(key),y=next.get(key);
 return {id:key,name:(y||x).name,type:!x?'added':!y?'removed':'both',
 minutes:(y?.minutes||0)-(x?.minutes||0),
 earned:(y?.earned||0)-(x?.earned||0),
 total:(y?.total||0)-(x?.total||0),
 before:x?.status||null,after:y?.status||null,
 basisChanged:!!x&&!!y&&x.basis!==y.basis};
 }).sort((a,b)=>Math.abs(b.minutes)-Math.abs(a.minutes)||a.name.localeCompare(b.name,'ru'));
}
function parseCSV(text){
 if(typeof text!=='string'||bytes(text)>LIMITS.bytes)error('CSV больше 4 МиБ.');
 text=text.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',quoted=false,afterQuote=false;
 const fieldEnd=()=>{row.push(field);field='';afterQuote=false;};
 const rowEnd=()=>{fieldEnd();if(row.length!==1||row[0]!=='')rows.push(row);row=[];if(rows.length>LIMITS.sessions+1)error('Слишком много строк.');};
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else field+=ch;continue;}
  if(afterQuote&&ch!==','&&ch!=='\n'&&ch!=='\r')error('Лишний символ после кавычек.');
  if(ch==='"'){if(field.length||afterQuote)error('Некорректные кавычки.');quoted=true;}
  else if(ch===',')fieldEnd();
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;rowEnd();}
  else field+=ch;
  if(field.length>1000)error('Слишком длинное поле CSV.');
 }
 if(quoted)error('Незакрытые кавычки.');
 if(row.length||field.length||afterQuote)rowEnd();
 if(JSON.stringify(rows.shift())!==JSON.stringify(['date','game','minutes','notes']))error('CSV должен содержать date,game,minutes,notes.');
 return rows.map((r,i)=>{
  if(r.length!==4||!/^\d+$/.test(r[2]))error('Некорректная строка '+(i+2)+'.');
  const minutes=Number(r[2]);if(!int(minutes,1,1440))error('Некорректное время в строке '+(i+2)+'.');
  return {date:date(r[0]),game:string(r[1],120,'Название игры',true),minutes,notes:string(r[3],500,'Заметки')};
 });
}
function importCSV(d,text){
 const rows=parseCSV(text),next=copy(d);const originalIds=new Set(d.games.map(g=>g.id));
 const byName=new Map(next.games.map(g=>[g.name.toLocaleLowerCase('ru'),g]));
 const signatures=new Set(next.sessions.map(s=>JSON.stringify([s.gameId,s.date,s.minutes,s.notes])));
 let added=0,skipped=0;
 for(const r of rows){
  const key=r.game.toLocaleLowerCase('ru');let g=byName.get(key);
  if(!g){g={id:newId(),name:r.game,status:'playing',favorite:false,total:null,earned:null,notes:''};next.games.push(g);byName.set(key,g);}
  const sig=JSON.stringify([g.id,r.date,r.minutes,r.notes]);if(signatures.has(sig)){skipped++;continue;}
  signatures.add(sig);next.sessions.push({id:newId(),gameId:g.id,date:r.date,minutes:r.minutes,notes:r.notes});added++;
 }
 return {data:validate(next),added,skipped,newGames:next.games.filter(g=>!originalIds.has(g.id)).length};
}
function demo(){
 const d=blank(),now=today();
 d.games=[
  {id:'demo1',name:'Neon Horizon',status:'playing',favorite:true,total:48,earned:35,notes:'Вымышленная игра'},
  {id:'demo2',name:'Moonlit Valley',status:'completed',favorite:false,total:24,earned:24,notes:'Вымышленная игра'},
  {id:'demo3',name:'Pixel Atlas',status:'wishlist',favorite:false,total:null,earned:null,notes:''},
  {id:'demo4',name:'Beyond the Stars',status:'paused',favorite:false,total:40,earned:12,notes:''}
 ];
 d.achievements=[{id:'a1',gameId:'demo1',title:'Звёздный первопроходец',earned:true,rarity:3.8,earnedOn:now},{id:'a2',gameId:'demo1',title:'Город света',earned:false,rarity:11.2,earnedOn:''},{id:'a3',gameId:'demo2',title:'Последний маяк',earned:true,rarity:7.1,earnedOn:daysBefore(now,2)}];
 d.goals=[{id:'goal1',gameId:'demo1',title:'Дойти до финала',done:false,due:daysBefore(now,-5)},{id:'goal2',gameId:'demo2',title:'Завершить сюжет',done:true,due:now}];
 d.sessions=Array.from({length:18},(_,i)=>({id:'s'+i,gameId:i%3===0?'demo2':'demo1',date:daysBefore(now,i),minutes:25+(i*37)%140,notes:i===1?'Сюжетная глава':''}));
 return validate(d);
}
return {STATUS,LIMITS,blank,newId,date,today,daysBefore,validate,parseBackup,serialize,copy,summary,timeline,calendar,makeSnapshot,compare,parseCSV,importCSV,demo};
});
