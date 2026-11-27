/* =============== administrator =============== */
let ADM_TAB='lessons',ADM_F={sub:'',lv:'',q:'',open:{},last:'',addOpen:false};
const nm_=s=>esc(s.fullName||s.username)+(s.fullName?` <span class="meta">(${esc(s.username)})</span>`:'');
async function adminHome(tab){document.body.classList.remove('bgfun');
  if(tab)ADM_TAB=tab;window.scrollTo(0,0);document.body.style.paddingBottom='0';
  const r=await api('me');if(r.ok)S.pending=r.pending||0;
  app.innerHTML=`<header class="hero"><div class="wrap"><div class="topbar"><span class="brandn">${logoB("sm")} ${APP_NAME} · Teacher</span><button class="btn sm" id="so">Sign out</button></div></div></header><main class="wrap" style="padding-bottom:40px"><div class="admtabs" role="tablist">${[['lessons','📚 Lessons'],['learners','👧 Learners'+(S.pending?` (${S.pending} new)`:'')],['exams','📝 Exams'],['asg','📬 Homework'],['set','⚙️ Settings & backup']].map(([k,l])=>`<button data-at="${k}" class="${ADM_TAB===k?'on':''}">${l}</button>`).join('')}</div><div id="ap"></div></main>`;
  $('#so').onclick=signOut;app.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>adminHome(b.dataset.at));
  const ap=$('#ap');({lessons:adminLessons,learners:adminLearners,exams:adminExams,asg:adminAssign,set:adminSettings})[ADM_TAB](ap)}
