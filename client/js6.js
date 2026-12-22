/* ==== v1.15.0 games: daily goal, streak savers, badges, crowns, combos, missions, leaderboard, houses, daily challenge ==== */
const HOUSE_C=[['#c99700','🟨'],['#ce1126','🟥'],['#006b3f','🟩'],['#0b3d91','🟦']];
const houseName=h=>((S.game&&S.game.hn)||['Gold','Red','Green','Blue'])[h]||'';
const houseTag=h=>h==null||!HOUSE_C[h]?'':`<span class="hdot" style="--hc:${HOUSE_C[h][0]}" title="${esc(houseName(h))} house">${HOUSE_C[h][1]}</span>`;
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
/* ---- pop-ups (badges, goal, missions) wait until a quiz is finished ---- */
const POPS=[];
function flushPops(){if(S.inQuiz||!POPS.length||document.querySelector('.modal.gpop'))return;
  let list=POPS.splice(0,POPS.length);const m=document.createElement('div');m.className='modal gpop';m.setAttribute('role','dialog');m.setAttribute('aria-label','Well done');
  const one=list.length===1?list[0]:null;
  m.innerHTML=`<div class="ntpop"><div class="gpe">${one?one.e:'🎉'}</div><h2>${one?esc(one.t):'You have '+list.length+' new things!'}</h2>${one?`<p>${esc(one.d)}</p>`:`<div class="gplist">${list.map(x=>`<div><span>${x.e}</span><b>${esc(x.t)}</b><small>${esc(x.d)}</small></div>`).join('')}</div>`}<div class="actions" style="justify-content:center"><button class="btn primary" id="gpx">Yay! 🎉</button></div></div>`;
  document.body.appendChild(m);confetti();beep('win');const b=m.querySelector('#gpx');b.focus();b.onclick=()=>{m.remove();flushPops()}}
/* ---- combos ---- */
const comboBonus=b=>b>=10?6:b>=5?3:b>=3?1:0;
function comboFlash(n){const add={3:1,5:2,10:3}[n];const el=document.createElement('div');el.className='comboflash';el.setAttribute('role','status');el.textContent=`🔥 ${n} in a row! +${add} ⭐`;document.body.appendChild(el);beep('star');setTimeout(()=>el.remove(),1600)}
function saveCombo(key,best){const v=comboBonus(best||0),cb=P().cb=P().cb||{};if(v>(cb[key]||0))cb[key]=v}
const comboLine=b=>b>=3?`<p class="cmbl">🔥 Best run: <b>${b} right in a row</b> · combo bonus ${comboBonus(b)} ⭐ <small>(counted once for each lesson)</small></p>`:'';
/* ---- crowns: best topic-test score (90% Gold, 70% Silver, 50% Bronze) ---- */
const crownOf=p=>p>=90?{e:'🥇',n:'Gold',k:'g'}:p>=70?{e:'🥈',n:'Silver',k:'s'}:p>=50?{e:'🥉',n:'Bronze',k:'b'}:{e:'',n:'',k:''};
function topicBest(t){let b=null;for(const l of t.test){const r=(P().lessons||{})[l.id];if(r&&r.bp!=null)b=Math.max(b==null?0:b,r.bp)}return b}
function crownChip(t){if(!t.test.length)return'';const b=topicBest(t);if(b==null)return'';const c=crownOf(b);return c.k?`<span class="crown ${c.k}">${c.e} ${c.n} crown</span>`:`<span class="crown no">Best ${b}%: try again</span>`}
function crownSummary(tp){const w=tp.filter(t=>t.test.length);if(!w.length)return'';const n={g:0,s:0,b:0};let todo=0;w.forEach(t=>{const b=topicBest(t);if(b==null||b<50)todo++;else n[crownOf(b).k]++});
  return `<div class="crowns"><b>👑 My crowns</b><span>🥇 ${n.g}</span><span>🥈 ${n.s}</span><span>🥉 ${n.b}</span><small>${todo?plural(todo,'topic test')+' still to win. ':''}Score 50% for Bronze, 70% for Silver, 90% for Gold.</small></div>`}
function crownLine(t){if(!t.test.length)return'';const b=topicBest(t);if(b==null)return'<p class="lede">👑 Take the topic test to win a crown.</p>';const c=crownOf(b);
  return `<p class="lede">${c.k?`${c.e} <b>${c.n} crown</b> · `:''}best test score ${b}%${b<90?` · ${b<50?'50% for Bronze':b<70?'70% for Silver':'90% for Gold'}`:''}</p>`}
