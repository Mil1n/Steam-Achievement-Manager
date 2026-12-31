'use strict';
const $=id=>document.getElementById(id);
let snapshot=null,baseline=null,secret='',mode='',revision=0,busy=false,limit=80;
let disconnected=false,achRevision=0;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;};
const append=(p,...children)=>(p.append(...children),p);
const fmt=n=>n===null||n===undefined?'—':Math.floor(n/60).toLocaleString('ru')+' ч '+n%60+' м';
const stamp=n=>n?new Date(n*1000).toLocaleString('ru',{dateStyle:'medium',timeStyle:'short'}):'—';
function status(t,bad=false){$('status').textContent=t;$('status').className=bad?'error':'ok';}
async function request(route,body={}){
 const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit'});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Ошибка подключения');return data;
}
function buttons(){
 const account=!!$('account').value;
 for(const id of ['local','api'])$(id).disabled=busy||!account||disconnected;
 $('refresh').disabled=busy||!mode||!account||disconnected;$('disconnect').disabled=!secret||disconnected;
 $('export').disabled=!snapshot;$('account').disabled=busy||disconnected;
}
function reset(){
 ++revision;++achRevision;snapshot=null;baseline=null;secret='';mode='';busy=false;
 $('key').value='';$('achPanel').hidden=true;$('source').textContent='Выбери источник и синхронизируй свой аккаунт.';
 draw();buttons();
}
const aggregate=(rows,key)=>{const values=rows.map(r=>r[key]).filter(n=>Number.isSafeInteger(n));return values.length?values.reduce((a,b)=>a+b,0):null;};
function metric(label,value,detail){return append(el('div',undefined,'metric'),el('small',label),el('strong',value),el('small',detail));}
function draw(){
 const rows=snapshot?.rows||[];
 const total=aggregate(rows,'minutes'),recent=aggregate(rows,'recent');
 let delta=null;
 if(baseline&&snapshot){
  const old=new Map(baseline.rows.map(r=>[r.id,r.minutes]));const comparable=rows.filter(r=>r.minutes!==null&&Number.isSafeInteger(old.get(r.id)));
  if(comparable.length)delta=comparable.reduce((n,r)=>n+r.minutes-old.get(r.id),0);
 }
 $('metrics').replaceChildren(metric('Приложения',snapshot?rows.length:'—',snapshot?.source==='api'?'доступны в Steam API':'в локальном кэше'),metric('Известное время',fmt(total),rows.filter(r=>r.minutes!==null).length+' с данными'),metric('За последние 14 дней',fmt(recent),'только если источник сообщает'),metric('Изменение с первого чтения',delta===null?'—':(delta<0?'−':'+')+fmt(Math.abs(delta)),'изменение счётчиков, не сессии'));
 const ranked=rows.filter(r=>r.minutes!==null&&r.minutes>0).sort((a,b)=>b.minutes-a.minutes).slice(0,7);
 $('topBadge').textContent=ranked.length?'TOP '+ranked.length:'—';$('top').replaceChildren();
 for(const r of ranked){const meter=el('progress',undefined,'track');meter.max=ranked[0].minutes;meter.value=r.minutes;meter.setAttribute('aria-label',r.name);$('top').append(append(el('div',undefined,'bar'),el('span',r.name,'name'),meter,el('b',fmt(r.minutes))));}
 if(!ranked.length)$('top').append(el('p','Нет подтверждённых минут в текущем источнике.','muted'));
 const recentGames=rows.filter(r=>r.last).sort((a,b)=>b.last-a.last).slice(0,6);$('recent').replaceChildren();
 for(const r of recentGames)$('recent').append(append(el('div',undefined,'row'),el('b',r.name),el('small',stamp(r.last),'muted')));
 if(!recentGames.length)$('recent').append(el('p','Источник не предоставил даты последней игры.','muted'));
 drawTable();
}
function drawTable(){
 const rows=snapshot?.rows||[],q=$('search').value.toLocaleLowerCase().trim(),sort=$('sort').value;
 const subset=rows.filter(r=>(!$('installed').checked||r.installed)&&(!q||r.name.toLocaleLowerCase().includes(q)||String(r.id).includes(q))).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):((b[sort]??-1)-(a[sort]??-1)||a.name.localeCompare(b.name)));
 $('count').textContent=subset.length+' / '+rows.length;
 const table=el('table'),head=el('tr');for(const t of ['Игра / AppID','Всего','14 дней','Последний запуск','Достижения'])head.append(el('th',t));table.append(append(el('thead'),head));
 const body=el('tbody');for(const r of subset.slice(0,limit)){
  const cell=append(el('td'),el('b',r.name),el('small','App '+r.id+(r.installed?' · установлена':'')));
  const ach=el('td');if(secret&&mode==='api'){const b=el('button','Показать','secondary');b.onclick=()=>loadAchievements(r);ach.append(b);}else ach.textContent='—';
  body.append(append(el('tr'),cell,el('td',fmt(r.minutes)),el('td',fmt(r.recent)),el('td',stamp(r.last)),ach));
 }
 table.append(body);$('table').replaceChildren(subset.length?table:el('p',snapshot?'Нет приложений по фильтру.':'Подключи свой Steam, чтобы увидеть игры.','muted'));
 $('more').hidden=subset.length<=limit;
}
async function sync(nextMode, providedKey=''){
 if(busy||disconnected||!$('account').value)return;
 const seq=++revision,account=$('account').value,priorMode=mode;
 const key=nextMode==='api'?(providedKey||secret):'';
 busy=true;buttons();status('Читаю данные Steam…');
 try{
  const result=await request(nextMode,{account,...(key?{key}:{})});
  if(seq!==revision)return;
  if(priorMode!==nextMode||!baseline)baseline=result;
  snapshot=result;mode=nextMode;secret=key;
  if(mode==='local'){++achRevision;$('achPanel').hidden=true;}
  $('source').textContent=mode==='local'?'Локальный кэш Steam · файл обновлён '+stamp(result.cacheAt)+' · прочитано '+stamp(result.at)+'. Не гарантирует полную библиотеку.':'Официальный Steam Web API · получено '+stamp(result.at)+'. Только доступные этому ключу игры.';
  status('Обновлено: '+stamp(result.at));draw();
 }catch(e){if(seq===revision){status(e.message,true);if(!snapshot)$('source').textContent='Данные не получены. Проверь Steam и повтори чтение.';}}
 finally{if(seq===revision){busy=false;buttons();}}
}
async function loadAchievements(row){
 const seq=++achRevision, account=$('account').value,key=secret;if(!key||mode!=='api')return;
 $('achPanel').hidden=false;$('achTitle').textContent=row.name+' · достижения';$('achStatus').textContent='Читаю Steam API…';$('achList').replaceChildren();$('achPanel').scrollIntoView({block:'start'});
 try{
  const result=await request('achievements',{account,key,appid:row.id});if(seq!==achRevision)return;
  const earned=result.rows.filter(x=>x.earned).length;$('achStatus').textContent=earned+' / '+result.rows.length+' · '+(result.rows.length?Math.round(100*earned/result.rows.length):0)+'%';
  for(const a of result.rows)$('achList').append(append(el('div',undefined,'row'),el('b',a.name),el('small',a.earned?'Получено · '+stamp(a.at):'Не получено',a.earned?'ok':'muted')));
 }catch(e){if(seq===achRevision)$('achStatus').textContent=e.message;}
}
$('account').onchange=()=>{reset();if($('account').value)sync('local');};
$('local').onclick=()=>sync('local');$('refresh').onclick=()=>sync(mode);
$('apiForm').onsubmit=e=>{e.preventDefault();const key=$('key').value.trim();$('key').value='';if(!/^[a-f0-9]{32}$/i.test(key)){status('Нужен 32-символьный ключ Steam Web API.',true);return;}sync('api',key);};
$('disconnect').onclick=()=>{reset();sync('local');};
$('closeAch').onclick=()=>{++achRevision;$('achPanel').hidden=true;};
for(const id of ['search','sort','installed'])$(id).addEventListener(id==='search'?'input':'change',()=>{limit=80;drawTable();});
$('more').onclick=()=>{limit+=80;drawTable();};
$('export').onclick=()=>{
 if(!snapshot)return;
 const escape=x=>{let s=String(x??'');if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const csv=[['appid','name','minutes','recent14days','lastPlayedUnix','installed','source'],...snapshot.rows.map(r=>[r.id,r.name,r.minutes,r.recent,r.last,r.installed,snapshot.source])].map(r=>r.map(escape).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download='sam-steam-playtime.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
};
$('stop').onclick=async()=>{if(!confirm('Завершить локальную студию? Данные Steam не изменятся.'))return;reset();try{await request('stop');}catch{}disconnected=true;buttons();$('stop').disabled=true;status('Студия остановлена.');};
setInterval(()=>{if($('auto').checked&&mode==='local'&&!document.hidden)sync('local');},60000);
draw();buttons();
(async()=>{
 try{
  const data=await request('accounts');$('account').replaceChildren(el('option','Выбери свой аккаунт'));
  $('account').options[0].value='';
  for(const id of data.accounts){const o=el('option','Steam · локальный ID '+id);o.value=id;$('account').append(o);}
  if(data.accounts.length===1){$('account').value=data.accounts[0];status('Найден локальный аккаунт.');}
  else status(data.accounts.length?'Выбери свой аккаунт.':'Нет локальных аккаунтов Steam.',!data.accounts.length);
  buttons();
 }catch(e){status(e.message,true);}
})();