/* ---------- learners ---------- */
let ADM_L={q:'',yr:'',st:'',sort:'new'};
const ago=t=>{if(!t)return 'never';const m=Math.floor((Date.now()-t)/6e4);if(m<2)return 'just now';if(m<60)return m+' min ago';const h=Math.floor(m/60);if(h<24)return h+' h ago';const d=Math.floor(h/24);return d+' day'+(d>1?'s':'')+' ago'};
const accOf=sm=>sm&&sm.qAll?Math.round(100*sm.okAll/sm.qAll):null;
const KIC={read:'📖',check:'🚀',test:'📝',mock:'⏱️',exam:'🎓',bank:'🎯'},KNM={read:'Read',check:'Quick check',test:'Topic test',mock:'Subject challenge',exam:'Exam practice',bank:'Question bank'};
async function adminLearners(ap){
  const r=await api('listUsers');if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const pend=r.users.filter(u=>u.status==='pending'),rest=r.users.filter(u=>u.status!=='pending'),act=rest.filter(u=>u.status==='active');
  const week=Date.now()-7*864e5,onWeek=act.filter(u=>(u.lastSeen||0)>week),idle=act.filter(u=>(u.lastSeen||0)<=week);
  const tot=(f)=>act.reduce((a,u)=>a+f(u),0),qs=tot(u=>u.sm.qAll),oks=tot(u=>u.sm.okAll);
  const top=[...act].sort((a,b)=>b.stars-a.stars).slice(0,5).filter(u=>u.stars>0);
  const card=u=>{const sm=u.sm||{},ac=accOf(sm),seen=u.lastSeen||u.lastLogin||0,cold=u.status==='active'&&seen&&seen<week;
    return `<div class="ucard"><div style="flex:1;min-width:230px"><b>${nm_(u)}</b> <span class="badge ${u.status==='active'?'':'d'}">${u.status}</span><span class="badge">${lvlName(u.year||u.level)}</span>${cold?'<span class="badge d">not seen for a week</span>':''}${u.resetReq?'<span class="badge d">asked for a new password</span>':''}
    <div class="meta">📞 ${esc(u.phone)} · 🔑 ${r.vaultSet?(u.pw?`<span class="pw" data-pw="${esc(u.pw)}">show</span>`:'not stored'):'not stored (set PASSWORD_VAULT_KEY)'}</div>
    <div class="meta">⭐ <b>${u.stars}</b> · 📖 ${sm.readN||0} read · 📝 ${sm.testsN||0} tests · 🔥 ${u.streak} · 🎯 ${ac==null?'no answers yet':ac+'% right'} · ⏱ ${sm.min7||0} min this week</div>
    <div class="meta">Last seen <b>${ago(seen)}</b> · ${u.logins||0} sign-ins · active ${sm.act7||0}/7 days</div></div>
    <div class="actions" style="margin:0">${u.status==='pending'?`<button class="btn sm good" data-st="active" data-u="${esc(u.username)}">Approve</button><button class="btn sm danger" data-st="rejected" data-u="${esc(u.username)}">Reject</button>`:`<button class="btn sm primary" data-pg="${esc(u.username)}">📊 Progress</button><button class="btn sm" data-pwr="${esc(u.username)}">New password</button><button class="btn sm" data-yr="${esc(u.username)}">Change year</button><button class="btn sm" data-rp="${esc(u.username)}">Reset progress</button><button class="btn sm" data-st="${u.status==='active'?'deactivated':'active'}" data-u="${esc(u.username)}">${u.status==='active'?'Deactivate':'Activate'}</button>`}<button class="btn sm danger" data-del="${esc(u.username)}">Delete</button></div></div>`};
  ap.innerHTML=`${pend.length?`<div class="panel"><h3>Waiting for approval (${pend.length})</h3>${pend.map(card).join('')}<div class="actions"><button class="btn primary" id="aa">Approve all</button></div></div>`:''}
  <div class="panel"><h3>Class at a glance</h3><div class="kpis"><div class="kpi"><b>${act.length}</b><small>active learners</small></div><div class="kpi"><b>${onWeek.length}</b><small>seen this week</small></div><div class="kpi ${idle.length?'warn':''}"><b>${idle.length}</b><small>not seen for 7+ days</small></div><div class="kpi"><b>${tot(u=>u.sm.readN)}</b><small>lessons read</small></div><div class="kpi"><b>${qs?Math.round(100*oks/qs)+'%':'-'}</b><small>answers right (${qs})</small></div><div class="kpi"><b>${Math.round(tot(u=>u.sm.min7)/60*10)/10}</b><small>hours learned this week</small></div></div>
  ${top.length?`<h4 style="margin:14px 0 6px">🏆 Top learners</h4><div class="toplist">${top.map((u,i)=>`<span class="badge">${['🥇','🥈','🥉','4️⃣','5️⃣'][i]} ${esc(u.fullName||u.username)} · ⭐ ${u.stars}</span>`).join(' ')}</div>`:''}
  <div class="actions"><button class="btn sm" id="csv">⬇️ Download progress sheet (CSV)</button></div></div>
  <div class="panel"><h3>Learners (<span id="lcnt">${rest.length}</span>)</h3><div class="fchips"><input id="lq" type="search" placeholder="Search name or username" value="${esc(ADM_L.q)}" style="flex:1;min-width:180px"><select id="lyr"><option value="">All years</option>${LVL.map(l=>`<option value="${l[0]}" ${ADM_L.yr===l[0]?'selected':''}>${l[1]}</option>`).join('')}</select><select id="lst"><option value="">Any status</option><option value="active" ${ADM_L.st==='active'?'selected':''}>Active</option><option value="deactivated" ${ADM_L.st==='deactivated'?'selected':''}>Deactivated</option><option value="rejected" ${ADM_L.st==='rejected'?'selected':''}>Rejected</option></select><select id="lso">${[['new','Newest first'],['stars','Most stars'],['seen','Seen most recently'],['idle','Not seen the longest'],['name','Name A-Z'],['week','Most active this week']].map(([k,n])=>`<option value="${k}" ${ADM_L.sort===k?'selected':''}>${n}</option>`).join('')}</select></div><div id="llist"></div></div>`;
  const again=()=>adminLearners(ap);
  const SORT={new:(a,b)=>b.createdAt-a.createdAt,stars:(a,b)=>b.stars-a.stars,seen:(a,b)=>(b.lastSeen||0)-(a.lastSeen||0),idle:(a,b)=>(a.lastSeen||0)-(b.lastSeen||0),name:(a,b)=>(a.fullName||a.username).localeCompare(b.fullName||b.username),week:(a,b)=>(b.sm.min7||0)-(a.sm.min7||0)};
  const draw=()=>{const q=ADM_L.q.trim().toLowerCase(),L=rest.filter(u=>(!ADM_L.yr||(u.year||u.level)===ADM_L.yr)&&(!ADM_L.st||u.status===ADM_L.st)&&(!q||((u.fullName||'')+' '+u.username).toLowerCase().includes(q))).sort(SORT[ADM_L.sort]);
    $('#lcnt').textContent=L.length+(L.length!==rest.length?' of '+rest.length:'');$('#llist').innerHTML=L.map(card).join('')||'<p class="hint">No learners match.</p>';wire($('#llist'))};
  const wire=(root)=>{
    root.querySelectorAll('.pw').forEach(s=>s.onclick=()=>{s.textContent=s.textContent==='show'?s.dataset.pw:'show'});
    root.querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>adminLearnerView(ap,b.dataset.pg));
    root.querySelectorAll('[data-st]').forEach(b=>b.onclick=async()=>{const x=await api('setStatus',{username:b.dataset.u,status:b.dataset.st});toast(x.ok?'Done':x.error);adminHome()});
    root.querySelectorAll('[data-pwr]').forEach(b=>b.onclick=async()=>{const p=prompt('New password for '+b.dataset.pwr+' (at least 8 characters):');if(!p)return;const x=await api('adminResetPassword',{username:b.dataset.pwr,newPassword:p});toast(x.ok?'Password changed':x.error);if(x.ok)again()});
    root.querySelectorAll('[data-yr]').forEach(b=>b.onclick=async()=>{const v=prompt('Which year for '+b.dataset.yr+'? Type 1 for JHS 1, 2 for JHS 2, or 3 for JHS 3.');if(!v)return;const y={'1':'b7','2':'b8','3':'b9'}[v.trim().replace(/[^123]/g,'').slice(0,1)];if(!y)return toast('Type 1, 2 or 3');const x=await api('userSetYear',{username:b.dataset.yr,year:y});toast(x.ok?'Year changed':x.error);if(x.ok)again()});
    root.querySelectorAll('[data-rp]').forEach(b=>b.onclick=async()=>{if(!confirm('Reset all stars, lessons and streak for '+b.dataset.rp+'?'))return;const x=await api('adminResetProgress',{username:b.dataset.rp});toast(x.ok?'Progress reset':x.error);if(x.ok)again()});
    root.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete '+b.dataset.del+' and all their work? This cannot be undone.'))return;const x=await api('deleteUser',{username:b.dataset.del});toast(x.ok?'Deleted':x.error);adminHome()})};
  wire(ap);
  $('#lq').oninput=e=>{ADM_L.q=e.target.value;draw()};$('#lyr').onchange=e=>{ADM_L.yr=e.target.value;draw()};$('#lst').onchange=e=>{ADM_L.st=e.target.value;draw()};$('#lso').onchange=e=>{ADM_L.sort=e.target.value;draw()};
  $('#csv').onclick=()=>{const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"',rows=[['Name','Username','Year','Status','Phone','Stars','Lessons read','Tests taken','Streak','Answers given','Answers right %','Minutes this week','Days active (7)','Sign-ins','Last seen','Joined']];
    rest.forEach(u=>{const s=u.sm||{};rows.push([u.fullName,u.username,lvlName(u.year||u.level),u.status,u.phone,u.stars,s.readN,s.testsN,u.streak,s.qAll,accOf(s),s.min7,s.act7,u.logins,u.lastSeen?new Date(u.lastSeen).toISOString().slice(0,16).replace('T',' '):'',new Date(u.createdAt).toISOString().slice(0,10)])});
    const blob=new Blob(['﻿'+rows.map(x=>x.map(q).join(',')).join('\n')],{type:'text/csv'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='learner-progress-'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove()};
  draw();
  const aa=$('#aa');if(aa)aa.onclick=async()=>{const x=await api('approveAll');toast(x.ok?x.approved+' approved':x.error);adminHome()};
}
/* ---------- one learner's progress in detail ---------- */
async function adminLearnerView(ap,username){
  ap.innerHTML='<div class="panel"><p class="hint">Loading…</p></div>';
  const [d,ll]=await Promise.all([api('adminLearnerDetail',{username}),api('lessonList')]);
  if(!d.ok){ap.innerHTML=`<div class="msg err">${esc(d.error)}</div>`;return}
  const u=d.user,p=d.progress||{},sm=d.sm,yr=u.year||u.level,les=p.lessons||{},days=p.days||{},hist=(p.hist||[]).slice().reverse();
  const all=(ll.ok?ll.lessons:[]).filter(l=>l.status==='published'&&(l.level||'b7')===yr);
  const ac=accOf(sm);
  const keys=[];for(let k=13;k>=0;k--){const x=new Date();x.setDate(x.getDate()-k);keys.push(dayKey(x))}
  const mxq=Math.max(5,...keys.map(k=>(days[k]||{}).q||0)),mxm=Math.max(10,...keys.map(k=>Math.round(((days[k]||{}).t||0)/60)));
  const bars=keys.map(k=>{const v=days[k]||{},m=Math.round((v.t||0)/60);return `<div class="dbar" title="${k}: ${v.q||0} answers, ${v.r||0} lessons read, ${m} min"><span class="dq" style="height:${Math.round(100*(v.q||0)/mxq)}%"></span><span class="dm" style="height:${Math.round(100*m/mxm)}%"></span><small>${+k.slice(8)}</small></div>`}).join('');
  const subjHtml=SUBJ.map(s=>{const L=all.filter(l=>l.subject===s.id&&l.kind==='learn');if(!L.length)return '';const rd=L.filter(l=>(les[l.id]||{}).read).length,pct=Math.round(100*rd/L.length);
    const tops=[];L.forEach(l=>{const t=l.topic||'(no topic)';let g=tops.find(x=>x.t===t);if(!g)tops.push(g={t,a:[]});g.a.push(l)});
    const tests=all.filter(l=>l.subject===s.id&&l.kind==='test');
    return `<details class="gs"><summary>${s.mas} <b>${s.title}</b> <span class="cnt">${rd}/${L.length} lessons read · ${pct}%</span></summary><div style="padding:6px 14px 12px"><div class="pbarw"><i style="width:${pct}%"></i></div>
    ${tops.map(g=>{const r2=g.a.filter(l=>(les[l.id]||{}).read).length,pc=Math.round(100*r2/g.a.length),tl=tests.find(t=>(t.topic||'')===(g.a[0].topic||'')),b=tl&&(les[tl.id]||{}).b,bs=b?(b.mcq||0)+(b.fib||0)+(b.st||0):0;
      return `<div class="trow"><div style="flex:1;min-width:170px"><b>${esc(g.t)}</b><div class="pbarw sm"><i style="width:${pc}%"></i></div></div><span class="meta">${r2}/${g.a.length} read${tl?(bs?` · test best ⭐ ${bs}`:' · test not taken'):''}</span></div>`}).join('')}
    ${(p.mock||{})[s.id]?`<div class="meta" style="margin-top:6px">⏱️ Subject challenge best: <b>${p.mock[s.id].best}/${p.mock[s.id].n}</b> (${ago(p.mock[s.id].at)})</div>`:''}</div></details>`}).join('');
  ap.innerHTML=`<div class="panel"><div class="actions" style="margin:0"><button class="btn sm" id="pb">← All learners</button></div>
  <h3 style="margin-top:10px">${nm_(u)} <span class="badge">${lvlName(yr)}</span> <span class="badge ${u.status==='active'?'':'d'}">${u.status}</span></h3>
  <div class="meta">📞 ${esc(u.phone)} · joined ${fmtD(u.createdAt)} · last seen <b>${ago(u.lastSeen)}</b> · ${u.logins} sign-ins${u.lastLogin?' · last sign-in '+fmtD(u.lastLogin):''}</div>
  <div class="kpis" style="margin-top:12px"><div class="kpi"><b>⭐ ${d.stars}</b><small>stars</small></div><div class="kpi"><b>${sm.readN}</b><small>lessons read</small></div><div class="kpi"><b>${sm.testsN}</b><small>tests / challenges taken</small></div><div class="kpi"><b>🔥 ${(p.streak&&p.streak.d>=dayKey(new Date(Date.now()-864e5)))?p.streak.n:0}</b><small>day streak</small></div><div class="kpi"><b>${ac==null?'-':ac+'%'}</b><small>answers right (${sm.qAll})</small></div><div class="kpi"><b>${sm.min7}</b><small>minutes this week</small></div><div class="kpi"><b>${sm.minAll}</b><small>minutes in total</small></div><div class="kpi ${sm.mistakes?'warn':''}"><b>${sm.mistakes}</b><small>questions to revise</small></div></div></div>
  <div class="panel"><h3>Last 14 days</h3><div class="dchart">${bars}</div><p class="hint"><span class="lg q"></span> answers given &nbsp; <span class="lg m"></span> minutes learning (hover a bar for details)</p></div>
  <div class="panel"><h3>Progress by subject and topic</h3>${subjHtml||'<p class="hint">No published lessons for this year yet.</p>'}</div>
  <div class="panel"><h3>Recent activity</h3>${hist.length?`<div class="hist">${hist.slice(0,30).map(h=>`<div class="hrow"><span>${KIC[h.k]||'•'}</span><div style="flex:1"><b>${esc(h.title||KNM[h.k]||h.k)}</b><div class="meta">${KNM[h.k]||h.k} · ${fmtD(h.t)}</div></div>${h.n?`<span class="badge ${h.c/h.n>=.6?'':'d'}">${h.c}/${h.n}</span>`:''}</div>`).join('')}</div>`:'<p class="hint">Nothing recorded yet. Activity is recorded from v1.10.0 onwards.</p>'}</div>`;
  $('#pb').onclick=()=>adminLearners(ap)}
/* ---------- importers: Word / PDF -> reading text ---------- */
function htmlToMarkup(html){
  const d=new DOMParser().parseFromString(html,'text/html'),out=[];
  const inl=n=>{let s='';n.childNodes.forEach(c=>{if(c.nodeType===3)s+=c.nodeValue;else if(c.nodeType===1){const t=c.tagName.toLowerCase();if(t==='img')return;const i=inl(c);if(t==='strong'||t==='b')s+=i.trim()?'**'+i.trim()+'** ':'';else if(t==='sup')s+='^{'+i+'}';else if(t==='sub')s+='_{'+i+'}';else if(t==='br')s+='\n';else s+=i}});return s};
  const clean=s=>s.replace(/\*\*\s*\*\*/g,'').replace(/[ \t]+/g,' ').replace(/ ([,.;:!?])/g,'$1').trim();
  d.body.childNodes.forEach(n=>{if(n.nodeType!==1)return;const t=n.tagName.toLowerCase();
    if(/^h[1-6]$/.test(t)){const x=clean(inl(n).replace(/\*\*/g,''));if(x)out.push('## '+x);return}
    if(t==='ul'||t==='ol'){let k=0;n.querySelectorAll(':scope>li').forEach(li=>{const x=clean(inl(li));if(x)out.push((t==='ul'?'- ':(++k)+'. ')+x)});out.push('');return}
    if(t==='table'){n.querySelectorAll('tr').forEach(tr=>{const cells=[...tr.children].map(c=>clean(inl(c))).filter(Boolean);if(cells.length)out.push('- '+cells.join(' | '))});out.push('');return}
    if(t==='p'){const x=clean(inl(n));if(!x)return;const bare=x.replace(/\*\*/g,'');if(/^\*\*[^*]+\*\*$/.test(x)&&bare.split(/\s+/).length<=8&&!/[.?!]$/.test(bare))out.push('','## '+bare,'');else out.push(x,'')}});
  return out.join('\n').replace(/\n{3,}/g,'\n\n').trim()}
async function readDocx(file){await loadScript(LIBS.mammoth,()=>window.mammoth);const r=await window.mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()},{convertImage:window.mammoth.images.imgElement(()=>Promise.resolve({src:''}))});return htmlToMarkup(r.value)}
async function readPdf(file){
  await loadScript(LIBS.pdf,()=>window.pdfjsLib);window.pdfjsLib.GlobalWorkerOptions.workerSrc=LIBS.worker[0];
  const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,lines=[];
  for(let p=1;p<=pdf.numPages;p++){const tc=await (await pdf.getPage(p)).getTextContent(),rows=new Map();
    tc.items.forEach(it=>{if(!it.str||!it.str.trim()&&!it.hasEOL&&it.str!==' ')return;const y=Math.round(it.transform[5]/2);const r=rows.get(y)||{y:it.transform[5],h:0,xs:[]};r.h=Math.max(r.h,it.height||Math.abs(it.transform[3])||0);r.xs.push([it.transform[4],it.str,/bold/i.test(it.fontName||'')]);rows.set(y,r)});
    [...rows.values()].sort((a,b)=>b.y-a.y).forEach(r=>{r.xs.sort((a,b)=>a[0]-b[0]);const txt=r.xs.map(x=>x[1]).join('').replace(/\s+/g,' ').trim();if(txt)lines.push({t:txt,h:r.h,y:r.y,b:r.xs.every(x=>x[2]||!x[1].trim()),pg:p})});}
  const hs=lines.map(l=>l.h).filter(Boolean).sort((a,b)=>a-b),med=hs[Math.floor(hs.length/2)]||10,out=[];let prev=null;
  for(const l of lines){const head=(l.h>med*1.22||(l.b&&l.t.split(/\s+/).length<=8&&!/[.?!,]$/.test(l.t)))&&l.t.length<=90,bullet=/^([•\-*–]|\d{1,2}[.)])\s+/.test(l.t);
    const gap=prev&&prev.pg===l.pg?prev.y-l.y:0,newPara=!prev||prev.pg!==l.pg&&/[.?!:]$/.test(prev.t)||gap>l.h*1.9||head||bullet||(prev&&prev.head);
    if(head){out.push('','## '+l.t,'')}else if(bullet){out.push(l.t.replace(/^[•–*]\s+/,'- '))}else if(newPara||!out.length||!out[out.length-1]){out.push('',l.t)}else out[out.length-1]+=' '+l.t;l.head=head;prev=l}
  return out.join('\n').replace(/\n{3,}/g,'\n\n').trim()}
