const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('./studio-core');
function fixture(){
 const d=C.blank();
 d.games=[{id:'a',name:'Alpha',status:'playing',favorite:true,total:10,earned:7,notes:'<private>'},{id:'b',name:'Beta',status:'completed',favorite:false,total:null,earned:null,notes:''}];
 d.achievements=[{id:'a1',gameId:'a',title:'Rare',earned:true,rarity:5.1,earnedOn:'2026-01-02'},{id:'b1',gameId:'b',title:'Badge',earned:true,rarity:null,earnedOn:''},{id:'b2',gameId:'b',title:'Next',earned:false,rarity:8,earnedOn:''}];
 d.goals=[{id:'g1',gameId:'a',title:'Finish',done:false,due:'2026-02-01'},{id:'g2',gameId:'',title:'Record sessions',done:true,due:''}];
 d.sessions=[{id:'s1',gameId:'a',date:'2026-01-03',minutes:60,notes:'one'},{id:'s2',gameId:'a',date:'2026-01-05',minutes:45,notes:''},{id:'s3',gameId:'b',date:'2026-02-01',minutes:15,notes:'two'}];
 return d;
}
test('empty schema round-trip',()=>assert.deepEqual(C.parseBackup(C.serialize(C.blank())),C.blank()));
test('manual counters and checklist remain independent; rarity and goals correctly summarized',()=>{
 const s=C.summary(C.validate(fixture()));
 assert.equal(s.minutes,120);assert.equal(s.sessions,3);assert.equal(s.games,2);assert.equal(s.played,2);assert.equal(s.completed,1);assert.equal(s.rare,1);assert.equal(s.rarest[0].title,'Rare');
 assert.equal(s.total,12);assert.equal(s.earned,8);assert.equal(s.percent,66.7);assert.equal(s.goalsDone,1);
 assert.equal(s.rows[0].basis,'counter');assert.equal(s.rows[1].basis,'checklist');assert.equal(s.rows[1].earned,1);
});
test('date filters inclusive and only affect playtime',()=>{
 const s=C.summary(fixture(),'2026-01-03','2026-01-05');
 assert.equal(s.minutes,105);assert.equal(s.days,2);assert.equal(s.total,12);assert.throws(()=>C.summary(fixture(),'2026-02-01','2026-01-01'));
});
test('days/weeks/months with missing daily dates and Monday boundary',()=>{
 const d=fixture();assert.deepEqual(C.timeline(d,'day','2026-01-03','2026-01-05'),[{period:'2026-01-03',minutes:60},{period:'2026-01-04',minutes:0},{period:'2026-01-05',minutes:45}]);
 assert.deepEqual(C.timeline(d,'week').map(x=>x.period),['2025-12-29','2026-01-05','2026-01-26']);
 assert.deepEqual(C.timeline(d,'month').map(x=>x.minutes),[105,15]);
});
test('month calendar leap year, UTC weekdays and aggregate day minutes',()=>{
 const d=fixture();d.sessions.push({...d.sessions[0],id:'s4',minutes:15});
 const cal=C.calendar(d,'2026-01');assert.equal(cal.offset,3);assert.equal(cal.days.length,31);assert.equal(cal.days[2].minutes,75);assert.equal(cal.days[2].count,2);assert.equal(C.calendar(d,'2024-02').days.length,29);
 assert.throws(()=>C.calendar(d,'2026-13'));
});
test('snapshots are independent and compare new/removed games and counter source changes',()=>{
 const d=fixture(),a=C.makeSnapshot(d,'Before','2026-01-02T10:00:00.000Z');
 d.games[0].earned=9;d.sessions.push({...d.sessions[0],id:'s4',minutes:20});d.games[1].total=3;d.games[1].earned=1;
 const b=C.makeSnapshot(d,'After','2026-01-03T10:00:00.000Z');const rows=C.compare(a,b);
 assert.equal(rows[0].minutes,20);assert.equal(rows[0].earned,2);assert.equal(rows[1].basisChanged,true);assert.equal(a.rows[0].earned,7);
 const short=C.copy(b);short.rows=short.rows.filter(x=>x.id==='a');assert.equal(C.compare(a,short).find(x=>x.id==='b').type,'removed');
});
test('backup preserves data exactly, with no executable interpretation of user text',()=>{
 const d=fixture();d.snapshots.push(C.makeSnapshot(d,'Week'));
 assert.deepEqual(C.parseBackup(C.serialize(d)),d);assert.equal(C.parseBackup(C.serialize(d)).games[0].notes,'<private>');
});
test('JSON import refuses wrong format/version, malformed and oversized data',()=>{
 assert.throws(()=>C.parseBackup('{}'));assert.throws(()=>C.parseBackup('{'));assert.throws(()=>C.parseBackup(' '.repeat(C.LIMITS.bytes+1)));const d=fixture();d.version=2;assert.throws(()=>C.validate(d));
});
test('invalid status, duplicate game id/name, prototype IDs, malformed counters and orphan refs rejected',()=>{
 for(const bad of [
  d=>d.games[0].status='unknown',d=>d.games[1].id='a',d=>d.games[1].name='ALPHA',d=>d.games[0].id='__proto__',
  d=>d.games[0].total=5,d=>d.games[0].earned=null,d=>d.games[0].favorite='true',
  d=>d.sessions[0].gameId='x',d=>d.goals[0].gameId='x',d=>d.achievements[0].gameId='x',
  d=>d.achievements[0].rarity=101,d=>d.achievements[0].earned=false,d=>d.sessions[0].minutes=1441,
  d=>d.sessions[0].minutes=1.5,d=>d.sessions[0].date='2026-02-30',d=>d.goals[0].due='2026-01-00',
  d=>d.snapshots=[{id:'snap',at:'invalid',label:'S',rows:[]}],
 ]) {const d=fixture();bad(d);assert.throws(()=>C.validate(d));}
});
test('CSV supports BOM, CRLF, quoted commas, escaped quotes, multiline notes',()=>{
 const rows=C.parseCSV('\uFEFFdate,game,minutes,notes\r\n2026-01-01,"Space, Game",45,"A ""quoted"" note\nnext"\r\n');
 assert.deepEqual(rows,[{date:'2026-01-01',game:'Space, Game',minutes:45,notes:'A "quoted" note\nnext'}]);
});
test('CSV import preview leaves original unchanged, matches game names, skips exact duplicate rows',()=>{
 const d=fixture(),csv='date,game,minutes,notes\n2026-01-03,ALPHA,60,one\n2026-02-05,Gamma,120,new\n2026-02-05,gamma,120,new\n';
 const r=C.importCSV(d,csv);
 assert.equal(r.added,1);assert.equal(r.skipped,2);assert.equal(r.newGames,1);assert.equal(d.games.length,2);assert.equal(d.sessions.length,3);assert.equal(r.data.games.length,3);assert.equal(r.data.sessions.length,4);
 assert.equal(C.importCSV(r.data,csv).added,0);
});
test('CSV malformed headers, extra columns, unterminated quotes, junk after quotes, impossible time and dates rejected',()=>{
 for(const content of ['game,time\nA,2','date,game,minutes,notes\n2026-01-02,A,2,hi,x','date,game,minutes,notes\n2026-01-02,A,2,"n','date,game,minutes,notes\n2026-01-02,"A"x,2,n','date,game,minutes,notes\n2026-01-02,A,-1,n','date,game,minutes,notes\n2026-02-30,A,5,n','date,game,minutes,notes\n2026-01-02,A,1e2,n']){
  assert.throws(()=>C.parseCSV(content));
 }
});
test('dates and utilities operate with calendar days regardless of timezone',()=>{
 assert.equal(C.daysBefore('2026-03-01',1),'2026-02-28');assert.equal(C.daysBefore('2024-03-01',1),'2024-02-29');assert.equal(C.daysBefore('2026-01-01',1),'2025-12-31');
 assert.throws(()=>C.date('2026-01-1'));assert.throws(()=>C.date('2026-04-31'));
});
test('demo consists solely of fictional local input and validates',()=>{const d=C.demo();assert.equal(d.games.length,4);assert.deepEqual(C.validate(d),d);});
