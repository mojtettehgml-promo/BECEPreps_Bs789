const APP_VERSION='v1.15.0',APP_NAME='BECE Prep Zone';
const LIBS={mammoth:['/vendor/mammoth.browser.min.js'],pdf:['/vendor/pdf.min.js'],worker:['/vendor/pdf.worker.min.js']};
const DECO={sci:['⚗️','🧪','🔭','⚛️','🧬','🌱','💡','🔬'],math:['➕','➗','✖️','📐','🔢','📏','🧮','⭐'],ga:['🥁','🎶','📖','✍️','🌍','🎵','🪘','⭐'],comp:['💻','🖱️','⌨️','🤖','💡','📡','🧩','⭐'],home:['⭐','🚀','🌈','📚','🎈','✨','🧠','🏆']};
const deco=(k,soft)=>`<div class="deco${soft?' soft':''}" aria-hidden="true">${(DECO[k]||DECO.home).map(e=>`<i>${e}</i>`).join('')}</div>`;
const SUBJ=[{id:'sci',title:'Integrated Science',mas:'🔬',c1:'#0f9d58',c2:'#34d3a0',desc:'Explore how the world works!'},{id:'math',title:'Mathematics',mas:'🧮',c1:'#e8477a',c2:'#ff9a5a',desc:'Numbers, shapes and puzzles!'},{id:'ga',title:'Ghanaian Language (Ga)',mas:'🥁',c1:'#6d3fe0',c2:'#b07cff',desc:'Speak, read and write Ga!'},{id:'comp',title:'Computing',mas:'💻',c1:'#0ea5e9',c2:'#6366f1',desc:'Computers, coding and the digital world!'}];
const LVL=[['b7','JHS 1'],['b8','JHS 2'],['b9','JHS 3']],lvlName=id=>(LVL.find(l=>l[0]===id)||LVL[0])[1];
const subj=id=>SUBJ.find(s=>s.id===id)||SUBJ[0];
const $=s=>document.querySelector(s),app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const S={level:lsGet('bpz_lv')||'b7',token:lsGet('bpz_t')||'',role:'',username:'',fullName:'',theme:lsGet('bpz_th')||'kente',progress:{},pe:0,settings:{mockq:30,mockt:45},asgUnseen:0,pending:0,lessons:[],sound:lsGet('bpz_snd')!=='0',listen:true};
const OLDTH={sunny:'kente',candy:'sankofa',ocean:'ewe',jungle:'asante'},normTh=t=>OLDTH[t]||(['kente','asante','ewe','sankofa'].includes(t)?t:'kente');
const devId=()=>{let d=lsGet('bpz_dev');if(!d){d=Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');lsSet('bpz_dev',d)}return d};
const logoB=(c)=>`<span class="logob ${c||''}"><img src="/logo.webp" alt="BECE Prep Zone logo" decoding="async"></span>`;
function setTheme(t){t=normTh(t);S.theme=t;document.documentElement.dataset.theme=t;lsSet('bpz_th',t)}setTheme(S.theme);
/* ---- offline support: saved copies of what was opened + a queue of work to send when the internet is back ---- */
const idb=(()=>{let p;const open=()=>p||(p=new Promise((res,rej)=>{try{const r=indexedDB.open('bpz',1);r.onupgradeneeded=()=>{r.result.createObjectStore('c');r.result.createObjectStore('o')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
  const tx=async(st,mode,f)=>{const d=await open();return new Promise((res,rej)=>{const t=d.transaction(st,mode),q=f(t.objectStore(st));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})};
  return{get:(s,k)=>tx(s,'readonly',o=>o.get(k)).catch(()=>undefined),set:(s,k,v)=>tx(s,'readwrite',o=>o.put(v,k)).catch(()=>{}),del:(s,k)=>tx(s,'readwrite',o=>o.delete(k)).catch(()=>{}),clear:s=>tx(s,'readwrite',o=>o.clear()).catch(()=>{}),
    all:s=>new Promise(async res=>{try{const d=await open(),o=d.transaction(s,'readonly').objectStore(s),out=[],c=o.openCursor();c.onsuccess=()=>{const x=c.result;if(x){out.push({k:x.key,v:x.value});x.continue()}else res(out)};c.onerror=()=>res(out)}catch(e){res([])}})}})();
const RC=new Set(['game','me','lessonList','lessonGet','subjectQs','examList','examQs','imgGet','asgList','asgGet','asgPages','notice','asgAdminList','asgSubs','asgSubGet','asgAdminGet','listUsers']);
const OBC=new Set(['saveState','asgSubmit','asgDraft','asgMark','asgAnno']),OBA=new Set(['asgAddPages','noticeSeen','asgSeen','asgDl']);
const whoami=()=>S.username||lsGet('bpz_u')||'';
const ckey=(action,body)=>(action==='me'?'t'+String(S.token).slice(-14):whoami())+'|'+action+'|'+JSON.stringify(body);
function offBar(){let b=document.getElementById('offb');if(!b){b=document.createElement('div');b.id='offb';b.setAttribute('role','status');document.body.appendChild(b)}return b}
async function showOff(){const n=(await idb.all('o')).filter(x=>x.v.u===whoami()).length;const b=offBar();b.className=(S.offline||n)?'on':'';b.textContent=S.offline?'📴 No internet. Showing saved copies'+(n?' · '+n+' item'+(n===1?'':'s')+' will be sent later':''):(n?'⏫ Sending '+n+' saved item'+(n===1?'':'s')+'…':'')}
async function rawApi(action,body,ms){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms||30000);try{const r=await fetch('/api',{method:'POST',signal:ac.signal,headers:{'content-type':'application/json',...(S.token?{authorization:'Bearer '+S.token}:{})},body:JSON.stringify({action,...body})});const j=await r.json().catch(()=>({ok:false,error:'The server sent something unexpected. Please try again.'}));return{r,j}}finally{clearTimeout(t)}}
async function api(action,body={}){
  const big=action==='asgSubmit'||action==='asgAddPages'||action==='imgSave'||action==='asgAnno'||action==='asgDraft';
  try{const{r,j}=await rawApi(action,body,big?90000:30000);
    if(r.status===401&&S.token&&action!=='login'){signOutLocal();showAuth('Please sign in again.');return j}
    if(S.offline){S.offline=false;showOff();flushOutbox()}
    if(j&&j.ok&&RC.has(action)&&!(action==='asgGet'&&j.assignment&&j.assignment.minutes>0&&!j.sub)&&!(action==='me'&&j.role==='admin'&&false))idb.set('c',ckey(action,body),j);
    return j}
  catch(e){
    S.offline=true;
    if(OBC.has(action)||OBA.has(action)){const id=OBC.has(action)?whoami()+'|'+action+'|'+(body.aid||'')+'|'+(body.username||''):whoami()+'|'+action+'|'+Date.now()+Math.random();await idb.set('o',id,{u:whoami(),action,body,t:Date.now()});showOff();return{ok:true,queued:true}}
    showOff();
    if(RC.has(action)){const c=await idb.get('c',ckey(action,body));if(c)return{...c,offline:true}}
    return{ok:false,offline:true,error:'No internet connection. Please check and try again.'}}}
let flushing=false;
async function flushOutbox(){if(flushing||!S.token)return;flushing=true;try{const items=(await idb.all('o')).filter(x=>x.v.u===whoami()).sort((a,b)=>a.v.t-b.v.t);if(!items.length){showOff();return}
  for(const it of items){let res;try{res=await rawApi(it.v.action,it.v.body,90000)}catch(e){S.offline=true;break}
    if(res.r.status===401)break;await idb.del('o',it.k);if(!res.j.ok&&it.v.action!=='saveState')toast('A saved item could not be sent: '+(res.j.error||'error'),6000);else if(res.j.ok&&it.v.action==='asgSubmit')toast('Your saved work was handed in.',4000)}
  }finally{flushing=false;showOff()}}
window.addEventListener('online',()=>{S.offline=false;flushOutbox()});window.addEventListener('offline',()=>{S.offline=true;showOff()});
setInterval(()=>{if(S.token)flushOutbox()},45000);
let tt;function toast(m,ms=2600){let t=$('.toast');if(t)t.remove();t=document.createElement('div');t.className='toast';t.textContent=m;t.setAttribute('role','status');document.body.appendChild(t);clearTimeout(tt);tt=setTimeout(()=>t.remove(),ms)}
function loadScript(list,test){return new Promise((res,rej)=>{if(test&&test())return res();let i=0;const go=()=>{if(i>=list.length)return rej(new Error('Could not load a helper file.'));const s=document.createElement('script');s.src=list[i++];s.onload=()=>res();s.onerror=go;document.head.appendChild(s)};go()})}
/* ---- rich text: **bold**, ==highlight==, ^{sup}, _{sub}, [[a/b]], sqrt{x}, "## heading", "- bullet", "1. step", "> tip" ---- */
function rtInline(s){let t=esc(s);
  t=t.replace(/\[\[pic:([^\]]*)\]\]/g,(m,d)=>S.role==='admin'?`<span class="picslot">🖼 Picture goes here: ${d.trim()}</span>`:'');
  t=t.replace(/\[\[img:([a-z0-9]+)(?:\|([^\]]*))?\]\]/gi,(m,id,c)=>`<span class="figw"><img class="pic" data-pic="${id}" alt="${(c||'Picture').replace(/"/g,'')}">${c?`<span class="cap">${c}</span>`:''}</span>`);
  t=t.replace(/\[\[fig:([A-Za-z0-9_-]+)(?:\|([^\]]*))?\]\]/g,(m,id,c)=>`<span class="figw"><img class="pic" data-fig="${id}" alt="${(c||'Diagram').replace(/"/g,'')}">${c?`<span class="cap">${c}</span>`:''}</span>`);
  t=t.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/==(.+?)==/g,'<mark class="hl">$1</mark>');
  t=t.replace(/\^\{([^{}]*)\}/g,'<sup>$1</sup>').replace(/_\{([^{}]*)\}/g,'<sub>$1</sub>');
  t=t.replace(/\[\[([^\[\]\/]+)\/([^\[\]\/]+)\]\]/g,'<span class="frac"><span>$1</span><span>$2</span></span>');
  t=t.replace(/col\{([^{};]*);([^{};]*)\}/g,'<span class="cv"><span>$1</span><span>$2</span></span>').replace(/vec\{([^{}]*)\}/g,'<span class="vec">$1</span>').replace(/ovl\{([^{}]*)\}/g,'<span class="ovl">$1</span>');
  return t.replace(/sqrt\{([^{}]*)\}/g,'√<span class="rad">$1</span>')}
function rich(s){const out=[];let list=null,tbl=null;const flushT=()=>{if(tbl&&tbl.length){out.push('<div class="tw"><table><thead><tr>'+tbl[0].map(c=>`<th>${rtInline(c)}</th>`).join('')+'</tr></thead><tbody>'+tbl.slice(1).map(r=>'<tr>'+r.map(c=>`<td>${rtInline(c)}</td>`).join('')+'</tr>').join('')+'</tbody></table></div>')}tbl=null};const close=()=>{if(list){out.push('</'+list+'>');list=null}if(tbl&&!/^\|/.test(cur))flushT()};let cur='';
  String(s||'').replace(/\r/g,'').split('\n').forEach(raw=>{const l=raw.trimEnd();let m;cur=l;
    if(!l.trim()){close();return}
    if((m=l.match(/^(#{1,3})\s+(.*)$/))){close();const n=m[1].length+1;out.push(`<h${n} class="rh">${rtInline(m[2])}</h${n}>`);return}
    if((m=l.match(/^[-•*]\s+(.*)$/))){if(list!=='ul'){close();out.push('<ul>');list='ul'}out.push(`<li>${rtInline(m[1])}</li>`);return}
    if((m=l.match(/^(\d{1,2})[.)]\s+(.*)$/))){if(list!=='ol'){close();out.push(`<ol start="${m[1]}">`);list='ol'}out.push(`<li>${rtInline(m[2])}</li>`);return}
    if((m=l.match(/^>\s*(.*)$/))){close();const em=/^\p{Extended_Pictographic}/u.test(m[1]);out.push(`<div class="callout${/^🧪/u.test(m[1])?' try':/^🎯/u.test(m[1])?' goal':/^🤔|^✨/u.test(m[1])?' know':''}">${em?'':'💡 '}${rtInline(m[1])}</div>`);return}
    if(/^\|.*\|\s*$/.test(l)){close();tbl=tbl||[];if(!/^\|[\s:|-]+\|$/.test(l))tbl.push(l.replace(/^\||\|\s*$/g,'').split('|').map(x=>x.trim()));return}
    close();out.push(`<p>${rtInline(l)}</p>`)});
  cur='';close();flushT();return out.join('')}
const plain=s=>String(s||'').replace(/\[\[(?:img|pic|fig):[^\]]*\]\]/gi,' ').replace(/col\{([^{};]*);([^{};]*)\}/g,' column vector $1 over $2 ').replace(/vec\{([^{}]*)\}/g,' vector $1 ').replace(/ovl\{([^{}]*)\}/g,' $1 bar ').replace(/^\|.*\|$/gm,' ').replace(/\*\*|==/g,'').replace(/^#+\s*/gm,'').replace(/^>\s*/gm,'').replace(/\^\{([^{}]*)\}/g,' to the power $1 ').replace(/_\{([^{}]*)\}/g,' $1 ').replace(/\[\[([^\[\]\/]+)\/([^\[\]\/]+)\]\]/g,' $1 over $2 ').replace(/sqrt\{([^{}]*)\}/g,' square root of $1 ');
/* ---- pictures are stored separately and loaded when they appear ---- */
const PIC=new Map();
async function loadPic(img){const id=img.dataset.pic;if(!id||img.dataset.done)return;img.dataset.done='1';if(!PIC.has(id))PIC.set(id,api('imgGet',{id}).then(r=>r.ok?r.d:''));const d=await PIC.get(id);if(d)img.src=d;else img.closest('.figw')&&img.closest('.figw').classList.add('hide')}
const FIGS=new Map();
async function loadFig(img){const id=img.dataset.fig;if(!id||img.dataset.done)return;img.dataset.done='1';const book=id.split('-')[0];
  if(!FIGS.has(book))FIGS.set(book,fetch('/figs/'+book+'.json').then(r=>r.ok?r.json():{}).catch(()=>({})));
  const d=(await FIGS.get(book))[id];if(d)img.src=d;else img.closest('.figw')&&img.closest('.figw').classList.add('hide')}
new MutationObserver(()=>{app.querySelectorAll('img[data-pic]:not([data-done])').forEach(loadPic);app.querySelectorAll('img[data-fig]:not([data-done])').forEach(loadFig)}).observe(app,{childList:true,subtree:true});
/* ---- progress, stars, streak, levels ---- */
const pad2=n=>String(n).padStart(2,'0'),dayKey=d=>{d=d||new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())};
const yKey=()=>{const d=new Date();d.setDate(d.getDate()-1);return dayKey(d)};
const P=()=>S.progress;
const rec=id=>{const l=(P().lessons=P().lessons||{});return l[id]=l[id]||{}};
const dGap=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
/* v1.15.0: streak savers (f) cover missed days; they are earned by meeting the daily goal */
function touchStreak(){const s=P().streak=P().streak||{d:'',n:0},t=dayKey();if(s.d===t)return;
  if(s.d===yKey())s.n=(s.n||0)+1;else{const miss=s.d?dGap(s.d,t)-1:0;if(s.n&&miss>=1&&miss<=(s.f||0)){s.f-=miss;s.n=(s.n||0)+1;s.used=(s.used||0)+miss;S.saverNote=miss}else s.n=1}s.d=t}
const streakNow=()=>{const s=P().streak||{};if(!s.n||!s.d)return 0;const g=dGap(s.d,dayKey());return g<=1||g-1<=(s.f||0)?s.n:0};
function starsTotal(){let n=0;for(const r of Object.values(P().lessons||{}))n+=(r.read?2:0)+((r.b&&r.b.mcq)||0)+((r.b&&r.b.fib)||0)+((r.b&&r.b.st)||0);for(const m of Object.values(P().mock||{}))n+=Math.floor((m.best||0)/2);for(const v of Object.values(P().cb||{}))n+=Math.min(6,Math.max(0,+v||0));for(const d of Object.values(P().dc||{}))n+=2*Math.min(5,Math.max(0,+(d&&d.c)||0));return n}
const LEVELS=[[0,'Explorer','🌱'],[40,'Learner','📘'],[120,'Scholar','🎓'],[300,'Champion','🏆'],[600,'Super Star','🌟']];
function levelOf(n){let i=0;LEVELS.forEach((L,k)=>{if(n>=L[0])i=k});const L=LEVELS[i],nx=LEVELS[i+1]||null;return{L,nx,pct:nx?Math.round(100*(n-L[0])/(nx[0]-L[0])):100}}
/* ---- activity log (v1.10.0): what each learner did, per day, so the teacher can see real progress ---- */
const day_=()=>{const d=(P().days=P().days||{}),k=dayKey();return d[k]=d[k]||{r:0,q:0,ok:0,t:0}};
function logAct(kind,o){if(S.role!=='user'||!S.progress)return;const p=P(),h=(p.hist=p.hist||[]);h.push(Object.assign({t:Date.now(),k:kind},o));while(h.length>60)h.shift();const d=day_();if(kind==='read')d.r++;else{d.q+=o.n||0;d.ok+=o.c||0}const ks=Object.keys(p.days).sort();while(ks.length>90)delete p.days[ks.shift()]}
const LOGGED=new Set();
function logRun(kind,sid,title,res,id){const n=res.length,c=res.filter(x=>x.it.k==='st'?(x.t?x.s>=x.t*.5:x.ok):x.ok).length;logAct(kind,{id:id||'',sid:sid||'',title:String(title||'').slice(0,70),n,c})}
let lastTouch=Date.now(),tickN=0;['pointerdown','keydown','scroll','touchstart'].forEach(e=>addEventListener(e,()=>{lastTouch=Date.now()},{passive:true,capture:true}));
setInterval(()=>{if(S.role==='user'&&S.progress&&document.visibilityState==='visible'&&Date.now()-lastTouch<60000){day_().t+=15;if(++tickN%8===0)queueSave()}},15000);
let saveT=null;function queueSave(){if(S.role!=='user')return;const n=starsTotal();if(S.sBase==null)S.sBase=n;if(n>S.sBase){const d=day_();d.s=(d.s||0)+(n-S.sBase)}S.sBase=n;P().stars=n;try{gameTick()}catch(e){}clearTimeout(saveT);saveT=setTimeout(saveNow,1200)}
async function saveNow(){if(S.role!=='user'||!S.token)return;clearTimeout(saveT);const r=await api('saveState',{progress:P(),theme:S.theme,pe:S.pe});if(r&&r.stale){S.progress={};S.sBase=0;S.pe=r.pe||0;toast('Your teacher reset your progress. Fresh start!')}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveNow()});
addEventListener('pagehide',()=>{if(S.role!=='user'||!S.token)return;try{P().stars=starsTotal();fetch('/api',{method:'POST',keepalive:true,headers:{'content-type':'application/json',authorization:'Bearer '+S.token},body:JSON.stringify({action:'saveState',progress:P(),theme:S.theme,pe:S.pe})})}catch(e){}});
function confetti(){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const box=document.createElement('div');box.className='confetti';box.setAttribute('aria-hidden','true');const E=['🎉','⭐','✨','🌟','🎊','🏅'];
  for(let i=0;i<26;i++){const s=document.createElement('span');s.textContent=E[i%E.length];s.style.left=(Math.random()*100)+'vw';s.style.animationDelay=(Math.random()*.8)+'s';s.style.fontSize=(18+Math.random()*18)+'px';box.appendChild(s)}
  document.body.appendChild(box);setTimeout(()=>box.remove(),3600)}
let AC=null,LASTV={};
/* v1.6.0: softer, varied sounds (bell-like tones with a gentle shimmer; a different chime is picked each time) */
function beep(kind){if(!S.sound)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
  const note=(f,t,d,v,type)=>{const t0=AC.currentTime+t;[[1,1],[2,.28],[3,.1]].forEach(([m,a],k)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=k?'sine':(type||'sine');o.frequency.value=f*m;g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(v*a,t0+.012);g.gain.exponentialRampToValueAtTime(.0008,t0+d);o.connect(g);g.connect(AC.destination);o.start(t0);o.stop(t0+d+.05)})};
  const pick=a=>{let n;do{n=Math.floor(Math.random()*a.length)}while(a.length>1&&n===LASTV[kind]);LASTV[kind]=n;return a[n]};
  const P={
   ok:[[[659,0],[784,.1],[988,.2]],[[880,0],[1175,.11]],[[523,0],[659,.09],[784,.18]],[[784,0],[1047,.1],[1319,.2]],[[698,0],[880,.1],[1047,.2]]],
   no:[[[392,0],[330,.16]],[[349,0],[294,.18]],[[311,0],[262,.18]]],
   win:[[[523,0],[659,.12],[784,.24],[1047,.36],[1319,.5]],[[523,0],[587,.1],[659,.2],[784,.3],[880,.4],[1047,.5]],[[392,0],[523,.12],[659,.24],[784,.36],[1047,.5]]],
   star:[[[1047,0],[1319,.07],[1568,.14],[2093,.21]],[[1175,0],[1568,.08],[1976,.16]]],
   tap:[[[740,0]],[[660,0]]]}[kind]||[[[660,0]]];
  const seq=pick(P),soft=kind==='no'||kind==='tap';seq.forEach(([f,t])=>note(f,t,kind==='win'?.55:soft?.4:.38,soft?.07:.11,kind==='win'?'triangle':'sine'))}catch(e){}}
/* ---- listen (text to speech) ---- */
const canSpeak=()=>'speechSynthesis' in window;
function speak(text){if(!canSpeak())return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(plain(text));u.rate=.92;speechSynthesis.speak(u)}
const stopSpeak=()=>{if(canSpeak())speechSynthesis.cancel()};
const dueTxt=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short'})}catch(e){return d}};
const fmtD=t=>{try{return new Date(t).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch(e){return''}};
/* ---- auth ---- */
function signOutLocal(){stopSpeak();S.token='';S.role='';S.progress={};lsSet('bpz_t',null);lsSet('bpz_u',null);idb.clear('c')}
function showAuth(note){
  S.token='';document.body.style.paddingBottom='0';let tab='in',need=false;
  const paint=(msg,cls)=>{
    app.innerHTML=`<div class="auth"><div class="authbox"><div class="authhead">${logoB("xl")}<h1>${APP_NAME}</h1><p class="hint">Learn, play and get ready for BECE!</p></div>
    <div class="panel"><div class="tabs" role="tablist"><button class="${tab==='in'?'on':''}" data-t="in">Sign in</button><button class="${tab==='up'?'on':''}" data-t="up">New learner</button></div>
    ${note?`<div class="msg err">${esc(note)}</div>`:''}
    ${tab==='in'?`<form id="f"><label class="f">Username<input id="u" autocomplete="username" autocapitalize="none" required></label><label class="f">Password<input id="p" type="password" autocomplete="current-password" required></label>${need?'<label class="f">6-digit code (administrator)<input id="c" inputmode="numeric" autocomplete="one-time-code"></label>':''}<div class="actions"><button class="btn primary big" style="width:100%">Let's go! 🚀</button></div><p class="hint" style="text-align:center"><button type="button" class="link" id="fg">Forgot my password</button></p></form>`
    :`<form id="f"><label class="f">Learner's full name<input id="n" autocomplete="name" required></label><label class="f">Choose a username<input id="u" autocapitalize="none" autocomplete="username" required><span class="hint">Letters, numbers, dot or underscore (3 to 30).</span></label><label class="f">Your year (you will see only your own year's lessons)<select id="lv">${LVL.map(l=>`<option value="${l[0]}">${l[1]}</option>`).join('')}</select></label><label class="f">Parent or guardian's phone<input id="ph" type="tel" autocomplete="tel" required></label><label class="f">Choose a password<input id="p" type="password" autocomplete="new-password" required><span class="hint">At least 8 characters.</span></label><div class="actions"><button class="btn primary big" style="width:100%">Join the fun! 🎉</button></div><p class="hint">Your teacher will approve your account before you can start.</p></form>`}
    <div id="m">${msg?`<div class="msg ${cls}">${esc(msg)}</div>`:''}</div></div><p class="hint" style="text-align:center">${APP_NAME} ${APP_VERSION}</p></div></div>`;
    app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;note='';need=false;paint()});
    const fg=$('#fg');if(fg)fg.onclick=async()=>{const u=$('#u').value.trim();if(!u)return paint('Type your username first, then press this again.','err');await api('requestReset',{username:u});paint('Your teacher has been told. They will give you a new password.','okm')};
    $('#f').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button.primary');b.disabled=true;
      if(tab==='in'){const r=await api('login',{username:$('#u').value,password:$('#p').value,code:need?$('#c').value:''});
        if(r.needCode){need=true;return paint(r.error,'err')}
        if(!r.ok){b.disabled=false;return paint(r.error,'err')}
        S.token=r.token;lsSet('bpz_t',r.token);return boot()}
      const r=await api('register',{dev:devId(),fullName:$('#n').value,username:$('#u').value,phone:$('#ph').value,level:$('#lv').value,password:$('#p').value});
      if(!r.ok){b.disabled=false;return paint(r.error,'err')}
      tab='in';paint('Done! Your request has been sent. Only one request is allowed, so please do not send another. Your teacher will approve your account, then you can sign in.','okm')}};
  paint()}
async function boot(){
  if(!S.token)return showAuth();
  const r=await api('me');if(!r.ok){if(!S.token)return;return showAuth(r.error)}
  if(r.level){S.level=r.level;lsSet('bpz_lv',r.level)}S.year=r.year||r.level||'b7';lsSet('bpz_u',r.username);Object.assign(S,{role:r.role,username:r.username,fullName:r.fullName,progress:r.progress||{},pe:r.pe||0,settings:r.settings,asgUnseen:r.asgUnseen||0,pending:r.pending||0,twoStep:r.twoStep,vaultSet:r.vaultSet,game:r.game||S.game||{lb:true,houses:true,dc:true,hn:['Gold','Red','Green','Blue']},house:r.house!=null?r.house:null});S.sBase=starsTotal();
  if(r.role==='user')setTheme(r.theme||'kente');else setTheme('kente');
  if(S.role==='admin'){if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});flushOutbox();return adminHome()}
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});flushOutbox();
  touchStreak();queueSave();home();loadGame()}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.sotop')&&confirm('Sign out now?'))signOut()});
async function signOut(){await saveNow();await api('logout');signOutLocal();showAuth()}
/* ---- shell ---- */
function nav(active){const n=(S.nt&&S.nt.homework)||0,x=(S.nt&&S.nt.exams)||0;return `<button class="sotop" type="button" aria-label="Sign out">🚪 Sign out</button><nav class="bnav" aria-label="Main"><button data-go="home" class="${active==='home'?'on':''}"><span class="em">🏠</span>Home</button><button data-go="asg" class="${active==='asg'?'on':''}"><span class="em">📬</span>Homework${n?`<span class="dot">${n}</span>`:''}</button><button data-go="exam" class="${active==='exam'?'on':''}"><span class="em">📝</span>Exams${x?`<span class="dot">${x}</span>`:''}</button><button data-go="play" class="${active==='play'?'on':''}"><span class="em">🏆</span>Play${playDot()?'<span class="dot">!</span>':''}</button><button data-go="me" class="${active==='me'?'on':''}"><span class="em">⚙️</span>Me</button></nav>`}
function wireNav(){app.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{stopSpeak();const g=b.dataset.go;g==='home'?home():g==='asg'?assignments():g==='exam'?examHub():g==='play'?play():me()})}
function firstName(){return (S.fullName||S.username).split(/\s+/)[0]}
async function loadLessons(){const r=await api('lessonList');S.lessons=r.ok?r.lessons:[];S.torder=r.ok?(r.torder||{}):{};return r.ok}
const tSort=key=>{const o=(S.torder||{})[key]||[];return (a,b)=>{const ia=o.indexOf(a),ib=o.indexOf(b);if(ia<0&&ib<0)return a.localeCompare(b,undefined,{numeric:true});return ia<0?1:ib<0?-1:ia-ib}};
/* ---- home ---- */
const EM=['🌟','🔎','💡','🧪','🚀','🎯','🌈','🧩'];
const lvlOf=l=>l.level||'b7';
const mine=()=>S.lessons.filter(l=>lvlOf(l)===S.level);
const doneL=l=>!!((P().lessons||{})[l.id]&&P().lessons[l.id].read);
function levelPills(){if(S.role==='user'&&S.year!=='b9')return `<div class="pills"><span class="pill on" style="cursor:default">🎓 ${lvlName(S.year||S.level)}</span></div>`;return `<div class="pills" role="tablist" aria-label="Class">${LVL.map(l=>`<button class="pill ${S.level===l[0]?'on':''}" data-lv="${l[0]}">${l[1]}</button>`).join('')}</div>`}
function wireLevel(after){app.querySelectorAll('[data-lv]').forEach(b=>b.onclick=async()=>{S.level=b.dataset.lv;lsSet('bpz_lv',S.level);api('setLevel',{level:S.level});after()})}
async function home(){
  window.scrollTo(0,0);stopSpeak();document.body.style.paddingBottom='70px';
  await Promise.all([loadLessons(),loadNotice()]);
  document.body.classList.add('bgfun');
  const n=starsTotal(),lv=levelOf(n),sk=streakNow(),mis=(P().mistakes||[]).length;
  let nextL=null;for(const sj of SUBJ){const tp=topicsOf(sj.id);for(const t of tp){const f=t.learn.find(l=>!doneL(l));if(f){nextL=f;break}}if(nextL)break}
  app.innerHTML=`<header class="hero">${deco('home')}<div class="wrap"><div class="herorow">${logoB()}<div style="flex:1"><h1>Hi ${esc(firstName())}! 👋</h1><p class="lede">${sk>1?`${sk} days in a row! Keep your streak going.`:'Pick a subject and start your adventure.'}</p></div></div>
  <div class="stats"><div class="stat"><b>⭐ ${n}</b><small>stars</small></div><div class="stat"><b>🔥 ${sk}</b><small>day streak${(P().streak||{}).f?` · 🛡️${P().streak.f}`:''}</small></div>${goalStat()}<div class="stat lvl"><b>${lv.L[2]} ${lv.L[1]}</b><small>${lv.nx?`${lv.nx[0]-n} stars to ${lv.nx[1]}`:'Top level!'}</small><span class="sprog"><i style="width:${lv.pct}%"></i></span></div></div></div></header>
  <main class="wrap">${noticeBanner()}${levelPills()}<div class="subjgrid">${SUBJ.map(s=>{const ls=mine().filter(l=>l.subject===s.id&&l.kind!=='test'&&l.kind!=='bank'),done=ls.filter(doneL).length;return `<button class="subj" data-s="${s.id}" style="--c1:${s.c1};--c2:${s.c2}"><span class="mas" aria-hidden="true">${s.mas}</span><span class="sbody"><b>${s.title}</b><small>${s.desc}</small><span class="chips"><span class="cchip">${ls.length?`${done}/${ls.length} mini-lessons`:'Coming soon'}</span></span>${ls.length?`<span class="sprogbar"><i style="width:${Math.round(100*done/ls.length)}%"></i></span>`:''}</span><span aria-hidden="true" style="font-size:24px">▶</span></button>`}).join('')}</div>
  <section class="jump"><h2>🚀 Jump in</h2><div class="jrow">
   ${dcJump()}<button class="jb j1" id="jc"><span class="jic">▶️</span><b>Continue</b><small>${nextL?esc(nextL.title.slice(0,40)):'Pick a subject above'}</small></button>
   <button class="jb j2" id="jq"><span class="jic">⚡</span><b>Quick quiz</b><small>Mixed questions, random every time</small></button>
   <button class="jb j3" id="jx"><span class="jic">📝</span><b>Exam practice</b><small>Questions from exam papers</small></button>
   <button class="jb j4" id="tm"><span class="jic">🛠️</span><b>Fix my mistakes</b><small>${mis?mis+' to practise':'Nothing to fix. Great!'}</small></button>
   <button class="jb j5" data-go="asg"><span class="jic">📬</span><b>Homework</b><small>${S.asgUnseen?S.asgUnseen+' new':'Hand in your work'}</small></button></div></section></main>${nav('home')}`;
  wireNav();wireLevel(home);app.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>subject(b.dataset.s));$('#tm').onclick=()=>mis?retryMistakes():toast('No mistakes to fix yet. 🎉');
  {const j=$('.jump'),g=$('.subjgrid');if(j&&g)g.parentNode.insertBefore(j,g)}
  $('#jc').onclick=()=>nextL?openLesson(nextL.id):toast('Pick a subject to start. 🌟');
  $('#jq').onclick=()=>{const c=SUBJ.map(s=>[s,mine().filter(l=>l.subject===s.id&&l.nq).length]).sort((a,b)=>b[1]-a[1])[0];c&&c[1]?bank(c[0].id):toast('Questions are on their way. Come back soon!')};
  $('#jx').onclick=()=>examHub();const jd=$('#jd');if(jd)jd.onclick=dailyChallenge;noticePopup();flushPops()}
function topicsOf(sid){const ls=mine().filter(l=>l.subject===sid&&l.kind!=='bank'),map=new Map();ls.forEach(l=>{const t=l.topic||'More lessons';if(!map.has(t))map.set(t,[]);map.get(t).push(l)});return [...map.entries()].sort((x,y)=>tSort(sid+'|'+S.level)(x[0],y[0])).map(([t,items])=>({t,learn:items.filter(x=>x.kind!=='test'),test:items.filter(x=>x.kind==='test')}))}
const TCOL=[['#7c3aed','#d6338a'],['#0272b8','#0a8aa8'],['#e2520a','#d92d2d'],['#047857','#5a9a0c'],['#4f46e5','#0272b8'],['#be1fd0','#e2520a']];
const subjHero=(s,total,tp,back)=>`<header class="hero" style="--brand:${s.c1};--brand2:${s.c2}">${deco(s.id)}<div class="wrap"><div class="topbar"><button class="btn sm" id="bk">${back}</button></div><div class="herorow"><div class="mascot" aria-hidden="true">${s.mas}</div><div><h1>${s.title}</h1><p class="lede">${lvlName(S.level)} · ${total?`${tp.length} topic${tp.length>1?'s':''}, ${total} mini-lessons`:s.desc}</p></div></div></div></header>`;
async function subject(id){
  window.scrollTo(0,0);stopSpeak();const s=subj(id);await loadLessons();
  const tp=topicsOf(id),total=tp.reduce((a,t)=>a+t.learn.length,0);
  app.innerHTML=subjHero(s,total,tp,'← Home')+`<main class="wrap wide">${levelPills()}${tp.length?`${crownSummary(tp)}<h2 class="sec">Pick a topic</h2><div class="tgrid">${tp.map((t,ti)=>{const dn=t.learn.filter(doneL).length,pct=t.learn.length?Math.round(100*dn/t.learn.length):0,c=TCOL[ti%TCOL.length],all=t.learn.length&&dn===t.learn.length;return `<button class="tblock ${all?'full':''}" data-t="${esc(t.t)}" style="--t1:${c[0]};--t2:${c[1]}"><span class="tn">${all?'✓':ti+1}</span><b>${esc(t.t)}</b><small>${dn}/${t.learn.length} done${t.test.length?' · topic test':''}</small>${crownChip(t)}<span class="tbar"><i style="width:${pct}%"></i></span></button>`}).join('')}</div>
  <div class="tiles" style="margin:18px 0 30px"><button class="tile" id="qb"><span class="tic">🎯</span><b>Question bank</b><small id="qbs">Random practice questions</small></button><button class="tile" id="mk"><span class="tic">⏱️</span><b>Subject challenge</b><small>A timed mix of questions</small></button></div><div id="exw"></div>`
  :`<div class="panel soon"><div style="font-size:54px">🚧</div><h3>Lessons are on their way!</h3><p class="hint">Your teacher is getting ${esc(s.title)} for ${lvlName(S.level)} ready. Come back soon.</p></div><div id="exw"></div>`}</main>${nav('home')}`;
  wireNav();wireLevel(()=>subject(id));$('#bk').onclick=home;
  app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>topicPage(id,b.dataset.t));
  const mk=$('#mk');if(mk)mk.onclick=()=>mock(id);const qb=$('#qb');if(qb){qb.onclick=()=>bank(id);bankInfo(id)}examInfo(id)}
/* a topic opens as its own page: pick a mini-lesson */
async function topicPage(id,tname){
  window.scrollTo(0,0);stopSpeak();const s=subj(id);await loadLessons();
  const tp=topicsOf(id),ti=tp.findIndex(x=>x.t===tname),t=tp[ti];if(!t)return subject(id);
  const dn=t.learn.filter(doneL).length,pct=t.learn.length?Math.round(100*dn/t.learn.length):0,c=TCOL[ti%TCOL.length];
  const nextL=t.learn.find(l=>!doneL(l));
  app.innerHTML=`<header class="hero" style="--brand:${c[0]};--brand2:${c[1]}">${deco(s.id)}<div class="wrap"><div class="topbar"><button class="btn sm" id="bk">← ${esc(s.title)} topics</button></div><div class="herorow"><div class="mascot" aria-hidden="true">${s.mas}</div><div style="flex:1"><h1>${esc(t.t)}</h1><p class="lede">${dn}/${t.learn.length} mini-lessons done${t.test.length?' · topic test at the end':''}</p>${crownLine(t)}<span class="tbar big"><i style="width:${pct}%"></i></span></div></div></div></header>
  <main class="wrap wide"><h2 class="sec">Pick a mini-lesson</h2><div class="lgrid">${t.learn.map((l,i)=>{const r=(P().lessons||{})[l.id]||{},cc=TCOL[(ti+i)%TCOL.length];return `<button class="lblock ${r.read?'read':''}" data-l="${l.id}" style="--t1:${cc[0]};--t2:${cc[1]}"><span class="lno">${r.read?'✓':esc(l.emoji||EM[i%EM.length])}</span><b>${esc(l.title)}</b><small>${l.np} card${l.np>1?'s':''} · about ${Math.max(1,l.np)} min</small><span class="lgo">${r.read?'Read again':nextL&&nextL.id===l.id?'Start here ▶':'Open ▶'}</span></button>`}).join('')}
  ${t.test.map(l=>{const r=(P().lessons||{})[l.id]||{},b=r.b||{},st=(b.mcq||0)+(b.fib||0)+(b.st||0);return `<button class="lblock test" data-l="${l.id}" style="--t1:#e2520a;--t2:#d92d2d"><span class="lno">🏆</span><b>${esc(l.title)}</b><small>${l.nq} question${l.nq===1?'':'s'}${st?` · best ⭐ ${st}`:''}${r.bp!=null?` · best ${r.bp}% ${crownOf(r.bp).e}`:''}</small><span class="lgo">Take the test ▶</span></button>`}).join('')}</div></main>${nav('home')}`;
  wireNav();$('#bk').onclick=()=>subject(id);app.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>openLesson(b.dataset.l))}
const backTo=L=>L.topic?topicPage(L.subject,L.topic):subject(L.subject);
/* ---- lesson reader: short, colourful cards ---- */
const CARD=['#6d3fe0','#e8477a','#0a9b7a','#e07a00','#0b6fc2','#b01e95'];
async function openLesson(id,pg){
  const r=await api('lessonGet',{id});if(!r.ok){toast(r.error);return}
  const L=r.lesson,s=subj(L.subject);window.scrollTo(0,0);
  if(L.kind==='test'||!L.pages.length)return lessonTest(L);
  let i=pg||0;const pages=L.pages,sib=S.lessons.filter(x=>x.subject===L.subject&&lvlOf(x)===lvlOf(L)&&(x.topic||'')===(L.topic||'')),at=sib.findIndex(x=>x.id===L.id),nextL=sib.slice(at+1).find(x=>x.kind!=='test'),testL=sib.find(x=>x.kind==='test'),hasQ=L.questions.length||sib.some(x=>x.nq);
  const paint=()=>{const p=pages[i],last=i===pages.length-1,col=CARD[(at+i)%CARD.length];
    app.innerHTML=`<header class="hero" style="--brand:${s.c1};--brand2:${s.c2}">${deco(s.id,1)}<div class="wrap"><div class="topbar"><button class="btn sm" id="bk">← ${esc(L.topic||s.title)}</button>${canSpeak()?'<button class="btn sm" id="ls">🔊 Listen</button>':''}</div><h1>${esc(L.emoji)} ${esc(L.title)}</h1><div class="lpb" aria-label="Page ${i+1} of ${pages.length}">${pages.map((_,k)=>`<i class="${k<=i?'on':''}"></i>`).join('')}</div></div></header>
    <main class="wrap"><article class="reader card" id="rd" style="--cc:${col}" aria-live="polite">${p.title?`<h2>${esc(p.title)}</h2>`:''}<div class="rich">${rich(p.body)}</div></article>
    <div class="actions" style="justify-content:space-between"><button class="btn" id="pv" ${i?'':'disabled'}>◀ Back</button>${last?'':'<button class="btn primary big" id="nx">Next ▶</button>'}</div>
    ${last?`<div class="res" id="fin"><div class="stars">⭐⭐</div><h3>Mini-lesson done!</h3><div class="actions" style="justify-content:center">${hasQ?'<button class="btn primary big" id="go">Quick check 🚀</button>':''}${nextL?`<button class="btn ${hasQ?'':'primary big'}" id="nl">Next mini-lesson ▶</button>`:testL?'<button class="btn primary big" id="tt">Take the topic test 🏆</button>':''}<button class="btn" id="bk2">Back to the topic</button></div></div>`:''}</main>`;
    $('#bk').onclick=()=>{stopSpeak();backTo(L)};const ls=$('#ls');if(ls)ls.onclick=()=>speak((p.title?p.title+'. ':'')+p.body);
    $('#pv').onclick=()=>{stopSpeak();i--;paint();window.scrollTo(0,0)};const nx=$('#nx');if(nx)nx.onclick=()=>{stopSpeak();i++;paint();window.scrollTo(0,0)};
    if(last){const rc=rec(L.id);rc.last=Date.now();if(!rc.at)rc.at=Date.now();rc.sid=L.subject;const lk=L.id+'|'+dayKey();if(!LOGGED.has(lk)){LOGGED.add(lk);logAct('read',{id:L.id,sid:L.subject,title:L.title})}if(!rc.read){rc.read=true;touchStreak();queueSave();beep('star');confetti();toast('⭐⭐ +2 stars for reading!')}
      const g=$('#go');if(g)g.onclick=()=>{stopSpeak();lessonTest(L)};const nl=$('#nl');if(nl)nl.onclick=()=>{stopSpeak();openLesson(nextL.id)};const tt=$('#tt');if(tt)tt.onclick=()=>{stopSpeak();openLesson(testL.id)};$('#bk2').onclick=()=>{stopSpeak();backTo(L)}}
    let x0=null;const rd=$('#rd');rd.ontouchstart=e=>{x0=e.touches[0].clientX};rd.ontouchend=e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)<70)return;if(dx<0&&i<pages.length-1){stopSpeak();i++;paint()}else if(dx>0&&i>0){stopSpeak();i--;paint()}}};
  paint()}
