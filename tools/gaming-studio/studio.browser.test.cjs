const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const C=require('./studio-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const c=await browser.newContext({viewport:{width:1366,height:900},acceptDownloads:true,reducedMotion:'reduce'}),p=await c.newPage();
  const errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(process.env.BASE_URL||'file:'))network.push(r.url());});p.setDefaultTimeout(7500);
  const url=process.env.BASE_URL||pathToFileURL(path.join(__dirname,'index.html')).href;
  await p.goto(url);await p.waitForSelector('.hero');
  const db=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('mil1n-sam-gaming-studio-v1')));
  const click=s=>p.click(s),tab=id=>click('[data-tab='+id+']'),text=s=>p.innerText(s),btn=name=>p.locator('#workspace').getByRole('button',{name,exact:true});
  p.once('dialog',d=>d.accept());await btn('Показать демоданные').click();assert.ok(await p.locator('#demoBanner').isVisible());assert.equal(await db(),null);await click('#exitDemo');assert.equal(await db(),null);assert.ok(await p.locator('#demoBanner').isHidden());
  await tab('library');await p.fill('#gameName','Test Game');await p.selectOption('#gameStatus','playing');await p.fill('#gameTotal','10');await p.fill('#gameEarned','5');await p.fill('#gameNotes','<script>private</script>');await btn('Добавить игру').click();
  assert.equal((await db()).games.length,1);assert.equal(await p.locator('#workspace script').count(),0);assert.match(await text('#workspace'),/5 \/ 10/);
  await btn('В избранное ★').click();await p.check('#favoriteFilter');assert.match(await text('#workspace .record'),/Test Game/);
  await p.fill('#gameSearch','nothing');assert.match(await text('#workspace'),/Нет игр по выбранному фильтру/);await p.fill('#gameSearch','Test');
  await btn('Изменить').click();await p.selectOption('#gameStatus','completed');await btn('Сохранить').click();assert.equal((await db()).games[0].status,'completed');console.log('PASS library add/edit/search/favorite, HTML-safe notes');
  await tab('achievements');await p.fill('#achievementTitle','Rare trophy');await p.fill('#achievementRarity','5.2');await p.check('#achievementEarned');await btn('Добавить в чек-лист').click();assert.equal((await db()).achievements[0].earned,true);
  await p.fill('#goalTitle','Finish campaign');await p.selectOption('#goalGame',(await db()).games[0].id);await btn('Добавить цель').click();await btn('Готово').click();assert.equal((await db()).goals[0].done,true);
  console.log('PASS checklist rarity and personal goals');
  const today=C.today();await tab('diary');await p.fill('#sessionDate',today);await p.fill('#sessionMinutes','60');await p.fill('#sessionNotes','chapter');await btn('Добавить сессию').click();
  assert.equal((await db()).sessions.length,1);await click('[data-day="'+today+'"]');assert.match(await text('#workspace'),/Сессии ·/);await p.selectOption('#chartPeriod','week');await btn('Показать').click();assert.match(await text('#workspace'),/1 ч 0 мин/);
  console.log('PASS session, date calendar, grouped analytics');
  await tab('history');await p.fill('#snapshotLabel','Before');await btn('+ Сделать снимок').click();
  await tab('diary');await p.fill('#sessionDate',today);await p.fill('#sessionMinutes','30');await btn('Добавить сессию').click();
  await tab('history');await p.fill('#snapshotLabel','After');await btn('+ Сделать снимок').click();
  assert.equal((await db()).snapshots.length,2);assert.match(await text('.snapshot-table'),/\+30/);console.log('PASS snapshot compare');
  let dl=p.waitForEvent('download');await click('#exportBackup');let d=await dl;const backup=JSON.parse(await fs.readFile(await d.path(),'utf8'));assert.equal(backup.sessions.length,2);
  await p.locator('#backupFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});await p.waitForFunction(()=>document.querySelector('#backupPreview').textContent.includes('не резервная'));assert.ok(await p.locator('#restoreBackup').isDisabled());
  const changed=C.copy(backup);changed.games[0].name='Restored Game';await p.locator('#backupFile').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(changed))});await p.waitForFunction(()=>!document.querySelector('#restoreBackup').disabled);assert.equal((await db()).games[0].name,'Test Game');
  p.once('dialog',d=>d.dismiss());await click('#restoreBackup');assert.equal((await db()).games[0].name,'Test Game');
  p.once('dialog',d=>d.accept());await click('#restoreBackup');assert.equal((await db()).games[0].name,'Restored Game');console.log('PASS backup download, invalid no mutation, cancellation, restore');
  const csv='date,game,minutes,notes\n'+today+',Restored Game,60,chapter\n'+today+',Another Game,12,note\n';
  await p.locator('#csvFile').setInputFiles({name:'sessions.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await p.waitForFunction(()=>!document.querySelector('#applyCSV').disabled);assert.match(await text('#csvPreview'),/Повторов: 1/);assert.equal((await db()).sessions.length,2);
  p.once('dialog',d=>d.accept());await click('#applyCSV');assert.equal((await db()).sessions.length,3);assert.equal((await db()).games.length,2);
  await p.locator('#csvFile').setInputFiles({name:'same.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await p.waitForFunction(()=>document.querySelector('#csvPreview').textContent.includes('Повторов: 2'));assert.ok(await p.locator('#applyCSV').isDisabled());console.log('PASS existing diary CSV, preview and exact duplicates');
  await tab('card');await p.fill('#cardAlias','Player');await p.check('#includeTop');dl=p.waitForEvent('download');await click('#downloadCard');d=await dl;const png=await fs.readFile(await d.path());assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(png.length>12000);console.log('PASS local PNG card export');
  for(const width of [1366,390,320]){await p.setViewportSize({width,height:844});for(const id of ['dashboard','library','achievements','diary','history','card']){await tab(id);const size=await p.evaluate(()=>document.documentElement.scrollWidth);assert.equal(size,width,id+' width '+width);}}
  console.log('PASS responsive 1366/390/320 across all six pages');
  if(url.startsWith('file:'))await c.setOffline(true);
  await p.reload();await p.waitForSelector('.hero');assert.equal((await db()).games.length,2);assert.equal((await db()).sessions.length,3);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);console.log('PASS persistence, no external requests, direct offline file launch');
  await c.close();
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