function crownResult(pct,bp){const c=crownOf(pct);if(!c.k)return `<p class="cmbl">👑 Score 50% or more to win a crown for this topic.</p>`;return pct>=bp?`<p class="cmbl">${c.e} You won a <b>${c.n} crown</b> for this topic!</p>`:`<p class="cmbl">Your best is still ${bp}% ${crownOf(bp).e}</p>`}
/* ---- daily goal ---- */
const goalOf=()=>[10,20,30,50].includes(P().goal)?P().goal:20;
const todayStars=()=>(((P().days||{})[dayKey()]||{}).s)||0;
function goalStat(){const g=goalOf(),s=todayStars(),pc=Math.min(100,Math.round(100*s/g));return `<div class="stat"><b>🎯 ${Math.min(s,g)}/${g}</b><small>${s>=g?'goal reached!':'today\'s goal'}</small><span class="sprog"><i style="width:${pc}%"></i></span></div>`}
function goalPanel(){const g=goalOf();return `<div class="panel"><h3>🎯 My daily goal</h3><p class="hint">How many stars do you want to earn each day? Reach your goal on 3 days and you earn a <b>streak saver 🛡️</b>. A streak saver keeps your streak safe if you miss a day (you can keep 2).</p><div class="chips" role="radiogroup">${[[10,'Easy'],[20,'Steady'],[30,'Keen'],[50,'Super']].map(([v,l])=>`<button class="cchip pick ${g===v?'ok':''}" role="radio" aria-checked="${g===v}" data-goal="${v}">${v} ⭐ ${l}</button>`).join('')}</div><p class="meta">Streak savers: ${'🛡️'.repeat((P().streak||{}).f||0)||'none yet'}</p></div>`}
function wireGoal(after){app.querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>{P().goal=+b.dataset.goal;queueSave();toast('Daily goal: '+b.dataset.goal+' stars');after()})}
function checkGoal(){const g=goalOf(),d=day_(),t=dayKey();if((d.s||0)<g)return;const s=P().streak=P().streak||{d:'',n:0};if(s.gd===t)return;
  touchStreak();s.gd=t;P().gn=(P().gn||0)+1;s.g=(s.g||0)+1;let x='';if(s.g>=3){s.g=0;if((s.f||0)<2){s.f=(s.f||0)+1;x=' You earned a streak saver 🛡️. It keeps your streak safe if you miss a day.'}}
  POPS.push({e:'🎯',t:'Daily goal reached!',d:`You earned ${g} stars today.`+x})}
/* ---- badges ---- */
const BADGES=[
 ['read1','📖','First steps','Read your first mini-lesson',c=>c.reads>=1],['read10','📚','Bookworm','Read 10 mini-lessons',c=>c.reads>=10],['read50','🦉','Wise owl','Read 50 mini-lessons',c=>c.reads>=50],['read150','🏛️','Library legend','Read 150 mini-lessons',c=>c.reads>=150],
 ['allsub','🌈','All-rounder','Read lessons in 3 different subjects',c=>c.subs>=3],['check1','🚀','Checked in','Finish your first quick check',c=>c.checks>=1],['test1','🏆','Test taker','Finish your first topic test',c=>c.tests>=1],
 ['perfect','💯','Perfect score','Get 100% in a topic test',c=>c.perfect>=1],['gold1','👑','Gold crown','Win a Gold crown (90% or more in a topic test)',c=>c.gold>=1],['gold10','💎','Crown collector','Win 10 Gold crowns',c=>c.gold>=10],
 ['streak3','🔥','Warming up','Learn 3 days in a row',c=>c.streak>=3],['streak7','🌟','One week strong','Learn 7 days in a row',c=>c.streak>=7],['streak30','🌋','Unstoppable','Learn 30 days in a row',c=>c.streak>=30],['saver','🛡️','Saved!','A streak saver kept your streak going',c=>c.used>=1],
 ['goal1','🎯','Goal getter','Reach your daily goal',c=>c.gn>=1],['goal10','🏹','Sharp shooter','Reach your daily goal on 10 days',c=>c.gn>=10],['combo5','⚡','On fire','Get 5 answers right in a row',c=>c.cbx>=5],['combo10','🌩️','Lightning','Get 10 answers right in a row',c=>c.cbx>=10],
 ['fix10','🛠️','Fixer','Fix 10 of your mistakes',c=>c.fx>=10],['fix50','🔧','Master fixer','Fix 50 of your mistakes',c=>c.fx>=50],['dc1','📅','Daily challenger','Do your first daily challenge',c=>c.dcN>=1],['dc7','🗓️','Challenge champ','Do 7 daily challenges',c=>c.dcN>=7],
 ['dcfull','✨','Daily star','Get every daily-challenge question right',c=>c.dcFull>=1],['exam1','📝','Exam ready','Finish a subject challenge or an exam paper',c=>c.xn>=1],['house','🏠','Team player','Join a house',c=>S.house!=null]];
