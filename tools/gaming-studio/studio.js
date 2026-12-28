'use strict';
const C=window.StudioCore,$=id=>document.getElementById(id),root=$('workspace');
const STORAGE='mil1n-sam-gaming-studio-v1';
let data=C.blank(),demoMode=false,realData=null,storageError='',protectedStorage=false,tab='dashboard',gameEdit=null,sessionEdit=null,achievementEdit=null,goalEdit=null;
let query='',statusFilter='all',favoriteFilter=false,selectedGame='',diaryMonth=C.today().slice(0,7),dayFilter='',period='day',from=C.daysBefore(C.today(),29),to=C.today();
let pageLimit=100,compareA='',compareB='',pendingBackup=null,pendingCSV=null,importSeq=0;
const labels={dashboard:'Обзор',library:'Библиотека',achievements:'Достижения и цели',diary:'Игровой дневник',history:'История прогресса',card:'Карточка игрока'};
try{const saved=localStorage.getItem(STORAGE);if(saved){protectedStorage=true;data=C.parseBackup(saved);protectedStorage=false;}}catch(e){storageError='Не удалось прочитать локальное хранилище. Старый файл не изменён. Можно восстановить резервную копию.';}
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function append(parent,...children){parent.append(...children);return parent;}
function button(text,action,cls='secondary',id=''){const b=node('button',text,cls);b.type='button';if(id)b.id=id;b.addEventListener('click',action);return b;}
function field(label,input,full=false){const l=node('label',label,'field'+(full?' full':''));l.append(input);return l;}
function input(id,type,value='',opts={}){const n=node('input');n.id=id;n.type=type;if(type!=='file')n.value=value;Object.assign(n,opts);return n;}
function select(id,options,current=''){const n=node('select');n.id=id;for(const [v,t] of options){const o=node('option',t);o.value=v;n.append(o);}n.value=current;return n;}
function check(id,label,checked){const i=input(id,'checkbox');i.checked=checked;return append(node('label',undefined,'check'),i,node('span',label));}
function area(id,value='',max=500){const n=node('textarea');n.id=id;n.maxLength=max;n.value=value;return n;}
function form(id,run){const f=node('form',undefined,'form-grid');f.id=id;f.addEventListener('submit',e=>{e.preventDefault();try{run();}catch(err){notice(err.message,true);}});return f;}
function submit(text){const b=node('button',text,'primary');b.type='submit';return b;}
function panel(title,description=''){const p=node('section',undefined,'panel');p.append(node('h2',title));if(description)p.append(node('p',description,'muted'));return p;}
function controls(...x){return append(node('div',undefined,'controls'),...x);}
function metrics(items){const box=node('div',undefined,'metrics');for(const [label,value,extra] of items){const card=node('div',undefined,'metric');card.append(node('small',label),node('strong',value));if(extra)card.append(node('span',extra));box.append(card);}return box;}
function empty(text){return node('div',text,'empty');}
function badge(text,style=''){return node('span',text,'pill '+style);}
function record(title,meta=''){const n=node('article',undefined,'record'),h=node('div',undefined,'record-head');h.append(node('strong',title));if(meta)h.append(node('span',meta,'muted'));n.append(h);return n;}
function actions(...items){return append(node('div',undefined,'record-actions'),...items);}
function progress(earned,total){const p=node('progress');p.max=total||1;p.value=earned||0;p.setAttribute('aria-label','Получено '+earned+' из '+total);return p;}
function notice(text,bad=false){const n=$('notice');n.textContent=text;n.className=bad?'warning':'notice';n.hidden=!text;}
function storageNotice(){const n=$('storageWarning');n.textContent=storageError;n.hidden=!storageError;}
function commit(next,text='Изменения сохранены локально.'){
 try{
  const serialized=C.serialize(next);
  const validated=C.parseBackup(serialized);
  if(demoMode){data=validated;render();notice('Демо: '+text+' Реальный журнал не изменён.');return true;}
  if(protectedStorage&&!confirm('В хранилище есть нечитаемая старая запись. Заменить её текущими данными?')){notice('Старая запись не изменена.',true);return false;}
  let durable=true;
  try{localStorage.setItem(STORAGE,serialized);storageError='';protectedStorage=false;}
  catch(e){durable=false;storageError='Браузер заблокировал сохранение. Данные доступны только на этой странице: скачай JSON перед закрытием.';}
  data=validated;storageNotice();render();notice(durable?text:'В памяти: '+text+' Скачай резервную копию.');return true;
 }catch(e){notice(e.message,true);return false;}
}
function update(fn,text){const next=C.copy(data);fn(next);return commit(next,text);}
function gameName(id){return data.games.find(g=>g.id===id)?.name||'Без игры';}
function gameOptions(includeAny=false){return [...(includeAny?[['','Все игры / общая цель']]:[]),...data.games.map(g=>[g.id,g.name])];}
function val(id){return $(id).value;}
function numberOrNull(id){const v=val(id).trim();return v===''?null:Number(v);}
function fmtTime(n){return Math.floor(n/60)+' ч '+n%60+' мин';}
function delta(n){return (n>0?'+':'')+n;}
function sortedRows(rows){return [...rows].sort((a,b)=>b.minutes-a.minutes||a.name.localeCompare(b.name,'ru'));}
function bars(rows,{value=r=>r.minutes,label=r=>r.name,format=fmtTime,limit=20}={}){
 const b=node('div',undefined,'mini-bars chart');const selected=rows.slice(0,limit),max=selected.reduce((m,r)=>Math.max(m,value(r)),1);
 for(const r of selected){const bar=node('span',undefined,'bar-meter'),fill=node('span',undefined,'bar-fill');fill.style.width=(100*value(r)/max)+'%';fill.style.display='block';bar.append(fill);b.append(append(node('div',undefined,'bar-row'),node('span',label(r)),bar,node('span',format(value(r)))));}
 return b;
}
function go(next,focus=false){tab=next;pageLimit=100;notice('');render();if(focus)$('pageTitle').scrollIntoView({block:'start'});}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab,true));
$('backupShortcut').onclick=()=>go('history',true);
$('exitDemo').onclick=()=>{data=realData||C.blank();demoMode=false;realData=null;gameEdit=sessionEdit=achievementEdit=goalEdit=null;pendingCSV=pendingBackup=null;query='';statusFilter='all';favoriteFilter=false;selectedGame='';go('dashboard',true);notice('Демо закрыто. Твой журнал не изменён.');};
$('quickSession').onclick=()=>{sessionEdit=null;dayFilter='';go('diary',true);$('sessionDate')?.focus();};
function render(){
 $('demoBanner').hidden=!demoMode;$('pageTitle').textContent=labels[tab];document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false'));root.replaceChildren();storageNotice();
 ({dashboard:dashboard,library:library,achievements:achievements,diary:diary,history:renderHistory,card:playerCard})[tab]();
}
function dashboard(){
 const s=C.summary(data);
 const hero=node('section',undefined,'hero');const intro=node('div');intro.append(node('span','MIL1N • PLAYER DASHBOARD','eyebrow'),node('h2',data.games.length?'Твой игровой маршрут':'Твоя игровая история начинается здесь'),node('p','Анализируй реальные игровые сессии, веди список достижений и ставь собственные цели. Все показатели основаны на твоих записях.'));
 const buttons=controls(button('+ Добавить игру',()=>go('library',true),'primary'),button('Открыть дневник',()=>go('diary',true)));
 if(!data.games.length&&!data.sessions.length&&!data.goals.length&&!data.snapshots.length&&!data.achievements.length)buttons.append(button('Показать демоданные',()=>{if(confirm('Открыть вымышленные игры и сессии? Твой реальный журнал не изменится.')){realData=data;demoMode=true;data=C.demo();render();notice('Показаны вымышленные демоданные.');}}));
 hero.append(intro,buttons);root.append(hero,metrics([['Библиотека',s.games,'из них пройдено: '+s.completed],['Время в играх',fmtTime(s.minutes),s.sessions+' сессий'],['Достижения',s.earned+' / '+s.total,s.percent===null?'Нет данных':s.percent+'% по внесённым счётчикам/чек-листам'],['Цели',s.goalsDone+' / '+s.goals,'Редких отмечено: '+s.rare]]));
 const grid=node('div',undefined,'columns'),p=panel('Игровое время за 7 дней','По дням · только внесённые сессии');
 p.append(bars(C.timeline(data,'day',C.daysBefore(C.today(),6),C.today()),{label:r=>r.period.slice(5)}));
 const top=panel('Топ игр','Рейтинг по записанным минутам');const rows=sortedRows(s.rows).filter(r=>r.minutes>0);
 top.append(rows.length?bars(rows,{limit:8}):empty('Добавь первую игровую сессию.'));
 grid.append(p,top);root.append(grid);
 const lower=node('div',undefined,'columns'),rare=panel('Редкие достижения','Редкость указывается вручную: меньший процент означает более редкое достижение.');
 if(s.rarest.length)for(const a of s.rarest){const r=record(a.title,gameName(a.gameId));r.append(badge(a.rarity+'% игроков',a.rarity<=10?'rare':''));rare.append(r);}else rare.append(empty('Нет отмеченных достижений с процентом редкости.'));
 const backlog=panel('Игровой бэклог');for(const [k,v] of Object.entries(C.STATUS)){const count=data.games.filter(g=>g.status===k).length;const r=record(v,String(count));backlog.append(r);}lower.append(rare,backlog);root.append(lower);
}
function removeGame(g){
 const n=data.sessions.filter(x=>x.gameId===g.id).length,a=data.achievements.filter(x=>x.gameId===g.id).length,o=data.goals.filter(x=>x.gameId===g.id).length;
 if(!confirm('Удалить «'+g.name+'» из личного журнала вместе с '+n+' сессиями, '+a+' достижениями и '+o+' целями? Исторические снимки останутся. На Steam это не повлияет.'))return;
 gameEdit=null;if(selectedGame===g.id)selectedGame='';
 update(d=>{for(const key of ['games','achievements','goals','sessions'])d[key]=d[key].filter(x=>key==='games'?x.id!==g.id:x.gameId!==g.id);},'Запись удалена из личного журнала.');
}
function library(){
 const editor=panel(gameEdit?'Редактировать игру':'Добавить игру','Укажи название, статус и при желании общий счётчик завершения. Счётчик вводится вручную и не изменяет Steam.');
 const current=data.games.find(g=>g.id===gameEdit)||{name:'',status:'wishlist',favorite:false,total:null,earned:null,notes:''};
 const f=form('gameForm',()=>{
  const record={id:gameEdit||C.newId(),name:val('gameName'),status:val('gameStatus'),favorite:$('gameFavorite').checked,total:numberOrNull('gameTotal'),earned:numberOrNull('gameEarned'),notes:val('gameNotes')};
  const next=C.copy(data);if(gameEdit)next.games[next.games.findIndex(x=>x.id===gameEdit)]=record;else next.games.push(record);
  const old=gameEdit;gameEdit=null;if(!commit(next,old?'Игра обновлена.':'Игра добавлена в личную библиотеку.'))gameEdit=old;
 });
 f.append(field('Название',input('gameName','text',current.name,{required:true,maxLength:120,placeholder:'Название игры'})),field('Статус',select('gameStatus',Object.entries(C.STATUS),current.status)),field('Всего достижений (необязательно)',input('gameTotal','number',current.total??'',{min:1,max:100000,step:1})),field('Получено (необязательно)',input('gameEarned','number',current.earned??'',{min:0,max:100000,step:1})),check('gameFavorite','В избранное',current.favorite),field('Заметки',area('gameNotes',current.notes),true),controls(submit(gameEdit?'Сохранить':'Добавить игру'),...(gameEdit?[button('Отмена',()=>{gameEdit=null;render();},'ghost')]:[])));editor.append(f);root.append(editor);
 const listPanel=panel('Библиотека · '+data.games.length);
 const search=input('gameSearch','search',query,{placeholder:'Поиск по названию'}),filter=select('statusFilter',[['all','Все статусы'],...Object.entries(C.STATUS)],statusFilter);
 listPanel.append(controls(field('Поиск',search),field('Статус',filter),check('favoriteFilter','Только избранное',favoriteFilter)));
 const out=node('div',undefined,'list');listPanel.append(out);root.append(listPanel);
 function draw(){
  out.replaceChildren();const totals=new Map(C.summary(data).rows.map(r=>[r.id,r]));
  const games=data.games.filter(g=>g.name.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))&&(statusFilter==='all'||g.status===statusFilter)&&(!favoriteFilter||g.favorite)).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||a.name.localeCompare(b.name,'ru'));
  if(!games.length)out.append(empty('Нет игр по выбранному фильтру.'));
  for(const g of games.slice(0,pageLimit)){
   const r=record((g.favorite?'★ ':'')+g.name),m=totals.get(g.id);r.append(badge(C.STATUS[g.status],g.status));
   if(m.total){r.append(node('small',m.earned+' / '+m.total+' · '+Math.round(100*m.earned/m.total)+'% '+(m.basis==='counter'?'(ручной счётчик)':'(по личному чек-листу)'),'muted'),progress(m.earned,m.total));}
   else r.append(node('small','Данные о достижениях пока не внесены.','muted'));
   r.append(node('span','Время: '+fmtTime(m.minutes),'muted'));if(g.notes)r.append(node('p',g.notes));
   r.append(actions(button('Изменить',()=>{gameEdit=g.id;render();$('gameName').focus();}),button(g.favorite?'Убрать ★':'В избранное ★',()=>update(d=>{d.games.find(x=>x.id===g.id).favorite=!g.favorite;},'Избранное обновлено.')),button('Достижения',()=>{selectedGame=g.id;go('achievements',true);}),button('Удалить',()=>removeGame(g),'danger')));out.append(r);
  }
  if(games.length>pageLimit)out.append(button('Показать ещё',()=>{pageLimit+=100;draw();}));
 }
 search.oninput=()=>{query=search.value;pageLimit=100;draw();};filter.onchange=()=>{statusFilter=filter.value;pageLimit=100;draw();};$('favoriteFilter').onchange=e=>{favoriteFilter=e.target.checked;pageLimit=100;draw();};draw();
}
function achievements(){
 const p=panel('Список достижений','Записывай только реально полученные достижения. Процент редкости можно внести из собственных наблюдений, он не запрашивается автоматически.');
 if(!data.games.length){p.append(empty('Сначала добавь игру в библиотеку.'),button('+ Добавить игру',()=>go('library',true),'primary'));root.append(p);}else{
  if(!data.games.some(g=>g.id===selectedGame))selectedGame=data.games[0].id;
  const chooser=select('achievementGame',gameOptions(),selectedGame);p.append(field('Игра',chooser));chooser.onchange=()=>{selectedGame=chooser.value;achievementEdit=null;render();};
  const list=data.achievements.filter(a=>a.gameId===selectedGame);
  p.append(metrics([['В чек-листе',list.length],['Получено',list.filter(a=>a.earned).length],['Редких',list.filter(a=>a.earned&&a.rarity!==null&&a.rarity<=10).length]]));
  const a=data.achievements.find(x=>x.id===achievementEdit)||{title:'',earned:false,rarity:null,earnedOn:''};
  const f=form('achievementForm',()=>{
   const owned=$('achievementEarned').checked;
   const item={id:achievementEdit||C.newId(),gameId:selectedGame,title:val('achievementTitle'),earned:owned,rarity:numberOrNull('achievementRarity'),earnedOn:owned?val('earnedOn'):''};
   const next=C.copy(data),old=achievementEdit;if(old)next.achievements[next.achievements.findIndex(x=>x.id===old)]=item;else next.achievements.push(item);achievementEdit=null;if(!commit(next,'Личное достижение записано.'))achievementEdit=old;
  });
  const chk=check('achievementEarned','Получено в реальной игре',a.earned),dateInput=input('earnedOn','date',a.earnedOn,{disabled:!a.earned});
  f.append(field('Достижение',input('achievementTitle','text',a.title,{required:true,maxLength:120})),field('Редкость (% игроков, необязательно)',input('achievementRarity','number',a.rarity??'',{min:0,max:100,step:'any'})),chk,field('Дата получения (необязательно)',dateInput),controls(submit(achievementEdit?'Сохранить':'Добавить в чек-лист'),...(achievementEdit?[button('Отмена',()=>{achievementEdit=null;render();},'ghost')]:[])));
  chk.querySelector('input').onchange=e=>{dateInput.disabled=!e.target.checked;if(e.target.checked&&!dateInput.value)dateInput.value=C.today();};
  p.append(f);
  const l=node('div',undefined,'list');if(!list.length)l.append(empty('Нет записей. Добавь достижение для этой игры.'));
  for(const item of list.slice(0,pageLimit)){const r=record(item.title,item.earnedOn);r.append(badge(item.earned?'Получено':'В процессе',item.earned?'done':''));if(item.rarity!==null)r.append(badge(item.rarity+'%',item.rarity<=10?'rare':''));
   r.append(actions(button(item.earned?'Снять локальную отметку':'Отметить полученным',()=>update(d=>{const x=d.achievements.find(t=>t.id===item.id);x.earned=!x.earned;x.earnedOn=x.earned?C.today():'';},'Личная отметка обновлена.')),button('Изменить',()=>{achievementEdit=item.id;render();$('achievementTitle').focus();}),button('Удалить',()=>{if(confirm('Удалить это достижение из локального списка?')){achievementEdit=null;update(d=>d.achievements=d.achievements.filter(x=>x.id!==item.id),'Запись удалена.');}},'danger')));l.append(r);
  }if(list.length>pageLimit)l.append(button('Показать ещё',()=>{pageLimit+=100;render();}));p.append(l);root.append(p);
 }
 const goals=panel('Цели и планы','Создай цель по игре или общий план; срок необязателен.');const g=data.goals.find(x=>x.id===goalEdit)||{title:'',gameId:'',done:false,due:''};
 const f=form('goalForm',()=>{
  const item={id:goalEdit||C.newId(),title:val('goalTitle'),gameId:val('goalGame'),due:val('goalDue'),done:$('goalDone').checked};
  const next=C.copy(data),old=goalEdit;if(old)next.goals[next.goals.findIndex(x=>x.id===old)]=item;else next.goals.push(item);goalEdit=null;if(!commit(next,'Цель сохранена.'))goalEdit=old;
 });
 f.append(field('Название цели',input('goalTitle','text',g.title,{required:true,maxLength:200})),field('Игра',select('goalGame',gameOptions(true),g.gameId)),field('Срок',input('goalDue','date',g.due)),check('goalDone','Выполнена',g.done),controls(submit(goalEdit?'Сохранить':'Добавить цель'),...(goalEdit?[button('Отмена',()=>{goalEdit=null;render();},'ghost')]:[])));goals.append(f);
 const l=node('div',undefined,'list');if(!data.goals.length)l.append(empty('Пока нет целей.'));
 for(const item of [...data.goals].sort((a,b)=>Number(a.done)-Number(b.done)||a.due.localeCompare(b.due)).slice(0,pageLimit)){
  const r=record(item.title,item.due?'До '+item.due:'Без срока');r.append(badge(item.done?'Выполнена':item.due&&item.due<C.today()?'Просрочена':'В работе',item.done?'done':''),node('span',gameName(item.gameId),'muted'));r.append(actions(button(item.done?'Вернуть в работу':'Готово',()=>update(d=>{const x=d.goals.find(t=>t.id===item.id);x.done=!x.done;},'Цель обновлена.')),button('Изменить',()=>{goalEdit=item.id;render();$('goalTitle').focus();}),button('Удалить',()=>{if(confirm('Удалить эту цель?')){goalEdit=null;update(d=>d.goals=d.goals.filter(x=>x.id!==item.id),'Цель удалена.');}},'danger')));l.append(r);
 }
 if(data.goals.length>pageLimit)l.append(button('Показать ещё',()=>{pageLimit+=100;render();}));goals.append(l);root.append(goals);
}
function diary(){
 const p=panel(sessionEdit?'Изменить сессию':'Записать игровую сессию','Учитывается только время, которое ты сам внес в дневник.');
 if(!data.games.length)p.append(empty('Добавь хотя бы одну игру.'),button('Перейти в библиотеку',()=>go('library',true),'primary'));
 else{
  const s=data.sessions.find(x=>x.id===sessionEdit)||{date:dayFilter||C.today(),gameId:selectedGame&&data.games.some(g=>g.id===selectedGame)?selectedGame:data.games[0].id,minutes:'',notes:''};
  const f=form('sessionForm',()=>{
   const entry={id:sessionEdit||C.newId(),date:val('sessionDate'),gameId:val('sessionGame'),minutes:Number(val('sessionMinutes')),notes:val('sessionNotes')};
   const next=C.copy(data),old=sessionEdit;if(old)next.sessions[next.sessions.findIndex(x=>x.id===old)]=entry;else next.sessions.push(entry);
   sessionEdit=null;selectedGame=entry.gameId;diaryMonth=entry.date.slice(0,7);if(!commit(next,'Игровая сессия записана.'))sessionEdit=old;
  });
  f.append(field('Дата',input('sessionDate','date',s.date,{required:true})),field('Игра',select('sessionGame',gameOptions(),s.gameId)),field('Минуты',input('sessionMinutes','number',s.minutes,{required:true,min:1,max:1440,step:1,placeholder:'60'})),field('Заметки',area('sessionNotes',s.notes),true),controls(submit(sessionEdit?'Сохранить':'Добавить сессию'),...(sessionEdit?[button('Отмена',()=>{sessionEdit=null;render();},'ghost')]:[])));p.append(f);
 }root.append(p);
 const grid=node('div',undefined,'columns'),cal=panel('Календарь');const head=node('div',undefined,'calendar-head');
 const shift=n=>{const d=new Date(diaryMonth+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);const next=d.toISOString().slice(0,7);if(next<'1900-01'||next>'2199-12')return;diaryMonth=next;dayFilter='';render();};
 head.append(button('‹',()=>shift(-1),'secondary','previousMonth'),node('strong',new Intl.DateTimeFormat('ru',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(diaryMonth+'-01T00:00:00Z'))),button('›',()=>shift(1),'secondary','nextMonth'));cal.append(head);
 const calendar=C.calendar(data,diaryMonth),cells=node('div',undefined,'calendar-grid');
 for(const day of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])cells.append(node('span',day,'weekday'));
 for(let i=0;i<calendar.offset;i++)cells.append(node('span'));
 for(const d of calendar.days){const b=button('',()=>{dayFilter=d.date;pageLimit=100;render();},'day'+(d.count?' active':''));b.dataset.day=d.date;b.setAttribute('aria-label',d.date+' · '+fmtTime(d.minutes));b.setAttribute('aria-pressed',String(dayFilter===d.date));b.append(node('span',Number(d.date.slice(-2))),node('small',d.count?fmtTime(d.minutes):''));cells.append(b);}
 cal.append(cells,button('Показать все сессии',()=>{dayFilter='';render();},'ghost'));
 const chart=panel('Динамика времени','Выбери дни, недели или месяцы и диапазон дат.');
 const filters=form('chartFilter',()=>{const newFrom=val('rangeFrom'),newTo=val('rangeTo'),newPeriod=val('chartPeriod');C.timeline(data,newPeriod,newFrom,newTo);from=newFrom;to=newTo;period=newPeriod;render();});
 filters.append(field('От',input('rangeFrom','date',from,{required:true})),field('До',input('rangeTo','date',to,{required:true})),field('Группировка',select('chartPeriod',[['day','По дням'],['week','По неделям'],['month','По месяцам']],period)),submit('Показать'));chart.append(filters);const s=C.summary(data,from,to);const series=C.timeline(data,period,from,to);chart.append(metrics([['Время',fmtTime(s.minutes)],['Дней',s.days]]),bars(series.slice(-366),{label:r=>r.period,limit:366}));if(series.length>366)chart.append(node('p','Показаны последние 366 интервалов. Для подробностей сузь диапазон или выбери более крупную группировку.','muted'));
 grid.append(cal,chart);root.append(grid);
 const lp=panel(dayFilter?'Сессии · '+dayFilter:'Все игровые сессии'),list=node('div',undefined,'list');
 const sessions=[...data.sessions].filter(x=>!dayFilter||x.date===dayFilter).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
 if(!sessions.length)list.append(empty('Нет записей за выбранный период.'));
 for(const item of sessions.slice(0,pageLimit)){const r=record(gameName(item.gameId),item.date);r.append(badge(fmtTime(item.minutes)));if(item.notes)r.append(node('p',item.notes));r.append(actions(button('Изменить',()=>{sessionEdit=item.id;render();$('sessionDate').focus();}),button('Удалить',()=>{if(confirm('Удалить эту сессию из дневника?')){sessionEdit=null;update(d=>d.sessions=d.sessions.filter(x=>x.id!==item.id),'Сессия удалена.');}},'danger')));list.append(r);}
 if(sessions.length>pageLimit)list.append(button('Показать ещё',()=>{pageLimit+=100;render();}));lp.append(list);root.append(lp);
}
function download(name,blob){const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function renderHistory(){
 const p=panel('Снимки прогресса','Фиксируются только локальные записи: счётчики достижений, статусы и минуты по играм. Настройки Steam и аккаунт не сохраняются.');
 const f=form('snapshotForm',()=>{const label=val('snapshotLabel').trim()||'Снимок '+C.today();update(d=>d.snapshots.push(C.makeSnapshot(d,label)),'Снимок сохранён.');});f.append(field('Название снимка',input('snapshotLabel','text','',{placeholder:'Например, итоги недели',maxLength:80})),submit('+ Сделать снимок'));p.append(f);
 const list=node('div',undefined,'list');if(!data.snapshots.length)list.append(empty('Создай первый снимок, чтобы позже сравнить прогресс.'));
 for(const s of [...data.snapshots].reverse()){
  const r=record(s.label,new Date(s.at).toLocaleString('ru'));r.append(node('span',s.rows.length+' игр','muted'),actions(button('Удалить',()=>{if(confirm('Удалить только этот снимок?')){if(compareA===s.id)compareA='';if(compareB===s.id)compareB='';update(d=>d.snapshots=d.snapshots.filter(x=>x.id!==s.id),'Снимок удалён.');}},'danger')));list.append(r);
 }p.append(list);root.append(p);
 if(data.snapshots.length>=2){
  const comp=panel('Сравнить снимки','Изменения относятся к локальному дневнику. Если источник счётчика изменился, сравнение достижений не считается сопоставимым.');
  const opts=data.snapshots.map(s=>[s.id,s.label]);if(!opts.some(x=>x[0]===compareA))compareA=opts[0][0];if(!opts.some(x=>x[0]===compareB))compareB=opts.at(-1)[0];
  const a=select('compareA',opts,compareA),b=select('compareB',opts,compareB);comp.append(controls(field('Было',a),field('Стало',b)));a.onchange=()=>{compareA=a.value;render();};b.onchange=()=>{compareB=b.value;render();};
  const rows=C.compare(data.snapshots.find(s=>s.id===compareA),data.snapshots.find(s=>s.id===compareB));
  const table=node('table',undefined,'snapshot-table'),head=node('tr');for(const name of ['Игра','Время, мин','Достижения','Статус'])head.append(node('th',name));table.append(append(node('thead'),head));const body=node('tbody');
  for(const r of rows){const tr=node('tr');tr.append(node('td',r.name+(r.type==='added'?' · новая':r.type==='removed'?' · удалена':'')),node('td',delta(r.minutes),r.minutes>0?'positive':r.minutes<0?'negative':''),node('td',r.basisChanged?'Несопост.':delta(r.earned)+' / '+delta(r.total)),node('td',r.before===r.after?C.STATUS[r.after]:(C.STATUS[r.before]||'—')+' → '+(C.STATUS[r.after]||'—')));body.append(tr);}table.append(body);comp.append(table);root.append(comp);
 }
 const backup=panel('Резервная копия','JSON включает твои заметки, игры, цели, сессии и снимки. Храни файл у себя. Для другого устройства выбери этот JSON и подтверди замену данных.');
 backup.append(button('Скачать резервную копию JSON',()=>{try{download('sam-gaming-studio-backup.json',new Blob([C.serialize(data)],{type:'application/json'}));notice('Резервная копия подготовлена.');}catch(e){notice(e.message,true);}},'primary','exportBackup'));
 const file=input('backupFile','file','',{accept:'.json,application/json'}),preview=node('p','Файл не выбран','muted');preview.id='backupPreview';
 const restore=button('Заменить текущие записи',()=>{if(!pendingBackup||!confirm('Заменить все текущие записи и снимки данными из проверенного JSON? Отмена после замены невозможна без резервной копии.'))return;const payload=pendingBackup;pendingBackup=null;pendingCSV=null;gameEdit=sessionEdit=achievementEdit=goalEdit=null;if(!commit(payload,'Резервная копия восстановлена.'))pendingBackup=payload;},'primary','restoreBackup');
 restore.disabled=!pendingBackup;if(pendingBackup)preview.textContent=pendingBackup.games.length+' игр, '+pendingBackup.sessions.length+' сессий, '+pendingBackup.snapshots.length+' снимков. Текущие записи не изменены.';
 file.onchange=async()=>{const seq=++importSeq;pendingBackup=null;restore.disabled=true;const f=file.files[0];if(!f)return;try{if(f.size>C.LIMITS.bytes)throw Error('Файл больше 4 МиБ.');const parsed=C.parseBackup(await f.text());if(seq!==importSeq||!file.isConnected)return;pendingBackup=parsed;preview.textContent=parsed.games.length+' игр, '+parsed.sessions.length+' сессий, '+parsed.snapshots.length+' снимков. Текущие записи не изменены.';restore.disabled=false;}catch(e){if(seq===importSeq&&file.isConnected)preview.textContent=e.message;}};
 backup.append(field('Выбрать JSON',file),preview,restore);
 const csv=panel('Импорт старого дневника CSV','Поддерживается формат прежнего инструмента: date,game,minutes,notes. Повторные совпадающие записи пропускаются.');
 const csvFile=input('csvFile','file','',{accept:'.csv,text/csv'}),csvPreview=node('p','Файл не выбран','muted');csvPreview.id='csvPreview';
 const apply=button('Добавить проверенные записи',()=>{if(!pendingCSV)return;if(pendingCSV.base!==C.serialize(data)){pendingCSV=null;render();notice('Данные изменились. Выбери CSV повторно.',true);return;}if(!confirm('Добавить '+pendingCSV.added+' сессий и '+pendingCSV.newGames+' игр?'))return;
  const next=pendingCSV.data;pendingCSV=null;commit(next,'Импорт CSV завершён.');},'primary','applyCSV');apply.disabled=!pendingCSV||!pendingCSV.added;
 if(pendingCSV)csvPreview.textContent='Новых сессий: '+pendingCSV.added+' · Игр: '+pendingCSV.newGames+' · Повторов: '+pendingCSV.skipped;
 csvFile.onchange=async()=>{const seq=++importSeq;pendingCSV=null;apply.disabled=true;const f=csvFile.files[0];if(!f)return;try{if(f.size>C.LIMITS.bytes)throw Error('CSV больше 4 МиБ.');const result=C.importCSV(data,await f.text());if(seq!==importSeq||!csvFile.isConnected)return;pendingCSV={...result,base:C.serialize(data)};csvPreview.textContent='Новых сессий: '+result.added+' · Игр: '+result.newGames+' · Повторов: '+result.skipped;apply.disabled=!result.added;}catch(e){if(seq===importSeq&&csvFile.isConnected)csvPreview.textContent=e.message;}};
 csv.append(field('Выбрать CSV',csvFile),csvPreview,apply);root.append(backup,csv);
}
function playerCard(){
 const p=panel('Карточка игрока','Скачай изображение PNG с выбранным псевдонимом и общей статистикой. Заметки, идентификаторы аккаунтов и списки достижений на изображение не попадают.');
 const alias=input('cardAlias','text','',{maxLength:28,placeholder:'Gamer'}),include=check('includeTop','Показать название самой активной игры',false),canvas=node('canvas',undefined,'card-preview');canvas.id='playerCard';canvas.width=1080;canvas.height=608;canvas.setAttribute('aria-label','Предпросмотр карточки игрока');
 function draw(){
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const s=C.summary(data),name=alias.value.trim()||'Gamer',top=sortedRows(s.rows).find(r=>r.minutes>0);
  const bg=ctx.createLinearGradient(0,0,1080,608);bg.addColorStop(0,'#112434');bg.addColorStop(.63,'#194958');bg.addColorStop(1,'#0b172b');ctx.fillStyle=bg;ctx.fillRect(0,0,1080,608);
  for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(1030,70,100+45*i,0,Math.PI*2);ctx.strokeStyle='rgba(89,229,189,.15)';ctx.lineWidth=2;ctx.stroke();}
  const write=(text,x,y,size,color,weight=600,max=980)=>{ctx.font=weight+' '+size+'px system-ui, sans-serif';ctx.fillStyle=color;let str=String(text);while(ctx.measureText(str).width>max&&str.length>1)str=str.slice(0,-2)+'…';ctx.fillText(str,x,y);};
  write('MIL1N / SAM GAMING STUDIO',54,72,23,'#59e5bd',750);write(name,54,151,66,'#eaf4fb',800,920);write('ЛИЧНАЯ ИГРОВАЯ СТАТИСТИКА',54,195,20,'#a5bacd',650);
  const blocks=[['ИГРЫ',String(s.games)],['ВРЕМЯ',fmtTime(s.minutes)],['ДОСТИЖЕНИЯ',s.earned+' / '+s.total],['ЦЕЛИ',s.goalsDone+' / '+s.goals]];
  blocks.forEach(([label,value],i)=>{const x=54+(i%2)*495,y=237+Math.floor(i/2)*126;ctx.fillStyle='rgba(7,25,40,.72)';ctx.fillRect(x,y,475,105);write(label,x+20,y+30,17,'#91afc3',650);write(value,x+20,y+78,35,'#59e5bd',800,434);});
  write(include.querySelector('input').checked&&top?'Самая активная: '+top.name:'Данные из личного дневника, не профиль Steam.',54,547,20,'#bcd3de',600,960);
  write('SAM Gaming Studio • '+C.today(),54,582,15,'#91afc3',500);
 }
 alias.oninput=draw;include.querySelector('input').onchange=draw;p.append(field('Псевдоним (необязательно)',alias),include,canvas,button('Скачать карточку PNG',()=>{draw();canvas.toBlob(blob=>{if(blob)download('sam-player-card.png',blob);else notice('Не удалось создать PNG.',true);},'image/png');},'primary','downloadCard'));root.append(p);draw();
}
render();
window.addEventListener('storage',e=>{
 if(e.key!==STORAGE||!e.newValue)return;
 try{const updated=C.parseBackup(e.newValue);if(demoMode){realData=updated;return;}data=updated;pendingCSV=pendingBackup=null;gameEdit=sessionEdit=achievementEdit=goalEdit=null;render();notice('Данные изменены в другой вкладке.');}catch{notice('Не удалось прочитать данные другой вкладки.',true);}
});