const QMARK=/^(##\s*)?(\*\*)?\s*(questions?|exercises?|test yourself|quiz|practice( questions)?|check your understanding|review questions|assessment|self[- ]?test|let'?s test)\b.{0,30}$/i;
function splitLesson(text,fname){
  let lines=text.replace(/\r/g,'').split('\n'),qi=lines.findIndex(l=>QMARK.test(l.trim())&&l.trim().length<60);
  const read=(qi>=0?lines.slice(0,qi):lines).join('\n').trim(),qtext=qi>=0?lines.slice(qi+1).join('\n').trim():'';
  let body=read,title=fname.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim();
  const m=body.match(/^##\s+(.+)\n+/);if(m&&m[1].length<=70){title=m[1];body=body.slice(m[0].length)}
  const W=s=>(s.match(/\S+/g)||[]).length,tot=W(body),n=tot<150?1:tot<500?2:tot<=1800?3:Math.min(6,Math.round(tot/600));
  const units=[];body.split(/\n\s*\n/).forEach(b=>{b=b.trim();if(!b)return;if(/^##\s/.test(b)&&!b.includes('\n')&&units.length===0){units.push(b);return}units.push(b)});
  const merged=[];for(let i=0;i<units.length;i++){const u=units[i];if(/^##\s[^\n]*$/.test(u)&&i+1<units.length){units[i+1]=u+'\n'+units[i+1]}else merged.push(u)}
  const pages=[],target=tot/n;let acc=[],w=0;
  merged.forEach((u,i)=>{const uw=W(u),isH=/^##\s/.test(u);if(acc.length&&pages.length<n-1&&(w>=target||(isH&&w>=target*.6))){pages.push(acc);acc=[];w=0}acc.push(u);w+=uw});if(acc.length)pages.push(acc);
  const out=pages.map((p,i)=>{let b=p.join('\n\n'),t='';const h=b.match(/^##\s+(.+)\n+/);if(h){t=h[1];b=b.slice(h[0].length)}return{title:t||'Part '+(i+1),body:b.trim()}});
  return{title,pages:out.length?out:[{title:'Part 1',body:''}],qtext}}
function parseQs(text){
  const lines=String(text||'').replace(/\r/g,'').split('\n'),qs=[],warn=[];let cur=null,ctx='q';
  const blank=s=>s.replace(/_{2,}|\.{4,}|…{2,}/g,'___');
  const ansIn=s=>{const m=s.match(/^(.*?)\bans(?:wer)?\s*[:=]\s*(.*)$/i);return m?[m[1].trim(),m[2].trim()]:[s.trim(),null]};
  const flush=()=>{if(!cur)return;const c=cur;cur=null;
    if(c.t==='mcq'){const ci='ABCDE'.indexOf((c.ans||'').trim().charAt(0).toUpperCase());if(c.o.length<2)warn.push('Question "'+c.q.slice(0,40)+'" has fewer than 2 options.');else if(ci<0||ci>=c.o.length)warn.push('Question "'+c.q.slice(0,40)+'" has no Answer line.');else qs.push({t:'mcq',q:c.q.trim(),o:c.o.map(x=>x.trim()),c:ci,e:(c.e||'').trim()})}
    else if(c.t==='fib'){const q=blank(c.q.trim());if((q.match(/___/g)||[]).length!==1||!c.ans)warn.push('Fill-in "'+c.q.slice(0,40)+'" needs one blank and an Answer.');else qs.push({t:'fib',q,a:c.ans.trim(),e:(c.e||'').trim()})}
    else{const parts=c.parts.map(p=>{const mm=p.q.match(/\[(\d{1,2})\]/),q=p.q.replace(/\[\d{1,2}\]/,'').trim();let m=mm?+mm[1]:0,a='',pts=[];const ans=(p.ans||'').trim();if(ans.includes(';')){pts=ans.split(';').map(x=>x.trim()).filter(Boolean);if(!m)m=pts.length}else{a=ans;if(!m)m=1}return{q,m,a,pts,ideas:p.ideas||[]}});
      if(!parts.length||parts.some(p=>!p.q||(!p.a&&!p.pts.length)))warn.push('Structured "'+c.q.slice(0,40)+'" needs parts (a), (b)… each with an Answer.');else qs.push({t:'st',q:c.q.trim(),parts})}};
  for(const raw of lines){const l=raw.trim();if(!l)continue;let m;
    if((m=l.match(/^(?:fill|fib)\s*[:.\-]\s*(.*)$/i))){flush();const [q,a]=ansIn(m[1]);cur={t:'fib',q,ans:a};ctx='q';continue}
    if((m=l.match(/^(?:structured|st)\s*[:.\-]\s*(.*)$/i))){flush();cur={t:'st',q:m[1],parts:[]};ctx='q';continue}
    if(cur&&cur.t==='st'&&(m=l.match(/^\(([a-h])\)\s*(.*)$/i))){const [q,a]=ansIn(m[2]);cur.parts.push({q,ans:a});ctx='p';continue}
    if((m=l.match(/^(\d{1,3})[.)]\s+(.*)$/))&&!(cur&&cur.t==='st'&&false)){flush();cur={t:'mcq',q:m[2],o:[],ans:null};ctx='q';continue}
    if(cur&&cur.t==='mcq'&&(m=l.match(/^([A-E])[.)]\s+(.*)$/))){cur.o.push(m[2]);ctx='o';continue}
    if(cur&&cur.t==='st'&&cur.parts.length&&(m=l.match(/^(?:key )?ideas\s*[:=]\s*(.*)$/i))){const p=cur.parts[cur.parts.length-1];p.ideas=m[1].split('|').map(x=>{const z=x.split(/\s*(?:=|::)\s*/);return{t:(z[0]||'').trim(),k:(z[1]||'').split(',').map(w=>w.trim()).filter(Boolean)}}).filter(x=>x.t&&x.k.length);ctx='i';continue}
    if(cur&&(m=l.match(/^(?:ans(?:wer)?|correct(?: answer)?)\s*[:.\-=]\s*(.*)$/i))){if(cur.t==='st'){const p=cur.parts[cur.parts.length-1];if(p)p.ans=m[1]}else cur.ans=m[1];ctx='a';continue}
    if(cur&&(m=l.match(/^(?:explain|explanation|why|note)\s*[:.\-]\s*(.*)$/i))){cur.e=m[1];ctx='e';continue}
    if(!cur)continue;
    if(ctx==='q')cur.q+=' '+l;else if(ctx==='o')cur.o[cur.o.length-1]+=' '+l;else if(ctx==='e')cur.e+=' '+l;else if(ctx==='p'&&cur.parts.length){const p=cur.parts[cur.parts.length-1];p.ans!=null?p.ans+=' '+l:p.q+=' '+l}else if(ctx==='a'){if(cur.t==='st'){const p=cur.parts[cur.parts.length-1];if(p)p.ans+=' '+l}else cur.ans+=' '+l}}
  flush();return{qs,warn}}
function autoFib(pages){
  const out=[],seen=new Set();
  pages.forEach(p=>String(p.body||'').split('\n').forEach(line=>{if(/^##\s/.test(line))return;line=line.replace(/^([-•*]|\d+[.)])\s+/,'');
    (line.match(/[^.!?]+[.!?]?/g)||[]).forEach(s=>{s=s.trim();const ts=s.match(/\*\*(.+?)\*\*/g);if(!ts||ts.length!==1)return;const term=ts[0].slice(2,-2).trim();if(!term||term.length>40||term.split(/\s+/).length>3||s.length<25||s.length>220)return;
      const q=s.replace(ts[0],'___').replace(/\*\*|==/g,'');if(seen.has(q)||(q.match(/___/g)||[]).length!==1)return;seen.add(q);out.push({t:'fib',q,a:term,e:'',auto:true})})}));
  return out.slice(0,12)}
/* ---------- lessons list ---------- */
async function adminLessons(ap){
  const r=await api('lessonList');if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}S.torder=r.torder||{};
  S.lessons=r.lessons;
  ap.innerHTML=`<div id="afind0"></div><details class="panel addbox"${ADM_F.addOpen?' open':''}><summary><h3 style="display:inline">➕ Add or import lessons</h3> <span class="hint">Word/PDF notes, books, question files, or write by hand</span></summary>${qUploadHtml()}${bookPanelHtml()}<div class="panel"><h3>Add simple notes (Word or PDF)</h3><p class="hint">Upload a Word or PDF topic. It becomes a draft lesson split into reading pages (about 2 to 3). You then review it, add test questions and publish.</p>
  <div class="two"><label class="f">Subject<select id="us">${SUBJ.map(s=>`<option value="${s.id}">${s.title}</option>`).join('')}</select></label><label class="f">Word or PDF files<input type="file" id="uf" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple></label></div>
  <div class="actions"><button class="btn primary" id="ub">Create draft(s) from file(s)</button><button class="btn" id="nb">＋ Write a lesson by hand</button></div><div id="um"></div></div></details>
  <div class="panel" id="afind"><h3>Find a lesson</h3><div class="fchips" id="fs"></div><div class="fchips" id="fl"></div><label class="f" style="margin:8px 0 0"><input id="fq" type="search" placeholder="Search by lesson title or topic, e.g. loops, fractions, 4.4" value="${esc(ADM_F.q)}"></label><div class="hint" id="fcount" style="margin-top:6px"></div></div><div id="alist"></div>`;
  const ADD=ap.querySelectorAll('.panel');
  const byO=(x,y)=>(+x.order||0)-(+y.order||0)||String(x.title).localeCompare(y.title);
  const saveMoves=async(mv)=>{for(let i=0;i<mv.length;i+=20){const x=await api('lessonMove',{moves:mv.slice(i,i+20)});if(!x.ok){toast(x.error||'Could not save the new order');return false}}return true};
  const moveLesson=async(id,dst,beforeId)=>{const l=r.lessons.find(x=>x.id===id);if(!l)return;ADM_F.last=id;
    const same=x=>x.subject===l.subject&&x.level===l.level,dstL=r.lessons.filter(x=>same(x)&&(x.topic||'')===dst&&x.id!==id).sort(byO);
    let at=beforeId?dstL.findIndex(x=>x.id===beforeId):dstL.length;if(at<0)at=dstL.length;
    const pool=dstL.map(x=>+x.order||0).concat([+l.order||0]).sort((a,b)=>a-b);dstL.splice(at,0,l);
    const mv=[];let prev=-1;dstL.forEach((x,i)=>{let v=Math.max(pool[i]!==undefined?pool[i]:prev+1,prev+1);prev=v;if(v!==(+x.order||0)||(x.id===id&&(x.topic||'')!==dst))mv.push({id:x.id,order:v,topic:dst})});
    if(!mv.length)return;
    if(!(await saveMoves(mv)))return;mv.forEach(m=>{const x=r.lessons.find(y=>y.id===m.id);x.order=m.order;x.topic=m.topic});
    ADM_F.open['t|'+l.subject+'|'+l.level+'|'+dst]=true;drawList();const el=document.getElementById('r-'+id);if(el)el.scrollIntoView({block:'nearest'});toast('Order saved')};
  const topicsIn=(g)=>{const [sid,lv]=g.split('|'),names=[...new Set(r.lessons.filter(x=>x.subject===sid&&x.level===lv).map(x=>x.topic||'(no topic)'))];return names.sort(tSort(g))};
  const moveTopic=async(g,tn,beforeName)=>{const list=topicsIn(g).filter(x=>x!==tn);let at=beforeName?list.indexOf(beforeName):list.length;if(at<0)at=list.length;list.splice(at,0,tn);
    const x=await api('topicOrder',{key:g,list});if(!x.ok){toast(x.error);return}S.torder[g]=list;drawList();toast('Order saved')};
  const renameTopic=async(g,tn)=>{const nn=(prompt('New name for this topic:',tn)||'').trim();if(!nn||nn===tn)return;const [sid,lv]=g.split('|'),ls=r.lessons.filter(x=>x.subject===sid&&x.level===lv&&(x.topic||'(no topic)')===tn);
    const exists=topicsIn(g).includes(nn);if(exists&&!confirm('A topic called "'+nn+'" already exists. Merge these '+ls.length+' lessons into it?'))return;
    const base=exists?Math.max(0,...r.lessons.filter(x=>x.subject===sid&&x.level===lv&&(x.topic||'')===nn).map(x=>+x.order||0)):0;
    const mv=ls.sort(byO).map((x,i)=>({id:x.id,topic:nn,...(exists?{order:base+i+1}:{})}));if(!(await saveMoves(mv)))return;mv.forEach(m=>{const x=r.lessons.find(y=>y.id===m.id);x.topic=m.topic;if(m.order!==undefined)x.order=m.order});
    const o=(S.torder[g]||[]).map(x=>x===tn?nn:x).filter((x,i,a)=>a.indexOf(x)===i);if(S.torder[g]){await api('topicOrder',{key:g,list:o});S.torder[g]=o}
    ADM_F.open['t|'+sid+'|'+lv+'|'+nn]=true;drawList();toast('Topic renamed')};
  const dnd=(A)=>{let drag=null;const clr=()=>A.querySelectorAll('.dropbefore,.dropafter,.dropend').forEach(x=>x.classList.remove('dropbefore','dropafter','dropend'));
    const topicOf=el=>el.closest('details.gt');
    A.querySelectorAll('.lrow[draggable]').forEach(el=>{
      el.addEventListener('dragstart',e=>{drag={k:'L',id:el.dataset.id,g:el.dataset.g};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',el.dataset.id);el.classList.add('dragging');e.stopPropagation()});
      el.addEventListener('dragend',()=>{el.classList.remove('dragging');clr();drag=null});
      el.addEventListener('dragover',e=>{if(!drag||drag.k!=='L'||drag.g!==el.dataset.g||drag.id===el.dataset.id)return;e.preventDefault();const b=el.getBoundingClientRect();clr();el.classList.add(e.clientY>b.top+b.height/2?'dropafter':'dropbefore')});
      el.addEventListener('drop',e=>{if(!drag||drag.k!=='L'||drag.g!==el.dataset.g)return;e.preventDefault();const b=el.getBoundingClientRect(),after=e.clientY>b.top+b.height/2;let before=el.dataset.id;if(after){const n=el.nextElementSibling;before=n&&n.classList.contains('lrow')?n.dataset.id:null}const id=drag.id,dst=topicOf(el).dataset.tn;clr();if(before===id)return;moveLesson(id,dst==='(no topic)'?'':dst,before)})});
    A.querySelectorAll('details.gt').forEach(d=>{const sm=d.querySelector(':scope>summary'),h=sm.querySelector('.tdrag');
      h.addEventListener('dragstart',e=>{drag={k:'T',g:d.dataset.g,tn:d.dataset.tn};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',d.dataset.tn);e.stopPropagation()});h.addEventListener('dragend',()=>{clr();drag=null});h.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});
      sm.addEventListener('dragover',e=>{if(!drag||drag.g!==d.dataset.g)return;if(drag.k==='T'&&drag.tn===d.dataset.tn)return;e.preventDefault();clr();if(drag.k==='L')sm.classList.add('dropend');else{const b=sm.getBoundingClientRect();d.classList.add(e.clientY>b.top+b.height/2?'dropafter':'dropbefore')}});
      sm.addEventListener('drop',e=>{if(!drag||drag.g!==d.dataset.g)return;e.preventDefault();const k=drag.k,id=drag.id,tn=drag.tn,b=sm.getBoundingClientRect(),after=e.clientY>b.top+b.height/2;clr();
        if(k==='L')moveLesson(id,d.dataset.tn==='(no topic)'?'':d.dataset.tn,null);else{let before=d.dataset.tn;if(after){const n=d.nextElementSibling;before=n&&n.matches('details.gt')?n.dataset.tn:null}if(before!==tn)moveTopic(d.dataset.g,tn,before)}})})};
  const arrows=(A)=>{
    A.querySelectorAll('[data-lup],[data-ldn]').forEach(b=>b.onclick=()=>{const id=b.dataset.lup||b.dataset.ldn,l=r.lessons.find(x=>x.id===id),t=l.topic||'',L=r.lessons.filter(x=>x.subject===l.subject&&x.level===l.level&&(x.topic||'')===t).sort(byO),i=L.findIndex(x=>x.id===id);
      if(b.dataset.lup){if(i>0)moveLesson(id,t,L[i-1].id)}else if(i<L.length-1)moveLesson(id,t,L[i+2]?L[i+2].id:null)});
    A.querySelectorAll('[data-tup],[data-tdn]').forEach(b=>b.onclick=e=>{e.preventDefault();e.stopPropagation();const d=b.closest('details.gt'),g=d.dataset.g,tn=d.dataset.tn,L=topicsIn(g),i=L.indexOf(tn);
      if(b.dataset.tup){if(i>0)moveTopic(g,tn,L[i-1])}else if(i<L.length-1)moveTopic(g,tn,L[i+2]||null)});
    A.querySelectorAll('[data-mvto]').forEach(sel=>{sel.onclick=e=>e.stopPropagation();sel.onchange=()=>{const v=sel.value;if(!v)return;moveLesson(sel.dataset.mvto,v==='(no topic)'?'':v,null)}});
    A.querySelectorAll('[data-trn]').forEach(b=>b.onclick=()=>{const d=b.closest('details.gt');renameTopic(d.dataset.g,d.dataset.tn)})};
  const drawList=()=>{const f=ADM_F,q=f.q.trim().toLowerCase(),L=r.lessons;
    $('#fs').innerHTML='<b>Subject</b> '+[['','All']].concat(SUBJ.map(x=>[x.id,x.mas+' '+x.title])).map(([k,n])=>`<button class="chip ${f.sub===k?'on':''}" data-fs="${k}">${n}</button>`).join('');
    $('#fl').innerHTML='<b>Class</b> '+[['','All']].concat(LVL).map(([k,n])=>`<button class="chip ${f.lv===k?'on':''}" data-fl="${k}">${n}</button>`).join('');
    const vis=L.filter(l=>(!f.lv||l.level===f.lv)&&(!f.sub||l.subject===f.sub)&&(!q||((l.title||'')+' '+(l.topic||'')).toLowerCase().includes(q)));
    $('#fcount').textContent=vis.length+' of '+L.length+' lessons shown'+(f.sub||f.lv||q?'':'. Pick a subject and class above, or search, to jump straight to a topic.');
    const topicNames={};for(const s of SUBJ)for(const [lv] of LVL){const g=s.id+'|'+lv;topicNames[g]=topicsIn(g)}
    const BK=[],KI={learn:'📖',test:'📝',bank:'🏦',exam:'🎓'},filt=!!(f.sub||f.lv||q);let h='';
    for(const s of SUBJ){const sl=vis.filter(l=>l.subject===s.id);if(!sl.length)continue;
      h+=`<details class="gs" data-k="s|${s.id}" ${filt||f.open['s|'+s.id]?'open':''}><summary>${s.mas} <b>${s.title}</b> <span class="cnt">${sl.length} lessons</span></summary>`;
      for(const [lv,ln] of LVL){const ll=sl.filter(l=>l.level===lv);if(!ll.length)continue;const kk='l|'+s.id+'|'+lv;
        h+=`<details class="gl" data-k="${kk}" ${(f.sub&&(f.lv||q))||q||f.open[kk]?'open':''}><summary><b>${ln}</b> <span class="cnt">${ll.length} lessons</span></summary>`;
        const tops=[];ll.forEach(l=>{const t=l.topic||'(no topic)';let g=tops.find(x=>x.t===t);if(!g)tops.push(g={t,a:[],o:1e9});g.a.push(l);g.o=Math.min(g.o,+l.order||0)});
        const ts=tSort(s.id+'|'+lv);tops.sort((x,y)=>ts(x.t,y.t));
        for(const g of tops){const tk='t|'+s.id+'|'+lv+'|'+g.t,pub=g.a.filter(l=>l.status==='published').length;BK.push(g.a.map(l=>l.id));const bi=BK.length-1;
          g.a.sort((x,y)=>(+x.order||0)-(+y.order||0));
          h+=`<details class="gt" data-k="${tk}" data-g="${s.id}|${lv}" data-tn="${esc(g.t)}" ${q||(f.sub&&f.lv&&tops.length<=3)||f.open[tk]?'open':''}><summary><span class="dh tdrag" draggable="true" title="Drag to move this topic">⠿</span><b>${esc(g.t)}</b> <span class="cnt">${g.a.length} lessons · ${pub} published</span><span class="arr"><button class="btn sm" data-tup="1" title="Move topic up">▲</button><button class="btn sm" data-tdn="1" title="Move topic down">▼</button></span></summary><div class="tact"><button class="btn sm" data-bk="${bi}:published">Publish all</button><button class="btn sm" data-bk="${bi}:draft">Unpublish all</button><button class="btn sm" data-trn="1">✏️ Rename topic</button><span class="hint">Drag ⠿ to rearrange, or use ▲ ▼</span></div>`+
            g.a.map(l=>`<div class="lrow ${f.last===l.id?'last':''}" id="r-${l.id}" data-id="${l.id}" data-g="${s.id}|${lv}" draggable="true"><span class="dh" title="Drag to move">⠿</span><span class="lk" title="${l.kind}">${KI[l.kind]||'📖'}</span><div class="lt"><b class="lnk" data-rd="${l.id}">${esc(l.emoji||'')} ${esc(l.title)}</b><div class="meta">${l.kind==='test'?'topic test':l.kind==='bank'?'question bank':l.np+' card'+(l.np>1?'s':'')} · ${l.nq} question${l.nq===1?'':'s'} · #${l.order} <span class="badge ${l.status==='published'?'':'d'}">${l.status}</span></div></div><div class="ra"><select class="mvto" data-mvto="${l.id}" title="Move this lesson to another topic"><option value="">Move to…</option>${(topicNames[s.id+'|'+lv]||[]).filter(n=>n!==(l.topic||'(no topic)')).map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select><button class="btn sm" data-lup="${l.id}" title="Move up">▲</button><button class="btn sm" data-ldn="${l.id}" title="Move down">▼</button><button class="btn sm primary" data-rd="${l.id}">📖 Read</button><button class="btn sm" data-e="${l.id}">Edit</button><button class="btn sm" data-p="${l.id}" data-s="${l.status==='published'?'draft':'published'}">${l.status==='published'?'Unpublish':'Publish'}</button><button class="btn sm danger" data-d="${l.id}">Delete</button></div></div>`).join('')+'</details>'}
        h+='</details>'}
      h+='</details>'}
    $('#alist').innerHTML=h||'<div class="panel"><p class="hint">No lessons match. Clear the search or choose All.</p></div>';
    const A=$('#alist');
    A.querySelectorAll('details[data-k]').forEach(d=>d.addEventListener('toggle',()=>{ADM_F.open[d.dataset.k]=d.open}));
    dnd(A);arrows(A);
    A.querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>adminRead(b.dataset.rd));
    A.querySelectorAll('[data-e]').forEach(b=>b.onclick=async()=>{ADM_F.last=b.dataset.e;const x=await api('lessonGet',{id:b.dataset.e});if(x.ok)lessonEditor(x.lesson)});
    A.querySelectorAll('[data-p]').forEach(b=>b.onclick=async()=>{ADM_F.last=b.dataset.p;const x=await api('lessonStatus',{id:b.dataset.p,status:b.dataset.s});toast(x.ok?'Done':x.error);adminLessons(ap)});
    A.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this lesson? This cannot be undone.'))return;const x=await api('lessonDelete',{id:b.dataset.d});toast(x.ok?'Deleted':x.error);adminLessons(ap)});
    A.querySelectorAll('[data-bk]').forEach(b=>b.onclick=async()=>{const [i,st]=b.dataset.bk.split(':'),ids=BK[+i];if(!confirm((st==='published'?'Publish':'Unpublish')+' all '+ids.length+' lessons in this topic?'))return;b.disabled=true;let bad=0;for(const id of ids){const x=await api('lessonStatus',{id,status:st});if(!x.ok)bad++}toast(bad?bad+' could not be changed':'Done');adminLessons(ap)});
  };
  ap.addEventListener('click',e=>{const b=e.target.closest('[data-fs],[data-fl]');if(!b)return;if(b.dataset.fs!==undefined)ADM_F.sub=b.dataset.fs;else ADM_F.lv=b.dataset.fl;drawList()});
  $('#fq').oninput=e=>{ADM_F.q=e.target.value;drawList()};ap.querySelector('.addbox').addEventListener('toggle',e=>{ADM_F.addOpen=e.target.open});
  drawList();if(ADM_F.last){const el=document.getElementById('r-'+ADM_F.last);if(el)el.scrollIntoView({block:'center'})}
  $('#nb').onclick=()=>lessonEditor({subject:$('#us').value,level:S.level,topic:'',kind:'learn',title:'',emoji:'📘',order:r.lessons.filter(l=>l.subject===$('#us').value).length+1,status:'draft',pages:[{title:'',body:''}],questions:[]});
  $('#ub').onclick=async()=>{const fs=[...$('#uf').files],um=$('#um');if(!fs.length)return um.innerHTML='<div class="msg err">Choose at least one file.</div>';const sid=$('#us').value;let made=[],bad=[];
    for(let i=0;i<fs.length;i++){const f=fs[i];um.innerHTML=`<div class="msg okm">Reading ${esc(f.name)} (${i+1} of ${fs.length})…</div>`;
      try{const txt=/\.pdf$/i.test(f.name)?await readPdf(f):await readDocx(f);if(txt.length<40)throw new Error('almost no text found (a scanned PDF has no text)');const sp=splitLesson(txt,f.name),pq=parseQs(sp.qtext),qs=pq.qs;
        const L={subject:sid,title:sp.title,emoji:subj(sid).mas,order:r.lessons.filter(l=>l.subject===sid).length+made.length+1,status:'draft',pages:sp.pages,questions:qs,source:f.name,_warn:pq.warn,_auto:qs.filter(q=>q.auto).length};made.push(L)}
      catch(e){bad.push(f.name+': '+(e.message||'could not be read'))}}
    if(fs.length===1&&made.length===1)return lessonEditor(made[0],true);
    let ok=0;for(const L of made){const x=await api('lessonSave',L);if(x.ok)ok++;else bad.push(L.title+': '+x.error)}
    toast(ok+' draft'+(ok===1?'':'s')+' created');if(bad.length){adminLessons(ap);setTimeout(()=>{const u=$('#um');if(u)u.innerHTML=`<div class="msg err">${bad.map(esc).join('<br>')}</div>`},100)}else adminLessons(ap)};
  bookPanelWire(ap,()=>adminLessons(ap));qUploadWire(ap);
  }
/* ---------- admin: read a lesson exactly as learners see it, and edit the page in place ---------- */
async function adminRead(id,pg){
  const r=await api('lessonGet',{id});if(!r.ok){toast(r.error);return}
  const L=r.lesson,s=subj(L.subject);ADM_F.last=id;window.scrollTo(0,0);
  const sib=(S.lessons||[]).filter(x=>x.subject===L.subject&&(x.level||'b7')===(L.level||'b7')&&(x.topic||'')===(L.topic||'')).sort((a,b)=>(+a.order||0)-(+b.order||0)),at=sib.findIndex(x=>x.id===L.id),prevL=at>0?sib[at-1]:null,nextL=at>=0&&at<sib.length-1?sib[at+1]:null;
  let i=Math.min(pg||0,Math.max(0,L.pages.length-1)),editing=false;
  const qh=q=>{const t=esc(String(q.q||''));if(q.t==='mcq')return `<li><b>${t}</b><div>${q.o.map((o,k)=>`<div class="${q.c===k?'qok':''}">${'ABCDE'[k]}. ${esc(o)}${q.c===k?' ✓':''}</div>`).join('')}</div></li>`;
    if(q.t==='fib')return `<li><b>${t}</b><div class="qok">Answer: ${esc(q.a||'')}</div></li>`;
    return `<li><b>${t}</b>${(q.parts||[]).map((p,k)=>`<div>(${'abcdefgh'[k]}) ${esc(p.q)} [${p.m}] <span class="qok">${esc(p.a||(p.ideas||[]).map(x=>x.t).join('; '))}</span></div>`).join('')}</li>`};
  const paint=()=>{const p=L.pages[i]||{title:'',body:''},col=CARD[(Math.max(at,0)+i)%CARD.length],isT=!L.pages.length;
    app.innerHTML=`<header class="hero" style="--brand:${s.c1};--brand2:${s.c2}">${deco(s.id,1)}<div class="wrap"><div class="topbar"><button class="btn sm" id="bk">← Lessons list</button><span class="brandn">Teacher view · ${lvlName(L.level)} · <span class="badge ${L.status==='published'?'':'d'}">${L.status}</span></span></div><h1>${esc(L.emoji)} ${esc(L.title)}</h1>${isT?'':`<div class="lpb">${L.pages.map((_,k)=>`<i class="${k<=i?'on':''}"></i>`).join('')}</div>`}</div></header>
    <main class="wrap"><div class="panel abar"><div class="actions" style="margin:0">${isT?'':`<button class="btn sm primary" id="ed">✏️ ${editing?'Editing this page':'Edit this page'}</button>`}<button class="btn sm" id="full">Full editor (questions, all pages)</button><button class="btn sm" id="stt">${L.status==='published'?'Unpublish':'Publish'}</button><span class="hint" style="margin-left:auto">${esc(L.topic||'')} · lesson ${at+1} of ${sib.length}</span></div></div>
    ${isT?'<div class="panel"><p class="hint">This is a test with questions only (no reading pages).</p></div>':editing?`<div class="panel edbox"><label class="f">Page title<input id="et" value="${esc(p.title||'')}"></label><label class="f">Text <span class="hint">**bold** ==highlight== ## heading - bullet 1. step &gt; tip</span><textarea id="eb" style="min-height:320px">${esc(p.body)}</textarea></label><div class="actions"><button class="btn good" id="es">Save this page</button><button class="btn" id="ec">Cancel</button><button class="btn" id="ea">＋ Add a page after this</button>${L.pages.length>1?'<button class="btn danger" id="er">Remove this page</button>':''}</div><div id="em"></div><h3 style="margin-top:14px">Live preview</h3><article class="reader card" style="--cc:${col}"><h2 id="pt">${esc(p.title||'')}</h2><div class="rich" id="pb">${rich(p.body)}</div></article></div>`
    :`<article class="reader card" id="rd" style="--cc:${col}">${p.title?`<h2>${esc(p.title)}</h2>`:''}<div class="rich">${rich(p.body)}</div></article>`}
    ${isT?'':`<div class="actions" style="justify-content:space-between"><button class="btn" id="pv" ${i?'':'disabled'}>◀ Page back</button><span class="hint">Page ${i+1} of ${L.pages.length}</span><button class="btn primary" id="nx" ${i<L.pages.length-1?'':'disabled'}>Page next ▶</button></div>`}
    <div class="actions" style="justify-content:space-between"><button class="btn" id="pl" ${prevL?'':'disabled'}>⏮ Previous lesson</button><button class="btn" id="nl" ${nextL?'':'disabled'}>Next lesson ⏭</button></div>
    <details class="panel" ${isT?'open':''}><summary><b>Questions (${L.questions.length})</b> <span class="hint">read only here; use the full editor to change them</span></summary><ol class="qlist">${L.questions.map(qh).join('')||'<li class="hint">None yet.</li>'}</ol></details></main>`;
    $('#bk').onclick=()=>adminHome('lessons');$('#full').onclick=()=>lessonEditor(L);
    $('#stt').onclick=async()=>{const x=await api('lessonStatus',{id:L.id,status:L.status==='published'?'draft':'published'});toast(x.ok?'Done':x.error);if(x.ok)adminRead(L.id,i)};
    const ed=$('#ed');if(ed)ed.onclick=()=>{editing=true;paint();setTimeout(()=>{const b=$('#eb');if(b)b.focus()},50)};
    if(!isT){$('#pv').onclick=()=>{i--;editing=false;paint();window.scrollTo(0,0)};$('#nx').onclick=()=>{i++;editing=false;paint();window.scrollTo(0,0)}}
    $('#pl').onclick=()=>prevL&&adminRead(prevL.id);$('#nl').onclick=()=>nextL&&adminRead(nextL.id);
    if(editing){const et=$('#et'),eb=$('#eb');const live=()=>{$('#pt').textContent=et.value;$('#pb').innerHTML=rich(eb.value)};et.oninput=live;eb.oninput=live;
      $('#ec').onclick=()=>{editing=false;paint()};
      const save=async(after)=>{L.pages[i]={...L.pages[i],title:et.value,body:eb.value};if(after)L.pages.splice(i+1,0,{title:'',body:''});const x=await api('lessonSave',{...L});if(!x.ok){$('#em').innerHTML=`<div class="msg err">${esc(x.error)}</div>`;return false}toast('Saved');return true};
      $('#es').onclick=async()=>{if(await save(false)){editing=false;paint()}};
      $('#ea').onclick=async()=>{if(await save(true)){i++;editing=true;paint();window.scrollTo(0,0)}};
      const er=$('#er');if(er)er.onclick=async()=>{if(!confirm('Remove this page?'))return;L.pages.splice(i,1);const x=await api('lessonSave',{...L});if(!x.ok){toast(x.error);return}i=Math.max(0,i-1);editing=false;paint()}}}
  paint()}
/* ---------- lesson editor ---------- */
function lessonEditor(L0,fresh){
  const ED=JSON.parse(JSON.stringify(L0));window.scrollTo(0,0);let showPrev=false;
  const draw=()=>{
    const qh=(q,i)=>{const head=`${q.t==='mcq'?'Multiple choice':q.t==='fib'?'Fill-in':'Structured'}${q.auto?' (auto-made, please check)':''}: ${String(q.q||'').slice(0,60)}`;
      let body='';
      if(q.t==='mcq')body=`<label class="f">Question<textarea data-q="${i}" data-f="q">${esc(q.q)}</textarea></label>${q.o.map((o,k)=>`<div class="row"><input type="radio" name="c${i}" ${q.c===k?'checked':''} data-c="${i}:${k}" aria-label="Correct answer"><span class="l">${'ABCDE'[k]}</span><input data-o="${i}:${k}" value="${esc(o)}">${q.o.length>2?`<button class="btn sm danger" data-ro="${i}:${k}">✕</button>`:''}</div>`).join('')}${q.o.length<5?`<button class="btn sm" data-ao="${i}" style="margin-top:6px">＋ option</button>`:''}<label class="f">Explanation (optional)<input data-q="${i}" data-f="e" value="${esc(q.e||'')}"></label>`;
      else if(q.t==='fib')body=`<label class="f">Sentence with one blank written as ___<textarea data-q="${i}" data-f="q">${esc(q.q)}</textarea></label><label class="f">Correct answer (separate accepted alternatives with |)<input data-q="${i}" data-f="a" value="${esc(q.a||'')}"></label><label class="f">Explanation (optional)<input data-q="${i}" data-f="e" value="${esc(q.e||'')}"></label>`;
      else body=`<label class="f">Question<textarea data-q="${i}" data-f="q">${esc(q.q)}</textarea></label>${q.parts.map((p,k)=>`<div class="qed" style="background:var(--card)"><b>Part ${'abcdefgh'[k]}</b> <button class="btn sm danger" data-rp="${i}:${k}" style="float:right">remove</button><label class="f">Part question<textarea data-pp="${i}:${k}:q">${esc(p.q)}</textarea></label><div class="two"><label class="f">Marks<input type="number" min="1" max="20" data-pp="${i}:${k}:m" value="${p.m}"></label><div></div></div><div class="f"><b>Key ideas</b> <span class="hint">A learner earns a mark for each idea found in their answer. An idea is found when the answer contains any one of its key words, so add different ways of saying it.</span>${(p.ideas||[]).map((x,j)=>`<div class="row"><input data-id="${i}:${k}:${j}:t" value="${esc(x.t)}" placeholder="The idea"><input data-id="${i}:${k}:${j}:k" value="${esc((x.k||[]).join(', '))}" placeholder="key words, separated by commas"><button class="btn sm danger" data-ri="${i}:${k}:${j}">✕</button></div>`).join('')}<button class="btn sm" data-ai="${i}:${k}" style="margin-top:6px">＋ key idea</button></div><label class="f">Model answer (shown after the learner checks)<textarea data-pp="${i}:${k}:a">${esc(p.a||'')}</textarea></label></div>`).join('')}<button class="btn sm" data-ap="${i}">＋ part</button>`;
      return `<details class="qed" ${fresh||q.auto?'':''}><summary><b>${i+1}.</b> ${esc(head)}</summary>${body}<div class="actions"><button class="btn sm danger" data-rq="${i}">Delete question</button><button class="btn sm" data-mv="${i}:-1">↑</button><button class="btn sm" data-mv="${i}:1">↓</button></div></details>`};
    app.innerHTML=`<header class="hero"><div class="wrap"><div class="topbar"><button class="btn sm" id="bk">← Lessons</button><span class="brandn">${ED.id?'Edit lesson':'New lesson'}</span></div></div></header><main class="wrap" style="padding-bottom:60px">
    ${L0._warn&&L0._warn.length?`<div class="msg err"><b>These questions in your file could not be read:</b><br>${L0._warn.map(esc).join('<br>')}</div>`:''}
    <div class="panel"><div class="two"><label class="f">Title<input id="lt" value="${esc(ED.title)}"></label><label class="f">Subject<select id="ls">${SUBJ.map(s=>`<option value="${s.id}" ${ED.subject===s.id?'selected':''}>${s.title}</option>`).join('')}</select></label></div><div class="two"><label class="f">Class<select id="lv">${LVL.map(l=>`<option value="${l[0]}" ${(ED.level||'b7')===l[0]?'selected':''}>${l[1]}</option>`).join('')}</select></label><label class="f">Topic (lessons with the same topic are grouped)<input id="ltp" value="${esc(ED.topic||'')}" placeholder="e.g. 1.1 Materials"></label></div><div class="two"><label class="f">Type<select id="lk"><option value="learn" ${ED.kind!=='test'&&ED.kind!=='bank'?'selected':''}>Mini-lesson (reading)</option><option value="test" ${ED.kind==='test'?'selected':''}>Topic test (questions only)</option><option value="bank" ${ED.kind==='bank'?'selected':''}>Question bank (hidden from the path, used for random practice)</option></select></label><label class="f">Emoji<input id="le" maxlength="4" value="${esc(ED.emoji)}"></label></div><div class="two"><label class="f">Order in the topic<input id="lo" type="number" min="0" max="9999" value="${ED.order}"></label></div><p class="hint">Source: ${esc(ED.source||'typed by hand')}</p></div>
    <div class="panel"><h3>Reading pages (${ED.pages.length})</h3><p class="hint">Aim for 2 to 3 short, lively pages. Formatting: <code>**bold**</code> <code>==highlight==</code> <code>## heading</code> <code>- bullet</code> <code>1. step</code> <code>&gt; tip</code> <code>^{2}</code> <code>_{2}</code> <code>[[1/2]]</code></p>
    ${ED.pages.map((p,i)=>`<div class="qed"><b>Page ${i+1}</b> ${ED.pages.length>1?`<button class="btn sm danger" data-rg="${i}" style="float:right">remove page</button>`:''}<label class="f">Page title<input data-pg="${i}:title" value="${esc(p.title)}"></label><label class="f">Text<textarea data-pg="${i}:body" style="min-height:200px">${esc(p.body)}</textarea></label>${(p.body.match(/\[\[pic:[^\]]*\]\]/g)||[]).map((m,j)=>`<div class="picslot">🖼 ${esc(m.slice(6,-2).trim())} <label class="btn sm" style="cursor:pointer">Upload for this slot<input type="file" accept="image/*" hidden data-slot="${i}:${j}"></label></div>`).join('')}<div class="actions"><label class="btn sm" style="cursor:pointer">🖼 Add a picture<input type="file" accept="image/*" hidden data-pic="${i}"></label></div></div>`).join('')}
    <div class="actions"><button class="btn sm" id="ag">＋ Add a page</button><button class="btn sm" id="pv">${showPrev?'Hide':'Show'} preview</button></div>${showPrev?ED.pages.map((p,i)=>`<div class="prev"><div class="qn">PAGE ${i+1}</div>${p.title?`<h3 style="color:var(--brand)">${esc(p.title)}</h3>`:''}<div class="rich">${rich(p.body)}</div></div>`).join(''):''}</div>
    <div class="panel"><h3>Test questions (${ED.questions.length})</h3><p class="hint">Learners take multiple choice first, then fill-in, then structured questions.</p>${ED.questions.map(qh).join('')||'<p class="hint">None yet.</p>'}
    <div class="actions"><button class="btn sm" data-nq="mcq">＋ Multiple choice</button><button class="btn sm" data-nq="st">＋ Structured</button></div>
    <details><summary><b>Paste or upload questions as text</b></summary><p class="hint">Format:<br><code>1. Question text</code> · <code>A. option</code> … · <code>Answer: B</code> · <code>Explain: why</code><br><code>Fill: Plants make food by ___. Answer: photosynthesis|photo synthesis</code><br><code>Structured: Question</code> then <code>(a) Part text [2] Answer: point one; point two</code></p><textarea id="pq" style="min-height:160px" placeholder="Paste questions here"></textarea><div class="actions"><label class="btn sm" style="cursor:pointer">Upload Word/PDF of questions<input type="file" id="pqf" accept=".docx,.pdf" hidden></label><button class="btn sm primary" id="pqb">Add these questions</button></div><div id="pqm"></div></details></div>
    <div id="em"></div><div class="actions" style="position:sticky;bottom:8px"><button class="btn primary big" id="sv">Save draft</button><button class="btn good big" id="pb">Save &amp; publish</button></div></main>`;
    wire()};
  const wire=()=>{
    $('#bk').onclick=()=>{if(confirm('Leave without saving?'))adminHome('lessons')};
    $('#lt').oninput=e=>ED.title=e.target.value;$('#ls').onchange=e=>ED.subject=e.target.value;$('#le').oninput=e=>ED.emoji=e.target.value;$('#lv').onchange=e=>ED.level=e.target.value;$('#ltp').oninput=e=>ED.topic=e.target.value;$('#lk').onchange=e=>{ED.kind=e.target.value};$('#lo').oninput=e=>ED.order=e.target.value;
    app.querySelectorAll('[data-pg]').forEach(el=>el.oninput=()=>{const [i,f]=el.dataset.pg.split(':');ED.pages[+i][f]=el.value});
    app.querySelectorAll('[data-rg]').forEach(b=>b.onclick=()=>{ED.pages.splice(+b.dataset.rg,1);draw()});const upPic=async f=>{const x=await api('imgSave',{d:await compressForUpload(await drawableOf(f))});if(!x.ok)throw new Error(x.error);return x.id};
    app.querySelectorAll('input[data-pic]').forEach(el=>el.onchange=async()=>{try{const id=await upPic(el.files[0]);const p=ED.pages[+el.dataset.pic];p.body=(p.body?p.body.replace(/\s+$/,'')+'\n\n':'')+'[[img:'+id+']]';toast('Picture added');draw()}catch(e){toast(e.message||'Could not add that picture')}});
    app.querySelectorAll('input[data-slot]').forEach(el=>el.onchange=async()=>{try{const [i,j]=el.dataset.slot.split(':').map(Number),id=await upPic(el.files[0]),p=ED.pages[i];let n=-1;p.body=p.body.replace(/\[\[pic:([^\]]*)\]\]/g,(m,d)=>++n===j?'[[img:'+id+'|'+d.trim().slice(0,80).replace(/[\]|]/g,'')+']]':m);toast('Picture added');draw()}catch(e){toast(e.message||'Could not add that picture')}});
    $('#ag').onclick=()=>{ED.pages.push({title:'',body:''});draw()};$('#pv').onclick=()=>{showPrev=!showPrev;draw()};
    app.querySelectorAll('[data-q]').forEach(el=>el.oninput=()=>{ED.questions[+el.dataset.q][el.dataset.f]=el.value});
    app.querySelectorAll('[data-o]').forEach(el=>el.oninput=()=>{const [i,k]=el.dataset.o.split(':');ED.questions[+i].o[+k]=el.value});
    app.querySelectorAll('[data-c]').forEach(el=>el.onchange=()=>{const [i,k]=el.dataset.c.split(':');ED.questions[+i].c=+k});
    app.querySelectorAll('[data-ao]').forEach(b=>b.onclick=()=>{ED.questions[+b.dataset.ao].o.push('');draw()});
    app.querySelectorAll('[data-ro]').forEach(b=>b.onclick=()=>{const [i,k]=b.dataset.ro.split(':').map(Number),q=ED.questions[i];q.o.splice(k,1);if(q.c>=q.o.length)q.c=0;draw()});
    app.querySelectorAll('[data-pp]').forEach(el=>el.oninput=()=>{const [i,k,f]=el.dataset.pp.split(':'),p=ED.questions[+i].parts[+k];if(f==='m')p.m=+el.value;else p[f]=el.value});
    app.querySelectorAll('[data-id]').forEach(el=>el.oninput=()=>{const [i,k,j,f]=el.dataset.id.split(':'),x=ED.questions[+i].parts[+k].ideas[+j];if(f==='t')x.t=el.value;else x.k=el.value.split(',').map(z=>z.trim()).filter(Boolean)});
    app.querySelectorAll('[data-ai]').forEach(b=>b.onclick=()=>{const [i,k]=b.dataset.ai.split(':').map(Number),p=ED.questions[i].parts[k];(p.ideas=p.ideas||[]).push({t:'',k:[]});draw()});
    app.querySelectorAll('[data-ri]').forEach(b=>b.onclick=()=>{const [i,k,j]=b.dataset.ri.split(':').map(Number);ED.questions[i].parts[k].ideas.splice(j,1);draw()});
    app.querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>{ED.questions[+b.dataset.ap].parts.push({q:'',m:1,a:'',ideas:[]});draw()});
    app.querySelectorAll('[data-rp]').forEach(b=>b.onclick=()=>{const [i,k]=b.dataset.rp.split(':').map(Number);ED.questions[i].parts.splice(k,1);draw()});
    app.querySelectorAll('[data-rq]').forEach(b=>b.onclick=()=>{ED.questions.splice(+b.dataset.rq,1);draw()});
    app.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{const [i,d]=b.dataset.mv.split(':').map(Number),j=i+d;if(j<0||j>=ED.questions.length)return;[ED.questions[i],ED.questions[j]]=[ED.questions[j],ED.questions[i]];draw()});
    app.querySelectorAll('[data-nq]').forEach(b=>b.onclick=()=>{const t=b.dataset.nq;ED.questions.push(t==='mcq'?{t,q:'',o:['',''],c:0,e:''}:t==='fib'?{t,q:'',a:'',e:''}:{t,q:'',parts:[{q:'',m:1,a:'',ideas:[]}]});draw();const ds=app.querySelectorAll('details.qed');if(ds.length){const d=ds[ds.length-1];d.open=true;d.scrollIntoView({block:'center'})}});
    const addText=txt=>{const r=parseQs(txt),pm=$('#pqm');ED.questions.push(...r.qs);pm.innerHTML=`<div class="msg ${r.qs.length?'okm':'err'}">${r.qs.length} question${r.qs.length===1?'':'s'} added.${r.warn.length?'<br>Could not read: '+r.warn.map(esc).join('<br>'):''}</div>`;if(r.qs.length)setTimeout(draw,r.warn.length?2500:600)};
    $('#pqb').onclick=()=>addText($('#pq').value);
    $('#pqf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const t=/\.pdf$/i.test(f.name)?await readPdf(f):await readDocx(f);$('#pq').value=t.replace(/^##\s+/gm,'').replace(/\*\*/g,'');toast('Loaded. Check the text, then press Add.')}catch(x){$('#pqm').innerHTML=`<div class="msg err">${esc(x.message)}</div>`}};
    const save=async st=>{const em=$('#em');ED.status=st;const x=await api('lessonSave',{...ED,order:ED.order});if(!x.ok){em.innerHTML=`<div class="msg err">${esc(x.error)}</div>`;em.scrollIntoView({block:'center'});return}toast(st==='published'?'Published! Learners can see it.':'Draft saved');adminHome('lessons')};
    $('#sv').onclick=()=>save('draft');$('#pb').onclick=()=>save('published')};
  draw()}
/* ---------- homework (administrator) ---------- */
async function adminAssign(ap,view){
  if(view&&view.subs)return adminAsgSubs(ap,view.subs);
  const r=await api('asgAdminList');if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const edit=view&&view.edit?r.assignments.find(a=>a.id===view.edit):null;
  ap.innerHTML=`<div class="panel"><h3>${edit?'Edit homework':'New homework'}</h3><p class="hint">Learners see this under Homework. They photograph their work and upload it, and you mark it here.</p>
  <div class="two"><label class="f">Title<input id="at" value="${esc(edit?edit.title:'')}"></label><label class="f">Subject<select id="as">${SUBJ.map(m=>`<option value="${m.id}" ${edit&&edit.subject===m.id?'selected':''}>${m.title}</option>`).join('')}</select></label></div>
  <div class="two"><label class="f">Marked out of<input id="am" type="number" min="1" max="1000" value="${edit?edit.max:20}"></label><label class="f">Due date (optional)<input id="ad" type="date" value="${esc(edit?edit.due:'')}"></label></div>
  <label class="f">Instructions<textarea id="ai" style="min-height:120px" placeholder="What should they do? You can use **bold**, - bullets and 1. steps.">${esc(edit?edit.instructions:'')}</textarea></label>
  ${edit?`<label style="display:flex;gap:8px;margin:10px 0"><input type="checkbox" id="ac" style="width:auto" ${edit.closed?'checked':''}> Closed (learners can no longer hand in)</label>`:''}
  <div class="actions"><button class="btn primary" id="asv">${edit?'Save changes':'Publish homework'}</button>${edit?'<button class="btn" id="acn">Cancel</button>':''}</div><div id="amg"></div></div>
  <div class="panel"><h3>Homework (${r.assignments.length})</h3>${r.assignments.map(a=>`<div class="ucard"><div><b>${esc(a.title)}</b>${a.closed?'<span class="badge d">closed</span>':''}<div class="meta">${esc(subj(a.subject).title)} · out of ${a.max}${a.due?' · due '+dueTxt(a.due):''}</div><div class="meta">📥 ${a.submitted} to mark · ✅ ${a.marked} marked${a.returned?` · ↩ ${a.returned} returned`:''}</div></div><div class="actions" style="margin:0"><button class="btn sm primary" data-o="${a.id}">Open &amp; mark</button><button class="btn sm" data-e="${a.id}">Edit</button><button class="btn sm danger" data-d="${a.id}">Delete</button></div></div>`).join('')||'<p>None yet.</p>'}</div>`;
  $('#asv').onclick=async()=>{const v=id=>($('#'+id)||{}).value||'';const x=await api('asgSave',{id:edit?edit.id:'',title:v('at'),subject:v('as'),max:v('am'),due:v('ad'),instructions:v('ai'),closed:!!($('#ac')||{}).checked});if(!x.ok){$('#amg').innerHTML=`<div class="msg err">${esc(x.error)}</div>`;return}toast(edit?'Saved':'Homework published');adminAssign(ap)};
  const cn=$('#acn');if(cn)cn.onclick=()=>adminAssign(ap);
  ap.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>adminAsgSubs(ap,b.dataset.o));ap.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{adminAssign(ap,{edit:b.dataset.e});window.scrollTo(0,0)});
  ap.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this homework and every submission for it? This cannot be undone.'))return;const x=await api('asgDelete',{aid:b.dataset.d});toast(x.ok?'Deleted':x.error);adminAssign(ap)})}
async function adminAsgSubs(ap,aid){
  const r=await api('asgSubs',{aid});if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const a=r.assignment,SN={submitted:'Waiting to be marked',marked:'Marked',returned:'Returned'};
  ap.innerHTML=`<div class="panel"><button class="btn sm" id="bk">← All homework</button><h3 style="margin-top:10px">${esc(a.title)} <span class="meta">${esc(subj(a.subject).title)} · out of ${a.max}</span></h3>
  ${r.subs.map(s=>`<div class="ucard"><div><b>${nm_(s)}</b> <span class="badge ${s.status==='submitted'?'d':''}">${SN[s.status]}${s.status==='marked'?' '+s.score+'/'+a.max:''}</span>${s.late?' <span class="badge d">late</span>':''}<div class="meta">${s.pages} page${s.pages>1?'s':''} · handed in ${fmtD(s.at)}</div></div><button class="btn sm ${s.status==='submitted'?'primary':''}" data-m="${esc(s.username)}">${s.status==='submitted'?'Mark':'View / change'}</button></div>`).join('')||'<p>Nothing handed in yet.</p>'}
  ${r.missing.length?`<details style="margin-top:12px"><summary><b>Not handed in yet (${r.missing.length})</b></summary><p class="meta">${r.missing.map(m=>esc(m.fullName||m.username)).join(', ')}</p></details>`:''}</div>`;
  $('#bk').onclick=()=>adminAssign(ap);ap.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>adminMark(ap,aid,b.dataset.m))}
async function adminMark(ap,aid,u){
  const r=await api('asgSubGet',{aid,username:u});if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const a=r.assignment,s=r.sub,QUICK=['Well done!','Good effort. Check your working.','Show all your steps.','Check your spelling.','Please redo this question.','Neat work!'];
  ap.innerHTML=`<div class="panel"><button class="btn sm" id="bk">← Back to the list</button><h3 style="margin-top:10px">${nm_({fullName:s.fullName,username:s.username})} · ${esc(a.title)}</h3><p class="hint">Click a page to enlarge it.</p><div class="pgs">${r.pages.map((d,i)=>`<img src="${d}" alt="Page ${i+1} of ${r.pages.length}" class="pg" tabindex="0">`).join('')||'<p>No pages.</p>'}</div>
  <div class="two" style="margin-top:14px"><label class="f">Score (out of ${a.max}, halves allowed)<input id="sc" type="number" min="0" max="${a.max}" step="0.5" value="${s.status==='marked'?s.score:''}"></label><div class="f">Quick comments<div class="chips" style="margin-top:6px">${QUICK.map(q=>`<button type="button" class="cchip pick" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div></div>
  <label class="f">Feedback for the learner<textarea id="fb" style="min-height:120px">${esc(s.feedback||'')}</textarea></label>
  <div class="actions"><button class="btn primary" id="sv">Save mark</button><button class="btn good" id="svn">Save &amp; mark next</button><button class="btn" id="rt">↩ Return for resubmission</button><button class="btn danger" id="dl">Delete submission</button></div><div id="mm"></div></div>
  <div class="modal hide" id="zm" role="dialog" aria-label="Enlarged page" style="overflow:auto;place-items:start center"><img id="zi" alt="" style="max-width:none;width:min(1500px,200%);background:#fff"></div>`;
  const ctx=()=>({aid,username:u,score:$('#sc').value,feedback:$('#fb').value}),say=(m,ok)=>{$('#mm').innerHTML=`<div class="msg ${ok?'okm':'err'}">${esc(m)}</div>`};
  $('#bk').onclick=()=>adminAsgSubs(ap,aid);
  ap.querySelectorAll('.pg').forEach(i=>{const z=()=>{$('#zi').src=i.src;$('#zm').classList.remove('hide')};i.onclick=z;i.onkeydown=e=>{if(e.key==='Enter')z()}});$('#zm').onclick=()=>$('#zm').classList.add('hide');
  ap.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const t=$('#fb');t.value=(t.value?t.value.replace(/\s+$/,'')+'\n':'')+b.dataset.q});
  const save=async next=>{if($('#sc').value==='')return say('Enter a score first.');const x=await api('asgMark',ctx());if(!x.ok)return say(x.error);toast('Mark saved');if(next){const l=await api('asgSubs',{aid}),n=l.ok&&l.subs.find(z=>z.status==='submitted');if(n)return adminMark(ap,aid,n.username);toast('That was the last one waiting.')}adminAsgSubs(ap,aid)};
  $('#sv').onclick=()=>save(false);$('#svn').onclick=()=>save(true);
  $('#rt').onclick=async()=>{if(!confirm('Send this back so the learner can hand it in again?'))return;const x=await api('asgReturn',ctx());if(!x.ok)return say(x.error);toast('Returned');adminAsgSubs(ap,aid)};
  $('#dl').onclick=async()=>{if(!confirm("Delete this learner's submission and mark?"))return;const x=await api('asgSubDelete',{aid,username:u});if(!x.ok)return say(x.error);toast('Deleted');adminAsgSubs(ap,aid)}}
/* ---------- settings & backup ---------- */
async function adminSettings(ap){
  const r=await api('me');S.twoStep=r.twoStep;S.vaultSet=r.vaultSet;S.settings=r.settings;
  ap.innerHTML=`<div class="panel"><h3>Subject challenge</h3><div class="two"><label class="f">Questions in a challenge<input id="mq" type="number" min="5" max="100" value="${S.settings.mockq}"></label><label class="f">Minutes allowed<input id="mt" type="number" min="5" max="180" value="${S.settings.mockt}"></label></div><div class="actions"><button class="btn primary" id="ss">Save</button></div></div>
  <div class="panel"><h3>Backup</h3><p class="hint">Download a copy of all lessons, learners' progress and homework. Do this before every update.</p><div class="actions"><button class="btn primary" id="bk">⬇ Download backup</button><label class="btn" style="cursor:pointer">⬆ Restore lessons from a backup<input type="file" id="rf" accept=".json" hidden></label></div><div id="bm"></div></div>
  <div class="panel"><h3>Built-in lessons</h3><p class="hint">Ready-made Basic 7 Integrated Science mini-lessons, with their questions, come with this app. Tap the button to add the ones you do not have yet. Lessons you already have are never changed, so your own edits are safe.</p><div class="actions"><button class="btn primary" id="sd">➕ Add the built-in lessons</button><button class="btn" id="su">🔄 Update the built-in lessons</button></div><p class="hint">“Update” replaces the built-in lessons you already have with the newest version. Use it only if you have not edited them, because your edits to those lessons would be lost. Lessons you wrote yourself are never touched.</p><div id="sm"></div></div>
  <div class="panel"><h3>Two-step sign-in (you)</h3>${S.twoStep?'<p>✅ On. You need a 6-digit code from your authenticator app to sign in.</p><div class="actions"><label class="f" style="margin:0">Code to turn off<input id="tc" inputmode="numeric" style="max-width:160px"></label><button class="btn danger" id="toff">Turn off</button></div>':'<p class="hint">Adds a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator…).</p><div class="actions"><button class="btn" id="ton">Set up</button></div><div id="tsetup"></div>'}</div>
  <div class="panel"><h3>Learners' passwords</h3><p>${S.vaultSet?'✅ You can see learners\' passwords in the Learners tab.':'⚠️ PASSWORD_VAULT_KEY is not set, so passwords are not stored readably. Add it in Cloudflare (Settings → Variables and Secrets) to see them.'}</p></div>
  <div class="panel"><h3>Danger zone</h3><div class="actions"><button class="btn danger" id="rall">Reset everyone's progress</button></div></div><p class="hint">${APP_NAME} ${APP_VERSION}</p>`;
  $('#ss').onclick=async()=>{const x=await api('setSettings',{mockq:$('#mq').value,mockt:$('#mt').value});toast(x.ok?'Saved':x.error);if(x.ok)S.settings=x.settings};
  $('#bk').onclick=async()=>{const x=await api('exportAll');if(!x.ok)return $('#bm').innerHTML=`<div class="msg err">${esc(x.error)}</div>`;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(x)],{type:'application/json'}));a.download='bece-prep-zone-backup-'+dayKey()+'.json';a.click();$('#bm').innerHTML='<div class="msg okm">Backup downloaded.</div>'};
  $('#rf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text());if(!Array.isArray(j.lessons))throw new Error('This file has no lessons.');if(!confirm('Restore '+j.lessons.length+' lessons? Lessons with the same id are replaced.'))return;const x=await api('importLessons',{lessons:j.lessons,images:j.images||[]});$('#bm').innerHTML=`<div class="msg ${x.ok?'okm':'err'}">${x.ok?x.imported+' lessons restored.':esc(x.error)}</div>`}catch(x){$('#bm').innerHTML=`<div class="msg err">${esc(x.message)}</div>`}};
  const seedRun=async(replace)=>{const b=$('#sd'),m=$('#sm');b.disabled=true;$('#su').disabled=true;let added=0,already=0,deleted=0,updated=0;
    try{const ls=await api('seedList');if(!ls.ok)throw new Error(ls.error||'Something went wrong.');if(!ls.parts.length)throw new Error('This copy of the app has no built-in lessons.');
      for(const pt of ls.parts){m.innerHTML=`<div class="msg okm">${replace?'Updating':'Adding'}… ${pt.n+1} of ${ls.parts.length}: ${esc(pt.title)}</div>`;
        let from=0;while(from!==null){const x=await api('seedAdd',{n:pt.n,from,replace});if(!x.ok)throw new Error(x.error||'Something went wrong.');added+=x.added;updated+=x.updated||0;already+=x.already;deleted+=x.deleted;from=x.next}}
      m.innerHTML=`<div class="msg okm">Done. ${added} new lesson${added===1?'':'s'} added${updated?`, ${updated} updated`:''}${already?`, ${already} already there`:''}${deleted?`, ${deleted} skipped because you deleted them earlier`:''}.</div>${deleted?'<div class="actions"><button class="btn" id="sd2">Bring back the ones I deleted</button></div>':''}`;
      const s2=$('#sd2');if(s2)s2.onclick=async()=>{if(!confirm('Bring back the built-in lessons you deleted earlier?'))return;let a2=0;try{for(const pt of ls.parts){let from=0;while(from!==null){const x=await api('seedAdd',{n:pt.n,from,includeDeleted:true});if(!x.ok)throw new Error(x.error);a2+=x.added;from=x.next}}m.innerHTML=`<div class="msg okm">${a2} lesson${a2===1?'':'s'} brought back.</div>`}catch(e){m.innerHTML=`<div class="msg err">${esc(e.message)}</div>`}}
    }catch(e){m.innerHTML=`<div class="msg err">${esc(e.message||'Could not add the lessons.')}</div>`}
    b.disabled=false;$('#su').disabled=false};
  $('#sd').onclick=()=>seedRun(false);
  $('#su').onclick=()=>{if(confirm('Replace the built-in lessons with the newest version? Any edits you made to built-in lessons will be lost. Your own lessons are not touched.'))seedRun(true)};
  const ton=$('#ton');if(ton)ton.onclick=async()=>{const x=await api('totpSetup');if(!x.ok)return toast(x.error);$('#tsetup').innerHTML=`<div class="msg okm">In your authenticator app choose "enter a setup key" and type:<br><b style="font-size:20px;letter-spacing:2px">${esc(x.secret)}</b><br>Then enter the 6-digit code it shows:</div><div class="actions"><input id="tc2" inputmode="numeric" style="max-width:160px"><button class="btn primary" id="ten">Turn on</button></div>`;$('#ten').onclick=async()=>{const y=await api('totpEnable',{code:$('#tc2').value});toast(y.ok?'Two-step sign-in is on':y.error);if(y.ok)adminSettings(ap)}};
  const toff=$('#toff');if(toff)toff.onclick=async()=>{const y=await api('totpDisable',{code:$('#tc').value});toast(y.ok?'Turned off':y.error);if(y.ok)adminSettings(ap)};
  $('#rall').onclick=async()=>{if(!confirm("Reset EVERY learner's stars, lessons and streak? This cannot be undone."))return;const x=await api('adminResetAllProgress');toast(x.ok?x.reset+' learners reset':x.error)}}