function gctx(){const p=P(),byId=new Map((S.lessons||[]).map(l=>[l.id,l])),c={reads:0,checks:0,tests:0,perfect:0,gold:0,subs:0},subs=new Set();
  for(const [id,r] of Object.entries(p.lessons||{})){const L=byId.get(id)||{},isT=r.k==='t'||L.kind==='test';
    if(r.read&&!isT){c.reads++;const sid=r.sid||L.subject;if(sid)subs.add(sid)}if(r.k==='c')c.checks++;if(isT&&(r.bp!=null||r.b)){c.tests++;if(r.bp===100)c.perfect++;if(r.bp>=90)c.gold++}}
  const dc=Object.values(p.dc||{});return Object.assign(c,{subs:subs.size,streak:streakNow(),used:(p.streak||{}).used||0,gn:p.gn||0,cbx:p.cbx||0,fx:p.fx||0,dcN:dc.length,dcFull:dc.filter(d=>d.n>=3&&d.c===d.n).length,xn:p.xn||0})}
function checkBadges(){const p=P(),have=p.badges=p.badges||{},c=gctx();for(const [id,e,t,d,f] of BADGES)if(!have[id]&&f(c)){have[id]=Date.now();POPS.push({e,t:'New badge: '+t,d})}}
/* ---- missions (set by the teacher) ---- */
const MTXT={stars:['Earn','star'],lessons:['Read','new mini-lesson'],tests:['Pass','topic test'],topics:['Finish','topic'],right:['Get','right answer'],dc:['Do','daily challenge']};
function misText(m){const t=MTXT[m.type]||['Do','task'];return `${t[0]} ${plural(m.n,t[1])}${m.subject?' in '+subj(m.subject).title:''}${m.type==='tests'?' (50% or more)':m.type==='topics'?' (read every mini-lesson)':''}`}
function misVal(m){const p=P(),inW=k=>k>=m.from&&k<=m.to,byId=new Map((S.lessons||[]).map(l=>[l.id,l])),dk=t=>dayKey(new Date(t)),sOk=(id,r)=>!m.subject||(r.sid||(byId.get(id)||{}).subject)===m.subject,isT=(id,r)=>r.k==='t'||(byId.get(id)||{}).kind==='test';
  if(m.type==='stars'||m.type==='right'){let n=0;for(const [k,d] of Object.entries(p.days||{}))if(inW(k))n+=m.type==='stars'?(d.s||0):(d.ok||0);return n}
  if(m.type==='dc')return Object.keys(p.dc||{}).filter(inW).length;
  const L=Object.entries(p.lessons||{});
  if(m.type==='lessons')return L.filter(([id,r])=>r.read&&r.at&&!isT(id,r)&&inW(dk(r.at))&&sOk(id,r)).length;
  if(m.type==='tests')return L.filter(([id,r])=>r.pt&&isT(id,r)&&inW(dk(r.pt))&&sOk(id,r)).length;
  if(m.type==='topics'){if(!S.lessons||!S.lessons.length)return null;const g=new Map();
    for(const l of S.lessons){if(!l.topic||['test','bank','exam'].includes(l.kind)||(m.subject&&l.subject!==m.subject))continue;const k=l.subject+'|'+lvlOf(l)+'|'+l.topic;if(!g.has(k))g.set(k,[]);g.get(k).push(l)}
    let n=0;for(const ls of g.values()){let last=0,all=true;for(const l of ls){const r=(p.lessons||{})[l.id];if(!r||!r.read){all=false;break}last=Math.max(last,r.at||0)}if(all&&last&&inW(dk(last)))n++}return n}
  return 0}
function updateMissions(){const list=(S.gm&&S.gm.missions)||[];if(!list.length)return;const ms=P().ms=P().ms||{};
  for(const m of list){const v=misVal(m);if(v==null)continue;const cur=ms[m.id]||{v:0,done:0};if(v>(cur.v||0))cur.v=v;if(cur.v>=m.n&&!cur.done){cur.done=Date.now();(P().mb=P().mb||{})[m.id]={t:cur.done,n:m.badge||m.title,e:m.emoji||'🎯'};POPS.push({e:m.emoji||'🎯',t:'Mission complete!',d:`${m.title}: you won the "${m.badge||m.title}" badge.`})}ms[m.id]=cur}}
function gameTick(){if(S.role!=='user')return;checkGoal();checkBadges();updateMissions();
  if(S.saverNote){POPS.push({e:'🛡️',t:'Streak saved!',d:`A streak saver covered ${plural(S.saverNote,'missed day')}. Your streak is still going.`});S.saverNote=0}
  flushPops()}
/* ---- game data from the server ---- */
async function loadGame(force){if(S.role!=='user')return null;if(!force&&S.gm&&Date.now()-S.gmAt<300000)return S.gm;
  const r=await api('game');if(!r.ok)return S.gm||null;S.gm=r;S.gmAt=Date.now();S.game=r.cfg;S.house=r.myHouse;
  const before=JSON.stringify(P().ms||{});updateMissions();if(JSON.stringify(P().ms||{})!==before)queueSave();else flushPops();
  const jr=document.querySelector('.jrow');if(jr&&!$('#jd')&&dcJump()){jr.insertAdjacentHTML('afterbegin',dcJump());jr.scrollLeft=0;$('#jd').onclick=dailyChallenge}
  const pb=document.querySelector('[data-go="play"]');if(pb&&playDot()&&!pb.querySelector('.dot'))pb.insertAdjacentHTML('beforeend','<span class="dot">!</span>');
  return r}
const dcDone=()=>(P().dc||{})[dayKey()]||(S.gm&&S.gm.today===dayKey()?S.gm.dcToday:null);
const playDot=()=>!!(S.game&&S.game.dc&&S.gm&&S.gm.dcReady&&!dcDone());
function dcJump(){if(!(S.game&&S.game.dc&&S.gm&&S.gm.dcReady))return'';const d=dcDone();return `<button class="jb j6" id="jd"><span class="jic">📅</span><b>Daily challenge</b><small>${d?`Done today: ${d.c}/${d.n} ✅`:'5 questions · double stars'}</small></button>`}
/* ---- the Play page ---- */
async function play(){
  window.scrollTo(0,0);stopSpeak();document.body.style.paddingBottom='70px';document.body.classList.add('bgfun');
  app.innerHTML=`<header class="hero" style="--brand:#b45309;--brand2:#ce1126">${deco('home',1)}<div class="wrap"><div class="herorow"><div class="mascot" aria-hidden="true">🏆</div><div style="flex:1"><h1>Play & win</h1><p class="lede">Goals, challenges, badges and your class table</p></div></div><div class="stats" id="plst"></div></div></header><main class="wrap" id="pl"><p>Loading…</p></main>${nav('play')}`;wireNav();
  await Promise.all([loadGame(true),S.lessons&&S.lessons.length?null:loadLessons()]);if(!$('#pl'))return;
  const g=S.gm,cfg=S.game||{},sk=streakNow(),f=(P().streak||{}).f||0,wk=g&&g.board?g.board.me.ws:null;
  $('#plst').innerHTML=`${goalStat()}<div class="stat"><b>🔥 ${sk}</b><small>day streak${f?' · 🛡️'.repeat(f):''}</small></div>${wk!=null?`<div class="stat"><b>⭐ ${wk}</b><small>stars this week</small></div>`:''}<div class="stat"><b>🏅 ${Object.keys(P().badges||{}).length+Object.keys(P().mb||{}).length}</b><small>badges</small></div>`;
  const parts=[];
  /* today */
  const d=dcDone();
  parts.push(`<div class="panel"><h3>📅 Today</h3><div class="tiles">${cfg.dc?(g&&g.dcReady?`<button class="tile dct ${d?'done':''}" id="dcb"><span class="tic">${d?'✅':'📅'}</span><b>Daily challenge</b><small>${d?`You scored ${d.c}/${d.n} (+${2*d.c} ⭐). See the answers.`:'5 questions from your lessons. One try today. Every right answer is worth 2 stars!'}</small></button>`:`<div class="tile" style="cursor:default"><span class="tic">📅</span><b>Daily challenge</b><small>${g?'Coming soon: your teacher is adding questions.':'Needs internet. Try again when you are online.'}</small></div>`):''}
    <div class="tile" style="cursor:default"><span class="tic">🎯</span><b>Daily goal: ${goalOf()} stars</b><small>${todayStars()>=goalOf()?'Reached today! 🎉':`${goalOf()-todayStars()} more star${goalOf()-todayStars()===1?'':'s'} to go today.`} Change it on the Me page.</small></div></div></div>`);
  /* missions */
  if(g&&g.missions.length){const ms=P().ms||{};parts.push(`<div class="panel"><h3>🎯 Missions from your teacher</h3>${g.missions.map(m=>{const v=Math.min(m.n,(ms[m.id]||{}).v||0),dn=(ms[m.id]||{}).done;return `<div class="mis ${dn?'done':''}"><span class="mise">${esc(m.emoji)}</span><div style="flex:1"><b>${esc(m.title)}</b><small>${esc(misText(m))} · ends ${dueTxt(m.to)}</small><span class="tbar big"><i style="width:${Math.round(100*v/m.n)}%"></i></span><small>${dn?`✅ Done! You won the "${esc(m.badge)}" badge.`:`${v} of ${m.n} · prize: "${esc(m.badge)}" badge`}</small></div></div>`}).join('')}</div>`)}
  /* leaderboard */
  if(cfg.lb){if(!g||!g.board)parts.push(`<div class="panel"><h3>🏅 This week's top 10</h3><p class="hint">The table needs internet. Try again when you are online.</p></div>`);
    else{const b=g.board,md=['🥇','🥈','🥉'];parts.push(`<div class="panel"><h3>🏅 This week's top 10 · ${lvlName(S.year||S.level)}</h3><p class="hint">Stars earned since Monday. A new week starts every Monday.</p>${b.top.length?`<div class="lb">${b.top.map(x=>`<div class="lbr ${x.me?'me':''}"><span class="lbk">${md[x.rank-1]||x.rank}</span><span class="lbn">${esc(x.name)}${x.me?' (you)':''} ${houseTag(x.h)}</span><b>${x.ws} ⭐</b></div>`).join('')}${b.me.rank>10?`<div class="lbr me"><span class="lbk">${b.me.rank}</span><span class="lbn">You</span><b>${b.me.ws} ⭐</b></div>`:''}</div>`:'<p>No stars yet this week. Be the first! 🚀</p>'}${b.me.rank?`<p class="meta">You are number ${b.me.rank} of ${b.n} this week.</p>`:'<p class="meta">Earn a star this week to join the table.</p>'}</div>`)}}
  /* houses */
  if(cfg.houses&&g&&g.houses){const H=g.houses,mx=Math.max(1,...H.map(x=>x.ws));
    if(S.house==null)parts.push(`<div class="panel"><h3>🏠 Choose your house</h3><p class="hint">Your stars also count for your house, like inter-house sports. You choose once; only your teacher can move you later.</p><div class="hpick">${H.map(x=>`<button class="hbtn" data-h="${x.h}" style="--hc:${HOUSE_C[x.h][0]}"><span>${HOUSE_C[x.h][1]}</span><b>${esc(x.name)}</b><small>${plural(x.n,'member')}</small></button>`).join('')}</div></div>`);
    else parts.push(`<div class="panel"><h3>🏠 House cup (this week)</h3><p class="hint">You are in <b>${esc(houseName(S.house))} house</b> ${HOUSE_C[S.house][1]}. Every star you earn helps your house.</p>${[...H].sort((a,b)=>b.ws-a.ws).map((x,i)=>`<div class="hrow ${x.h===S.house?'me':''}"><span class="hn">${i===0&&x.ws?'🏆':HOUSE_C[x.h][1]} ${esc(x.name)}</span><span class="hbar"><i style="width:${Math.round(100*x.ws/mx)}%;background:${HOUSE_C[x.h][0]}"></i></span><b>${x.ws} ⭐</b></div>`).join('')}<p class="meta">All-time stars: ${H.map(x=>`${esc(x.name)} ${x.s}`).join(' · ')}</p></div>`)}
  /* badges */
  const have=P().badges||{},mb=Object.values(P().mb||{});
  parts.push(`<div class="panel"><h3>🏅 My badges (${BADGES.filter(b=>have[b[0]]).length} of ${BADGES.length})</h3><div class="bgrid">${BADGES.map(([id,e,t,dd])=>`<div class="bdg ${have[id]?'on':''}" title="${esc(dd)}"><span class="be">${have[id]?e:'🔒'}</span><b>${esc(t)}</b><small>${esc(dd)}</small></div>`).join('')}${mb.map(x=>`<div class="bdg on ms"><span class="be">${esc(x.e)}</span><b>${esc(x.n)}</b><small>Mission badge</small></div>`).join('')}</div></div>`);
  $('#pl').innerHTML=parts.join('');
  const dcb=$('#dcb');if(dcb)dcb.onclick=dailyChallenge;
  app.querySelectorAll('[data-h]').forEach(b=>b.onclick=async()=>{const h=+b.dataset.h;if(!confirm(`Join ${houseName(h)} house? You cannot change it yourself later.`))return;const r=await api('houseJoin',{h});if(!r.ok)return toast(r.error,4000);S.house=h;queueSave();toast('Welcome to '+houseName(h)+' house! '+HOUSE_C[h][1]);play()});
  flushPops()}
/* ---- the daily challenge: answers are marked by the server ---- */
async function dailyChallenge(){
  const r=await api('dcGet');if(!r.ok)return toast(r.error||'Could not open the daily challenge.',4000);
  if(r.done)return dcReview(r.questions,r.done,r.review,false);
  if(!confirm(`Daily challenge: ${r.questions.length} questions from your lessons. You have ONE try today, and every right answer is worth 2 stars. Ready?`))return;
  runQuiz({items:r.questions.map(q=>({k:'mcq',q:{...q,c:-1},lid:'dc'})),instant:false,onExit:play,onDone:res=>{const answers=r.questions.map((_,i)=>res[i]&&res[i].pick!=null?res[i].pick:-1);
    const send=async()=>{window.scrollTo(0,0);app.innerHTML='<main class="wrap"><div class="panel soon" style="margin-top:40px"><div style="font-size:50px">⏳</div><h2>Marking your answers…</h2></div></main>';
      const s=await api('dcSubmit',{date:r.date,answers});
      if(!s.ok){if(/already|new day/i.test(s.error||'')){toast(s.error,5000);return play()}app.innerHTML=`<main class="wrap"><div class="panel soon" style="margin-top:40px"><div style="font-size:50px">📶</div><h2>Your answers were not sent</h2><p class="hint">${esc(s.error||'')}</p><div class="actions" style="justify-content:center"><button class="btn primary big" id="rs">Try sending again</button></div></div></main>`;$('#rs').onclick=send;return}
      const p=P();p.dc=p.dc||{};p.dc[r.date]=s.result;if(S.gm)S.gm.dcToday=s.result;touchStreak();logAct('dc',{id:'',sid:'',title:'Daily challenge',n:s.n,c:s.c});
      addMistakes(r.questions.map((q,i)=>({it:{k:'mcq',q:{...q,c:s.review[i].c,e:s.review[i].e},lid:'dc'},ok:answers[i]===s.review[i].c})));queueSave();
      dcReview(r.questions,s.result,s.review,true)};
    send()}})}
function dcReview(qs,d,rv,fresh){window.scrollTo(0,0);const pct=Math.round(100*d.c/Math.max(1,d.n));if(fresh&&pct>=60){confetti();beep('win')}
  app.innerHTML=`<header class="hero" style="--brand:#b45309;--brand2:#ce1126"><div class="wrap"><h1>📅 Daily challenge</h1><p class="lede">${fresh?'Done for today!':'You have done today\'s challenge. Come back tomorrow for a new one.'}</p></div></header><main class="wrap"><div class="res"><div class="stars">${starRow(pct)}</div><div class="big">${d.c}/${d.n}</div><p><b>${pct>=80?'Brilliant!':pct>=50?'Good job!':'Keep learning, you will do better tomorrow!'}</b> +${2*d.c} ⭐</p>${fresh&&d.c<d.n?'<p class="hint">Questions you missed were saved in <b>Fix my mistakes</b>.</p>':''}<div class="actions" style="justify-content:center"><button class="btn primary" id="bk">Back to Play 🏆</button></div></div>
  <div class="panel"><h3>📖 Check every question</h3>${qs.map((q,i)=>{const a=(d.a||[])[i],c=rv[i].c,ok=a===c;return `<div class="ucard" style="display:block"><div class="hint">${esc(subj(q.sid).title)}${q.topic?' · '+esc(q.topic):''}</div><div class="rich"><b>${i+1}.</b> ${qrich(q.q)}</div><div class="hint">Your answer: <b>${a!=null&&a>=0&&q.o[a]!=null?'ABCDE'[a]+'. '+rtInline(q.o[a]):'No answer'}</b> ${ok?'✅':'❌'}</div>${ok?'':`<div class="hint">Correct answer: <b>${'ABCDE'[c]}. ${rtInline(q.o[c])}</b></div>`}${rv[i].e?`<div class="rich dce">${rich(rv[i].e)}</div>`:''}</div>`}).join('')}</div></main>${nav('play')}`;
  wireNav();$('#bk').onclick=play;flushPops()}
/* ---- Me page summary ---- */
function mePlayPanel(){const nb=Object.keys(P().badges||{}).length+Object.keys(P().mb||{}).length,hs=S.game&&S.game.houses&&S.house!=null;return `<div class="panel"><h3>🏆 Play & win</h3><p>🏅 <b>${nb}</b> badge${nb===1?'':'s'}${hs?` · 🏠 ${esc(houseName(S.house))} house ${HOUSE_C[S.house][1]}`:''} · 🛡️ ${(P().streak||{}).f||0} streak saver${((P().streak||{}).f||0)===1?'':'s'}</p><div class="actions"><button class="btn primary" id="gob">Open Play 🏆</button></div></div>`}

/* ==== teacher: Games tab ==== */
let ADM_G={yr:'b7',edit:null};
async function adminGames(ap){
  const r=await api('gameAdmin');if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const c=r.cfg;S.game=c;const yr=ADM_G.yr,U=r.users,byYr=U.filter(u=>u.year===yr).sort((a,b)=>b.ws-a.ws||b.s-a.s),nm=u=>esc(u.fullName||u.username);
  const H=c.hn.map((n,h)=>({h,n,c:0,ws:0,s:0}));U.forEach(u=>{if(u.house!=null&&H[u.house]){H[u.house].c++;H[u.house].ws+=u.ws;H[u.house].s+=u.s}});
  const status=m=>m.to<r.today?'<span class="badge d">ended</span>':m.from>r.today?'<span class="badge a">starts '+dueTxt(m.from)+'</span>':'<span class="badge">running</span>';
  const misCard=m=>{const who=U.filter(u=>!m.level||u.year===m.level),dn=who.filter(u=>(u.ms[m.id]||{}).done).length;
    return `<div class="ucard" style="display:block"><b>${esc(m.emoji)} ${esc(m.title)}</b> ${status(m)} <span class="badge">${m.level?lvlName(m.level):'All years'}</span><div class="meta">${esc(misText(m))} · ${dueTxt(m.from)} to ${dueTxt(m.to)} · badge "${esc(m.badge)}"</div><div class="meta"><b>${dn} of ${who.length}</b> learners finished</div>
    <details><summary>Each learner's progress</summary>${who.length?who.map(u=>({u,v:(u.ms[m.id]||{}).v||0,d:(u.ms[m.id]||{}).done})).sort((a,b)=>b.v-a.v).map(x=>`<div class="meta">${x.d?'✅':'⬜'} ${nm(x.u)}: ${Math.min(x.v,m.n)} / ${m.n}</div>`).join(''):'<p class="meta">No learners in this year yet.</p>'}<p class="hint">Progress is sent when each learner opens the app.</p></details>
    <div class="actions"><button class="btn sm" data-me="${m.id}">✏️ Edit</button><button class="btn sm danger" data-md="${m.id}">Delete</button></div></div>`};
  ap.innerHTML=`<div class="panel"><h3>🏆 Game features</h3><p class="hint">Daily goals, streak savers, badges, topic crowns and combos are always on. You can switch these off:</p>
   <label class="gck"><input type="checkbox" id="glb" ${c.lb?'checked':''}> <span><b>Weekly leaderboard</b><br><small>Top 10 of each year by first name, plus each learner's own place. Starts again every Monday.</small></span></label>
   <label class="gck"><input type="checkbox" id="gho" ${c.houses?'checked':''}> <span><b>Houses</b><br><small>Learners choose a house once; their stars count for the house.</small></span></label>
   <label class="gck"><input type="checkbox" id="gdc" ${c.dc?'checked':''}> <span><b>Daily challenge</b><br><small>The same 5 questions for every learner in a year each day, from the published lessons. One try, 2 stars for each right answer.</small></span></label>
   <h4 style="margin-top:12px">House names</h4><div class="two">${c.hn.map((n,i)=>`<label class="f">${HOUSE_C[i][1]} House ${i+1}<input data-hn="${i}" maxlength="24" value="${esc(n)}"></label>`).join('')}</div><div class="actions"><button class="btn primary" id="gsv">Save</button></div></div>
  <div class="panel"><h3>🎯 Missions</h3><p class="hint">Set a goal for a period of time. Learners see their progress on their Play page and win a badge when they finish.</p><div class="actions"><button class="btn primary" id="mnew">➕ New mission</button></div><div id="mform"></div>${r.missions.length?r.missions.map(misCard).join(''):'<p class="meta">No missions yet.</p>'}</div>
  <div class="panel"><h3>📊 This week's stars (since Monday ${dueTxt(r.week)})</h3><div class="pills">${LVL.map(l=>`<button class="pill ${yr===l[0]?'on':''}" data-gy="${l[0]}">${l[1]}</button>`).join('')}</div>
   <p class="hint">Learners see only the top 10 and their own place, by first name. You see everyone. You can move a learner to another house here.</p>
   ${byYr.length?`<div class="lb">${byYr.map((u,i)=>`<div class="lbr"><span class="lbk">${u.ws?i+1:'–'}</span><span class="lbn">${nm(u)}</span><select data-hs="${esc(u.username)}" aria-label="House for ${nm(u)}"><option value="-1">No house</option>${c.hn.map((n,h)=>`<option value="${h}" ${u.house===h?'selected':''}>${HOUSE_C[h][1]} ${esc(n)}</option>`).join('')}</select><b>${u.ws} ⭐</b><small class="meta">${u.s} all time</small></div>`).join('')}</div>`:'<p class="meta">No learners in this year.</p>'}</div>
  <div class="panel"><h3>🏠 House cup</h3>${H.map(x=>`<div class="hrow"><span class="hn">${HOUSE_C[x.h][1]} ${esc(x.n)}</span><span class="meta">${plural(x.c,'member')}</span><b>${x.ws} ⭐ this week</b><span class="meta">${x.s} all time</span></div>`).join('')}</div>`;
  $('#gsv').onclick=async()=>{const x=await api('gameSettings',{lb:$('#glb').checked,houses:$('#gho').checked,dc:$('#gdc').checked,hn:[...ap.querySelectorAll('[data-hn]')].map(i=>i.value)});toast(x.ok?'Saved':x.error);if(x.ok)adminGames(ap)};
  ap.querySelectorAll('[data-gy]').forEach(b=>b.onclick=()=>{ADM_G.yr=b.dataset.gy;adminGames(ap)});
  ap.querySelectorAll('[data-hs]').forEach(s=>s.onchange=async()=>{const x=await api('userSetHouse',{username:s.dataset.hs,h:+s.value});toast(x.ok?'House changed':x.error);adminGames(ap)});
  ap.querySelectorAll('[data-md]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this mission? Badges already won are kept.'))return;const x=await api('missionDelete',{id:b.dataset.md});toast(x.ok?'Deleted':x.error);adminGames(ap)});
  const form=m=>{const f=$('#mform'),td=dayKey(),wk=dayKey(new Date(Date.now()+6*864e5));m=m||{emoji:'🎯',type:'lessons',n:5,subject:'',level:'',from:td,to:wk};
    f.innerHTML=`<div class="panel" style="background:var(--card2)"><h4>${m.id?'Edit mission':'New mission'}</h4><div class="two"><label class="f">Name<input id="mt_" maxlength="80" value="${esc(m.title||'')}" placeholder="Science week"></label><label class="f">Emoji<input id="me_" maxlength="4" value="${esc(m.emoji)}"></label></div>
     <div class="two"><label class="f">Learners must<select id="mty">${Object.entries(MTXT).map(([k,v])=>`<option value="${k}" ${m.type===k?'selected':''}>${v[0]} … ${v[1]}s</option>`).join('')}</select></label><label class="f">How many<input id="mn_" type="number" min="1" max="1000" value="${m.n}"></label></div>
     <div class="two"><label class="f" id="msw">Subject<select id="msb"><option value="">Any subject</option>${SUBJ.map(s=>`<option value="${s.id}" ${m.subject===s.id?'selected':''}>${s.title}</option>`).join('')}</select></label><label class="f">For<select id="mlv"><option value="">All years</option>${LVL.map(l=>`<option value="${l[0]}" ${m.level===l[0]?'selected':''}>${l[1]}</option>`).join('')}</select></label></div>
     <div class="two"><label class="f">Starts<input id="mfr" type="date" value="${m.from}"></label><label class="f">Ends<input id="mto" type="date" value="${m.to}"></label></div>
     <label class="f">Badge name (the prize)<input id="mbg" maxlength="40" value="${esc(m.badge||'')}" placeholder="Same as the mission name if left empty"></label>
     <p class="hint" id="mpv"></p><div class="actions"><button class="btn primary" id="msv">Save mission</button><button class="btn" id="mcx">Cancel</button></div></div>`;
    const sync=()=>{const t=$('#mty').value;$('#msw').style.display=['lessons','tests','topics'].includes(t)?'':'none';$('#mpv').textContent='Learners will see: '+misText({type:t,n:+$('#mn_').value||1,subject:['lessons','tests','topics'].includes(t)?$('#msb').value:''})+'. Only work done between the start and end dates counts.'};
    ['#mty','#mn_','#msb'].forEach(s=>$(s).oninput=$(s).onchange=sync);sync();$('#mcx').onclick=()=>{f.innerHTML=''};
    $('#msv').onclick=async()=>{const x=await api('missionSave',{id:m.id||'',title:$('#mt_').value,emoji:$('#me_').value,type:$('#mty').value,n:$('#mn_').value,subject:$('#msb').value,level:$('#mlv').value,from:$('#mfr').value,to:$('#mto').value,badge:$('#mbg').value});if(!x.ok)return toast(x.error,4000);toast('Mission saved');adminGames(ap)};
    f.scrollIntoView({behavior:'smooth',block:'start'})};
  $('#mnew').onclick=()=>form(null);ap.querySelectorAll('[data-me]').forEach(b=>b.onclick=()=>form(r.missions.find(m=>m.id===b.dataset.me)))}
/* start the app (kept last so every file above is loaded first) */
boot();
