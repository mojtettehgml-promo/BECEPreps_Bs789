/* =============== v1.12: exam papers (Paper 1 + Paper 2), any-format homework, notices =============== */
/* ---- notices ---- */
async function loadNotice(){const r=await api('notice');S.nt=r&&r.ok?r:{hw:[],p1:[],p2:[],marks:{hw:0,p:0},homework:0,exams:0};S.asgUnseen=S.nt.homework||0;return S.nt}
function noticeBanner(){const n=S.nt;if(!n)return'';const bits=[];
  if(n.hw.length)bits.push(`<button class="nb" data-go="asg">📬 <b>${n.hw.length} new homework</b>${n.hw.slice(0,2).map(h=>`<small>${esc(h.title)}</small>`).join('')}</button>`);
  const ne=n.p1.length+n.p2.length;if(ne)bits.push(`<button class="nb" data-go="exam">📝 <b>${ne} new exam paper${ne>1?'s':''}</b>${[...n.p2,...n.p1].slice(0,2).map(h=>`<small>${esc(h.title)}</small>`).join('')}</button>`);
  const mk=(n.marks.hw||0)+(n.marks.p||0);if(mk)bits.push(`<button class="nb" data-go="${n.marks.hw?'asg':'exam'}">✅ <b>${mk} new mark${mk>1?'s':''}</b><small>Your teacher has marked your work</small></button>`);
  return bits.length?`<section class="notice" role="status"><div class="nt-h">📣 New from your teacher</div><div class="nt-r">${bits.join('')}</div></section>`:''}
function noticePopup(){const n=S.nt;if(!n||lsGet('bpz_ntp')===S.token)return;const tot=n.hw.length+n.p1.length+n.p2.length+(n.marks.hw||0)+(n.marks.p||0);if(!tot)return;
  lsSet('bpz_ntp',S.token);
  const m=document.createElement('div');m.className='modal';m.setAttribute('role','dialog');m.setAttribute('aria-label','New from your teacher');
  m.innerHTML=`<div class="ntpop"><div style="font-size:44px">📣</div><h2>New from your teacher!</h2>${noticeBanner().replace(/<section[^>]*>|<\/section>|<div class="nt-h">.*?<\/div>/g,'')}<div class="actions" style="justify-content:center"><button class="btn primary" id="ntx">Okay, got it</button></div></div>`;
  document.body.appendChild(m);m.querySelector('#ntx').onclick=()=>m.remove();m.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{m.remove();const g=b.dataset.go;g==='asg'?assignments():examHub()})}
/* ---- reading Word / PDF papers ---- */
function paperMarkup(doc){
  const out=[],clean=s=>s.replace(/[ \t\u00a0]+/g,' ').replace(/ ([,.;:!?])/g,'$1').trim();
  const inl=n=>{let s='';n.childNodes.forEach(c=>{if(c.nodeType===3)s+=c.nodeValue;else if(c.nodeType===1){const t=c.tagName.toLowerCase();if(t==='img')return;const i=inl(c);if(t==='strong'||t==='b')s+=i.trim()?'**'+i.trim()+'** ':'';else if(t==='sup')s+='^{'+i+'}';else if(t==='sub')s+='_{'+i+'}';else if(t==='br')s+='\n';else s+=i}});return s};
  const imgs=n=>[...n.querySelectorAll('img')].map(i=>'[[img:'+(i.getAttribute('src')||'').slice(4)+']]');
  doc.body.childNodes.forEach(n=>{if(n.nodeType!==1)return;const t=n.tagName.toLowerCase(),im=imgs(n);
    if(t==='ul'||t==='ol'){let k=(parseInt(n.getAttribute('start'))||1)-1;n.querySelectorAll(':scope>li').forEach(li=>{const x=clean(inl(li));if(x)out.push(t==='ul'?'- '+x:(++k)+'. '+x);imgs(li).forEach(z=>out.push(z))});out.push('');return}
    if(t==='table'){const rows=[...n.querySelectorAll('tr')].map(tr=>[...tr.children].map(c=>clean(inl(c).replace(/\n/g,' ')).replace(/\|/g,'/')));if(im.length)out.push(...im);
      if(rows.length&&rows.every(r=>r.length===rows[0].length)&&rows[0].length>1&&rows.length>1){out.push('');rows.forEach((r,i)=>{out.push('| '+r.join(' | ')+' |');if(i===0)out.push('|'+r.map(()=>'---').join('|')+'|')});out.push('')}else rows.forEach(r=>{const x=r.filter(Boolean).join(' ');if(x)out.push(x)});return}
    if(im.length)out.push(...im);const x=clean(inl(n).replace(/\n/g,' '));if(x)out.push(x)});
  return out.join('\n')}
async function readAnyDoc(file){/* -> {text, images:[{id,d}]} */
  if(/\.pdf$/i.test(file.name)||file.type==='application/pdf'){const t=await readPdf(file);return{text:t.replace(/^## /gm,''),images:[]}}
  if(/\.docx$/i.test(file.name)){const{doc,images}=await readBookDoc(file);return{text:paperMarkup(doc),images}}
  if(/\.doc$/i.test(file.name))throw new Error('Old .doc files cannot be read. Open it in Word and use Save As .docx, or save it as a PDF.');
  return{text:await file.text(),images:[]}}
/* ---- parsing a written paper (Paper 2) or homework into sections and questions ---- */
const ROM=/^(i{1,3}|iv|v|vi{1,3}|ix|x)$/i;
function parsePaper(text){
  const lines=String(text||'').replace(/\r/g,'').split('\n').map(s=>s.replace(/^@@.*$/,'').trim()).filter(s=>s!==''),B=[];
  let cur=null,sec=null,top=null,part=null,nq=0,state='pre';
  const takeMarks=s=>{let m=s.match(/\s*[\[(]\s*(\d{1,2}(?:\.5)?)\s*(?:marks?|mks?|pts?|points?)\s*[\])]\s*[.:]?\s*$/i)||s.match(/\s*[\[(]\s*(\d{1,2})\s*[\])]\s*[.:]?\s*$/);if(m)return[s.slice(0,m.index).trim(),+m[1]];return[s,0]};
  const add=(o)=>{B.push(o);cur=o;return o};
  const mkq=(label,text)=>{const[t,mk]=takeMarks(text);nq++;return add({k:'q',id:'q'+nq,label,text:t,marks:mk,lines:mk?Math.min(14,Math.max(3,mk*2)):4})};
  const more=(l)=>{if(!cur)return;if(cur.k==='sec'&&state==='intro'){cur.intro=((cur.intro||'')+(cur.intro?'\n':'')+l).slice(0,1500);return}
    const[t,mk]=takeMarks(l);const nl=(cur.k==='t'&&!B.some(b=>b.k==='q'))?2:/^([-|]|\[\[img:)/.test(l)||/^[-|]/.test(cur.text.split('\n').pop()||'')||/^\[\[img:/.test(cur.text.split('\n').pop()||'');cur.text+=(nl===2?'\n\n':nl?'\n':' ')+t;if(cur.k==='q'&&mk&&!cur.marks){cur.marks=mk;cur.lines=Math.min(14,Math.max(3,mk*2))}};
  const Q=[...lines];while(Q.length){const l0=Q.shift(),l=l0.replace(/^[-•*]\s+(?=(\(?[a-h]\)|\(?[ivx]+\)))/i,'');let m;
    if((m=l.match(/^(section|part)\s+([A-Z0-9]{1,3})\b\s*[:.\-–—]*\s*(.*)$/i))&&l.length<160){sec=add({k:'sec',label:m[1][0].toUpperCase()+m[1].slice(1).toLowerCase()+' '+m[2].toUpperCase(),text:m[3],intro:''});state='intro';top=part=null;continue}
    if((m=l.match(/^(\d{1,3})\s*[.)]\s+(\S.*)$/))&&(+m[1]<=150)){state='q';const pm=m[2].match(/^\(([a-h])\)\s*(\S.*)$/i);top=mkq(m[1],pm?'':m[2]);top.n=m[1];part=null;if(pm)Q.unshift('('+pm[1]+') '+pm[2]);continue}
    if(top&&(m=l.match(/^\(?([a-h])\)\s+(\S.*)$/i)||l.match(/^\(([a-h])\)(\S.*)$/i))&&!(m[1].toLowerCase()==='i'&&!(part&&part.p==='h'))){
      if(top.marks===0&&!top.sub){if(top.text===''){B.splice(B.indexOf(top),1);nq--;top.sub=1;top.k='x'}else{top.k='t';top.text='**'+top.n+'.** '+top.text;delete top.marks;delete top.lines;delete top.id;top.sub=1;nq--}}
      else if(!top.sub){top.sub=1}
      const lab=top.n+'('+m[1].toLowerCase()+')',q=mkq(lab,m[2]);q.p=m[1].toLowerCase();part=q;continue}
    if(part&&(m=l.match(/^\(?(i{1,3}|iv|v|vi{1,3}|ix|x)\)\s+(\S.*)$/i))&&ROM.test(m[1])){
      if(part.marks===0&&!part.sub2){const idx=B.indexOf(part);part.k='t';part.text='**('+part.p+')** '+part.text;delete part.marks;delete part.lines;delete part.id;nq--;part.sub2=1;part.__lab=part.label}
      const q=mkq((part.__lab||part.label)+'('+m[1].toLowerCase()+')',m[2]);continue}
    if(state==='q'||state==='intro'||cur)more(l);else add({k:'t',text:l,label:''});
    if(!cur)continue}
  B.forEach(b=>{delete b.sub;delete b.sub2;delete b.__stem;delete b.__lab;delete b.p;delete b.n});
  /* first lines before any section/question become instructions text */
  let ids=0;B.forEach(b=>{if(b.k==='q')b.id='q'+(++ids)});
  return B}
function paperTotal(B){return B.filter(b=>b.k==='q').reduce((t,q)=>t+(+q.marks||0),0)}
/* matching a marking scheme file to the questions */
function matchScheme(B,text){const S2=parsePaper(text),map={};let hit=0;const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,'');
  const qs=B.filter(b=>b.k==='q');const sq=S2.filter(b=>b.k==='q'||b.k==='t');
  const lab=new Map(qs.map(q=>[norm(q.label),q]));
  sq.forEach(s=>{const l=norm(s.label||(s.text.match(/^\*\*(\S+?)\.?\*\*/)||[])[1]);const q=lab.get(l);const body=s.text.replace(/^\*\*[^*]+\*\*\s*/,'').trim();if(q&&body){map[q.id]=body.slice(0,3000);hit++}});
  return{map,hit,total:qs.length}}
/* ---- builder: homework and Paper 2 ---- */
async function asgBuilder(ap,o){/* o:{type,edit(id),back} */
  let A=null,B=[],SC={},imgs=[];const type=o.type;
  if(o.edit){const r=await api('asgAdminGet',{aid:o.edit});if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}A=r.assignment;B=A.blocks||[];SC=A.scheme||{}}
  const isP=type==='paper',word=isP?'paper':'homework';
  const paint=()=>{
    ap.innerHTML=`<div class="panel"><button class="btn sm" id="bk">← Back</button><h3 style="margin-top:10px">${A?'Edit':'New'} ${isP?'written paper (Paper 2)':'homework'}</h3>
    <p class="hint">${isP?'Upload the Paper 2 as Word or PDF. It is split into sections, questions and parts with answer boxes. Check it below, fix anything, then publish.':'Upload any Word or PDF homework (essays, structured questions, practicals, projects, mixed), or type instructions. Learners type their answers or photograph their work.'}</p>
    <div class="two"><label class="f">${isP?'Paper name (shown to learners exactly as typed)':'Title'}<input id="at" value="${esc(A?A.title:'')}" placeholder="${isP?'For example 2024 Mock 1 · Paper 2':'For example Week 3 homework'}"></label><label class="f">Subject<select id="as">${SUBJ.map(m=>`<option value="${m.id}" ${A&&A.subject===m.id?'selected':''}>${m.title}</option>`).join('')}</select></label></div>
    <div class="two"><label class="f">Class<select id="al"><option value="">All classes</option>${LVL.map(l=>`<option value="${l[0]}" ${A&&A.level===l[0]?'selected':''}>${l[1]}</option>`).join('')}</select></label><label class="f">${isP?'Time allowed (minutes, 0 = no timer)':'Due date (optional)'}${isP?`<input id="am2" type="number" min="0" max="300" value="${A?A.minutes:90}">`:`<input id="ad" type="date" value="${esc(A?A.due:'')}">`}</label></div>
    <div class="two"><label class="f">How learners answer<select id="amo"><option value="both" ${A&&A.mode==='both'?'selected':''}>Type or photograph (both)</option><option value="typed" ${A&&A.mode==='typed'?'selected':''}>Typed answers only</option><option value="photo" ${A&&A.mode==='photo'?'selected':''}>Photos of written work only</option></select></label><label class="f">Show model answers<select id="ash"><option value="marked" ${!A||A.showScheme==='marked'?'selected':''}>After I mark it</option><option value="submit" ${A&&A.showScheme==='submit'?'selected':''}>After they hand in</option><option value="never" ${A&&A.showScheme==='never'?'selected':''}>Never</option></select></label></div>
    ${isP?'':`<div class="two"><label class="f">Time allowed (minutes, 0 = none)<input id="am2" type="number" min="0" max="300" value="${A?A.minutes:0}"></label><label class="f">Due date (optional)<input id="ad" type="date" value="${esc(A?A.due:'')}"></label></div>`}
    <label class="f">${isP?'Paper':'Homework'} file (Word .docx or PDF)<input type="file" id="af" accept=".docx,.pdf,.txt"></label>
    <label style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" id="apg" style="width:auto"> Also attach pictures of the PDF pages (for diagrams, maps and graphs)</label>
    <label class="f">Or paste the text here<textarea id="apt" rows="4" placeholder="${isP?'SECTION A&#10;1. Question text [4 marks]&#10;(a) … (2 marks)&#10;(b) … (2 marks)':'1. Question … [5 marks]'}"></textarea></label>
    <div class="actions"><button class="btn primary" id="aread">${B.length?'Read the file again (replaces the list below)':'Read the file'}</button><button class="btn" id="aq">➕ Add a question</button><button class="btn" id="at2">➕ Add some text</button></div><div id="amg"></div>
    <label class="f">Instructions for learners (optional)<textarea id="ai" style="min-height:90px">${esc(A?A.instructions:'')}</textarea></label></div>
    <div class="panel"><h3>Questions <span class="meta" id="atot"></span></h3><p class="hint">Check the questions the app found. Give each question its marks. The total is added up for you. Questions with 0 marks are shown but not marked. Add a model answer if you want learners to see one.</p><div id="bl"></div>
    <div class="actions"><label class="btn" style="cursor:pointer">📑 Load model answers from a file<input type="file" id="asf" accept=".docx,.pdf,.txt" hidden></label></div><div id="smg"></div>
    ${A?`<label style="display:flex;gap:8px;margin:10px 0"><input type="checkbox" id="ac" style="width:auto" ${A.closed?'checked':''}> Closed (learners can no longer hand in)</label>`:''}
    <label class="f" id="amxw" style="display:none">Marked out of<input id="am" type="number" min="1" max="1000" value="${A?A.max:20}"></label>
    <div class="actions"><button class="btn primary" id="asv">${A?'Save changes':'Publish '+word}</button></div><div id="amg2"></div></div>`;
    drawBlocks();wire()};
  const upd=()=>{const t=paperTotal(B);const el=$('#atot');if(el)el.textContent=t?`· total ${t} marks`:'· no marks set';const w=$('#amxw');if(w)w.style.display=t?'none':''};
  const drawBlocks=()=>{const bl=$('#bl');if(!bl)return;
    bl.innerHTML=B.length?B.map((b,i)=>b.k==='sec'?`<div class="bblk sec"><div class="two"><label class="f">Section<input data-i="${i}" data-f="label" value="${esc(b.label)}"></label><label class="f">Heading<input data-i="${i}" data-f="text" value="${esc(b.text||'')}"></label></div><label class="f">Instructions (such as Answer ALL questions)<textarea data-i="${i}" data-f="intro" rows="2">${esc(b.intro||'')}</textarea></label><button class="btn sm danger" data-del="${i}">Remove</button></div>`
      :b.k==='t'?`<div class="bblk"><label class="f">Text shown to learners (no answer box)<textarea data-i="${i}" data-f="text" rows="3">${esc(b.text)}</textarea></label><button class="btn sm danger" data-del="${i}">Remove</button></div>`
      :`<div class="bblk q"><div class="two" style="grid-template-columns:90px 1fr 90px 90px"><label class="f">No.<input data-i="${i}" data-f="label" value="${esc(b.label)}"></label><label class="f">Question<textarea data-i="${i}" data-f="text" rows="2">${esc(b.text)}</textarea></label><label class="f">Marks<input type="number" min="0" max="100" step="0.5" data-i="${i}" data-f="marks" value="${b.marks||0}"></label><label class="f">Lines<input type="number" min="1" max="40" data-i="${i}" data-f="lines" value="${b.lines||4}"></label></div><details><summary class="meta">Model answer</summary><textarea data-sc="${esc(b.id)}" rows="3" style="width:100%">${esc(SC[b.id]||'')}</textarea></details><button class="btn sm danger" data-del="${i}">Remove</button></div>`).join(''):'<p class="hint">Nothing yet. Read a file above or add a question.</p>';
    bl.querySelectorAll('[data-f]').forEach(el=>el.oninput=()=>{const b=B[+el.dataset.i],f=el.dataset.f;b[f]=(f==='marks'||f==='lines')?(+el.value||0):el.value;if(f==='marks')upd()});
    bl.querySelectorAll('[data-sc]').forEach(el=>el.oninput=()=>{SC[el.dataset.sc]=el.value});
    bl.querySelectorAll('[data-del]').forEach(el=>el.onclick=()=>{B.splice(+el.dataset.del,1);drawBlocks()});upd()};
  const say=(id,m,ok)=>{const e=$('#'+id);if(e)e.innerHTML=`<div class="msg ${ok?'okm':'err'}">${esc(m)}</div>`};
  const wire=()=>{
    $('#bk').onclick=o.back;
    $('#aq').onclick=()=>{const n=B.filter(b=>b.k==='q').length+1;B.push({k:'q',id:'q'+Date.now().toString(36)+n,label:String(n),text:'',marks:0,lines:4});drawBlocks()};
    $('#at2').onclick=()=>{B.push({k:'t',text:'',label:''});drawBlocks()};
    $('#aread').onclick=async()=>{const f=$('#af').files[0],t=$('#apt').value;if(!f&&!t.trim())return say('amg','Choose a file or paste the text first.');
      try{say('amg','Reading…',true);let text=t,images=[];if(f){const x=await readAnyDoc(f);text=x.text+(t?'\n'+t:'');images=x.images}
        let nb=parsePaper(text);if(!nb.length)return say('amg','Nothing could be read from that file. Try pasting the text instead.');
        if(f&&/\.pdf$/i.test(f.name)&&$('#apg').checked){const pg=await filesToPages([f],8);for(const d of pg){const x=await api('imgSave',{d});if(x.ok)nb.unshift({k:'t',text:'[[img:'+x.id+']]',label:''})}}
        const used=new Set((text.match(/\[\[img:([A-Za-z0-9]+)/g)||[]).map(s=>s.slice(6)));
        for(const im of images)if(used.has(im.id)){const x=await api('imgSave',{id:im.id,d:im.d});if(!x.ok)say('amg',x.error)}
        /* if nothing numbered was found, keep everything as one text and one answer box */
        if(!nb.some(b=>b.k==='q'))nb=[{k:'t',text:text.slice(0,6000),label:''},{k:'q',id:'q1',label:'',text:'Your answer',marks:0,lines:12}];
        B=nb;SC={};drawBlocks();const q=B.filter(b=>b.k==='q').length,mk=paperTotal(B);
        say('amg',`Found ${B.filter(b=>b.k==='sec').length} section(s) and ${q} question box${q===1?'':'es'}${mk?`, ${mk} marks in total`:'. No marks were found, so please type the marks below'}. Check the list below before you publish.`,true)}catch(e){say('amg',e.message||'That file could not be read.')}};
    $('#asf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const x=await readAnyDoc(f),r=matchScheme(B,x.text);Object.assign(SC,r.map);drawBlocks();say('smg',`Matched ${r.hit} of ${r.total} model answers by question number. Fill the rest by hand.`,r.hit>0)}catch(er){say('smg',er.message||'Could not read that file.')}};
    $('#asv').onclick=async()=>{const v=id=>($('#'+id)||{}).value||'';
      const x=await api('asgSave',{id:A?A.id:'',type,title:v('at'),subject:v('as'),level:v('al'),minutes:v('am2'),due:v('ad'),mode:v('amo'),showScheme:v('ash'),instructions:v('ai'),max:v('am'),closed:!!($('#ac')||{}).checked,blocks:B,scheme:SC});
      if(!x.ok)return say('amg2',x.error);toast(A?'Saved':'Published');o.back()};
  };
  paint()}
/* ---- admin: who is working right now ---- */
let liveTimer=null,liveTick=null;
function livePanel(ap){
  if(liveTimer){clearInterval(liveTimer);clearInterval(liveTick)}
  const box=document.createElement('div');box.className='panel';box.id='lvp';box.innerHTML='<h3>🟢 Working now</h3><p class="hint">Loading…</p>';ap.prepend(box);
  let data=null,skew=0;
  const draw=()=>{if(!document.body.contains(box)){clearInterval(liveTimer);clearInterval(liveTick);return}if(!data)return;const now=Date.now()+skew,live=data.live.filter(x=>x.end>now),up=data.live.filter(x=>x.end<=now).concat(data.timeUp);
    const row=(x,over)=>`<div class="ucard"><div><b>${esc(x.fullName||x.username)}</b> <span class="badge">${x.kind}</span><div class="meta">${esc(x.title)} · ${esc(subj(x.subject).title)}${x.level?' · '+lvlName(x.level):''}</div></div><span class="timer ${over?'low':''}" data-end="${x.end}">${over?'⏰ time up':'⏱ '+fmtT(Math.max(0,Math.round((x.end-now)/1000)))}</span></div>`;
    box.innerHTML=`<h3>🟢 Working now (${live.length})</h3>${live.length?live.map(x=>row(x,false)).join(''):'<p class="hint">Nobody is sitting a timed paper or homework at the moment. This refreshes by itself.</p>'}${up.length?`<details style="margin-top:8px"><summary><b>Time up, not handed in yet (${up.length})</b></summary>${up.map(x=>row(x,true)).join('')}</details>`:''}`};
  const load=async()=>{const r=await api('liveList');if(r&&r.ok){data=r;skew=r.now-Date.now();draw()}};
  load();liveTimer=setInterval(load,8000);liveTick=setInterval(draw,1000)}
/* ---- admin: storage ---- */
const fmtB=b=>b>=1e6?(b/1e6).toFixed(1)+' MB':Math.round(b/1e3)+' KB';
async function adminStorage(ap){
  const r=await api('storageList');if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const left=500e6-r.totalBytes;
  ap.innerHTML=`<div class="panel"><h3>🗂 Photo storage</h3><p class="hint">Photos of learners' written work use the most space. The free database holds 500 MB in total, shared with all lessons and records. Removing photos keeps the marks, comments and typed answers. Learners can download their marked scripts first.</p>
  <div class="kpis"><div class="kpi"><b>${fmtB(r.totalBytes)}</b><small>used by photos (estimate)</small></div><div class="kpi"><b>${r.rows.reduce((t,x)=>t+x.photos,0)}</b><small>photos stored</small></div></div>
  <label class="f" style="margin-top:12px">Automatic clean-up<select id="kd">${[[0,'Off (I will remove photos myself)'],[14,'Remove photos 14 days after marking'],[30,'Remove photos 30 days after marking'],[60,'Remove photos 60 days after marking'],[90,'Remove photos 90 days after marking']].map(([v,l])=>`<option value="${v}" ${r.days===v?'selected':''}>${l}</option>`).join('')}</select></label><div id="sm"></div></div>
  <div class="panel"><h3>Homework and papers</h3>${r.rows.map(x=>`<div class="ucard"><div style="flex:1;min-width:220px"><b>${esc(x.title)}</b> <span class="badge">${x.type==='paper'?'Paper 2':'Homework'}</span><div class="meta">${esc(subj(x.subject).title)} · ${x.subs} handed in · 📷 ${x.photos} photo${x.photos===1?'':'s'} (${fmtB(x.bytes)})</div><div class="meta">Marked with photos: ${x.markedWith} · learner already downloaded: ${x.markedDl}</div></div><div class="actions" style="margin:0"><button class="btn sm primary" data-c="${x.id}|downloaded" ${x.markedDl?'':'disabled'}>Remove photos already downloaded</button><button class="btn sm danger" data-c="${x.id}|marked" ${x.markedWith?'':'disabled'}>Remove photos of all marked work</button></div></div>`).join('')||'<p class="hint">Nothing yet.</p>'}</div>`;
  $('#kd').onchange=async()=>{const x=await api('storageSet',{days:+$('#kd').value});$('#sm').innerHTML=`<div class="msg ${x.ok?'okm':'err'}">${x.ok?'Saved.':esc(x.error)}</div>`};
  ap.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{const [aid,scope]=b.dataset.c.split('|');if(!confirm(scope==='marked'?'Remove the photos of ALL marked work here, even where the learner has not downloaded it? Marks and typed answers stay.':'Remove the photos of marked work that learners have already downloaded? Marks and typed answers stay.'))return;
    let n=0,rem=1;b.disabled=true;while(rem>0){const x=await api('photosClear',{scope,aid});if(!x.ok){toast(x.error);break}n+=x.cleared;rem=x.remaining;b.textContent='Removing… '+n}toast(n+' submission'+(n===1?'':'s')+' cleared');adminStorage(ap)})}
/* ---- admin lists (homework tab and Paper 2 on the Exams tab) ---- */
async function asgListPanel(ap,type,again){
  const r=await api('asgAdminList');if(!r.ok)return `<div class="msg err">${esc(r.error)}</div>`;
  const L=r.assignments.filter(a=>(a.type||'homework')===type);
  return `<div class="panel"><h3>${type==='paper'?'Written papers (Paper 2)':'Homework'} (${L.length})</h3>${L.map(a=>`<div class="ucard"><div><b>${esc(a.title)}</b>${a.closed?'<span class="badge d">closed</span>':''}<div class="meta">${esc(subj(a.subject).title)} · ${a.level?lvlName(a.level):'all classes'} · out of ${a.max}${a.minutes?' · '+a.minutes+' min':''}${a.due?' · due '+dueTxt(a.due):''}</div><div class="meta">📥 ${a.submitted} to mark · ✅ ${a.marked} marked${a.returned?` · ↩ ${a.returned} returned`:''}</div></div><div class="actions" style="margin:0"><button class="btn sm primary" data-o="${a.id}">Open &amp; mark</button><button class="btn sm" data-e="${a.id}">Edit</button><button class="btn sm danger" data-d="${a.id}">Delete</button></div></div>`).join('')||'<p class="hint">None yet.</p>'}</div>`}
function asgListWire(ap,root,type,again){
  root.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>adminAsgSubs(ap,b.dataset.o,again));
  root.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{window.scrollTo(0,0);asgBuilder(ap,{type,edit:b.dataset.e,back:again})});
  root.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this and every submission for it? This cannot be undone.'))return;const x=await api('asgDelete',{aid:b.dataset.d});toast(x.ok?'Deleted':x.error);again()})}
async function adminAssign(ap){
  const again=()=>adminAssign(ap);
  ap.innerHTML=`<div class="panel"><h3>📬 Homework</h3><p class="hint">Set homework from any Word or PDF file (essays, structured questions, practicals, projects, or mixed). Learners type their answers or photograph their work, and you mark each question here. They see a bold notice and a count on their Homework tab.</p><div class="actions"><button class="btn primary" id="nh">➕ New homework</button></div></div><div id="al"><p>Loading…</p></div>`;
  $('#nh').onclick=()=>asgBuilder(ap,{type:'homework',back:again});livePanel(ap);
  const h=await asgListPanel(ap,'homework');const al=$('#al');if(!al)return;al.innerHTML=h;asgListWire(ap,al,'homework',again)}
async function adminAsgSubs(ap,aid,back){
  back=back||(()=>adminAssign(ap));
  const r=await api('asgSubs',{aid});if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const a=r.assignment,SN={submitted:'Waiting to be marked',marked:'Marked',returned:'Returned'};
  ap.innerHTML=`<div class="panel"><button class="btn sm" id="bk">← Back</button><h3 style="margin-top:10px">${esc(a.title)} <span class="meta">${esc(subj(a.subject).title)} · out of ${a.max}</span></h3>
  ${r.subs.map(s=>`<div class="ucard"><div><b>${nm_(s)}</b> <span class="badge ${s.status==='submitted'?'d':''}">${SN[s.status]}${s.status==='marked'?' '+s.score+'/'+a.max:''}</span>${s.late?' <span class="badge d">late</span>':''}${s.added?` <span class="badge d">📎 ${s.added} new page${s.added===1?'':'s'}</span>`:''}${(r.drafts||[]).includes(s.username)?' <span class="badge">✏ marking in progress</span>':''}<div class="meta">${s.na?s.na+' typed answer'+(s.na>1?'s':''):''}${s.na&&s.pages?' · ':''}${s.pages?s.pages+' page'+(s.pages>1?'s':''):''} · handed in ${fmtD(s.at)}</div></div><button class="btn sm ${s.status==='submitted'?'primary':''}" data-m="${esc(s.username)}">${s.status==='submitted'?'Mark':'View / change'}</button></div>`).join('')||'<p>Nothing handed in yet.</p>'}
  ${r.missing.length?`<details style="margin-top:12px"><summary><b>Not handed in yet (${r.missing.length})</b></summary><p class="meta">${r.missing.map(m=>esc(m.fullName||m.username)).join(', ')}</p></details>`:''}</div>`;
  $('#bk').onclick=back;const pf0=document.createElement('div');pf0.className='actions';pf0.innerHTML='<button class="btn sm" id="pfo">📴 Save these scripts for offline marking</button><span class="meta" id="pfm"></span>';ap.querySelector('.panel').appendChild(pf0);
  $('#pfo').onclick=async()=>{const todo=r.subs.filter(x=>x.status!=='returned'),m=$('#pfm');let n=0;for(const x of todo){n++;m.textContent='Saving '+n+' of '+todo.length+'…';const g=await api('asgSubGet',{aid,username:x.username});if(!g.ok){m.textContent=g.error||'Could not save. Check your internet.';return}for(let i=0;i<(g.np||0);i++){m.textContent='Saving '+n+' of '+todo.length+' · page '+(i+1)+' of '+g.np;const p=await api('asgSubGet',{aid,username:x.username,i});if(!p.ok||p.offline){m.textContent='Stopped. Check your internet.';return}}}m.textContent='✓ Saved. You can now mark these without internet. Your marks will be sent when you are back online.'};
  ap.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>adminMark(ap,aid,b.dataset.m,()=>adminAsgSubs(ap,aid,back)))}
/* ---- marking tools: drawing on the learner's pages (ticks, crosses, pen, notes) ---- */
const ANN_COL={green:'#1a9e3f',red:'#d62828',blue:'#1d4ed8',black:'#111111',yellow:'#ffd60a'};
function annDraw(ctx,W,H,shapes){
  const k=W/800,lw=Math.max(1.4,2.2*k);/* about the width of an ordinary pen */
  for(const s of shapes||[]){ctx.save();ctx.strokeStyle=s.c;ctx.fillStyle=s.c;ctx.lineCap='round';ctx.lineJoin='round';
    if(s.k==='p'||s.k==='h'){ctx.globalAlpha=s.k==='h'?.35:1;ctx.lineWidth=s.k==='h'?11*k:lw;ctx.beginPath();s.pts.forEach((q,i)=>i?ctx.lineTo(q[0]*W,q[1]*H):ctx.moveTo(q[0]*W,q[1]*H));if(s.pts.length===1)ctx.lineTo(s.pts[0][0]*W+.1,s.pts[0][1]*H);ctx.stroke()}
    else{const x=s.x*W,y=s.y*H,u=9*k;ctx.lineWidth=lw;
      if(s.k==='t'){ctx.beginPath();ctx.moveTo(x-u,y);ctx.lineTo(x-u*.3,y+u*.9);ctx.lineTo(x+u*1.2,y-u*1.1);ctx.stroke();ctx.font=Math.round(u*1.5)+'px Arial';ctx.lineWidth=1;ctx.fillText(String(s.v),x+u*1.5,y+u*.6)}
      else if(s.k==='x'){ctx.beginPath();ctx.moveTo(x-u,y-u);ctx.lineTo(x+u,y+u);ctx.moveTo(x+u,y-u);ctx.lineTo(x-u,y+u);ctx.stroke()}
      else if(s.k==='n'){ctx.font='bold '+Math.round(u*1.5)+'px Arial';ctx.lineWidth=Math.max(2,u*.3);ctx.strokeStyle='#fff';ctx.strokeText(s.s,x,y);ctx.fillText(s.s,x,y)}}
    ctx.restore()}}
async function annotatedUrl(dataUrl,shapes){const im=new Image();im.src=dataUrl;await im.decode();const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');g.drawImage(im,0,0);annDraw(g,c.width,c.height,shapes);return c.toDataURL('image/jpeg',.8)}
function tickSum(anno){let t=0;Object.values(anno||{}).forEach(a=>(a||[]).forEach(s=>{if(s.k==='t')t+=+s.v||0}));return t}
/* a page with an overlay; edit=true gives the marking toolbar */
function pageView(host,src,shapes,opt){
  const edit=!!opt.edit,st={tool:'t',col:ANN_COL.green,v:1,zoom:1};host.innerHTML=`${edit?`<div class="atools" role="toolbar" aria-label="Marking tools"><button type="button" data-tl="t" class="on" title="Correct tick">✔ Tick</button><button type="button" data-tl="x" title="Wrong">✘ Cross</button><select data-val aria-label="Marks for a tick">${[0.5,1,1.5,2,2.5,3,3.5,4,4.5,5].map(v=>`<option value="${v}" ${v===1?'selected':''}>+${v}</option>`).join('')}</select><button type="button" data-tl="p" title="Pen">✏ Pen</button><button type="button" data-tl="h" title="Highlighter">🖍 Highlight</button><button type="button" data-tl="n" title="Write a note">🔤 Note</button><span class="cols">${Object.entries(ANN_COL).filter(([k])=>k!=='yellow').map(([k,v])=>`<button type="button" data-cl="${v}" style="background:${v}" aria-label="${k}" class="${k==='green'?'on':''}"></button>`).join('')}</span><button type="button" data-undo title="Undo the last mark">↩ Undo</button><button type="button" data-clr title="Clear this page">🗑 Clear</button><label class="meta">Zoom <input type="range" min="1" max="2.5" step=".25" value="1" data-zm></label></div>`:''}<div class="pgw" style="overflow:auto"><div class="pgi" style="position:relative;width:100%"><img src="${src}" alt="${esc(opt.alt||'Page')}" style="width:100%;display:block;background:#fff"><canvas style="position:absolute;left:0;top:0;width:100%;height:100%;touch-action:${edit?'none':'auto'}"></canvas></div></div>`;
  const img=host.querySelector('img'),cv=host.querySelector('canvas'),inner=host.querySelector('.pgi');
  const redraw=()=>{const W=img.naturalWidth||800,H=img.naturalHeight||1100;cv.width=W;cv.height=H;const g=cv.getContext('2d');g.clearRect(0,0,W,H);annDraw(g,W,H,shapes);if(opt.cur)annDraw(g,W,H,[opt.cur])};
  if(img.complete)redraw();else img.onload=redraw;
  if(!edit)return{redraw};
  const pos=e=>{const r=cv.getBoundingClientRect();return[Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))]};
  let drawing=null;
  cv.onpointerdown=e=>{e.preventDefault();const[x,y]=pos(e);
    if(st.tool==='t'){shapes.push({k:'t',c:ANN_COL.green,x,y,v:st.v});opt.change();redraw()}
    else if(st.tool==='x'){shapes.push({k:'x',c:ANN_COL.red,x,y});opt.change();redraw()}
    else if(st.tool==='n'){const s=prompt('Write your note (short):');if(s&&s.trim()){shapes.push({k:'n',c:st.col,x,y,s:s.trim().slice(0,80)});opt.change();redraw()}}
    else{drawing={k:st.tool,c:st.tool==='h'?ANN_COL.yellow:st.col,w:3,pts:[[x,y]]};opt.cur=drawing;cv.setPointerCapture(e.pointerId);redraw()}};
  cv.onpointermove=e=>{if(!drawing)return;const p=pos(e),l=drawing.pts[drawing.pts.length-1];if(Math.abs(p[0]-l[0])+Math.abs(p[1]-l[1])>.002&&drawing.pts.length<400){drawing.pts.push(p);redraw()}};
  const end=()=>{if(!drawing)return;shapes.push(drawing);drawing=null;opt.cur=null;opt.change();redraw()};cv.onpointerup=end;cv.onpointercancel=end;
  host.querySelectorAll('[data-tl]').forEach(b=>b.onclick=()=>{st.tool=b.dataset.tl;host.querySelectorAll('[data-tl]').forEach(x=>x.classList.toggle('on',x===b))});
  host.querySelectorAll('[data-cl]').forEach(b=>b.onclick=()=>{st.col=b.dataset.cl;host.querySelectorAll('[data-cl]').forEach(x=>x.classList.toggle('on',x===b));if(st.tool==='t'||st.tool==='x'){st.tool='p';host.querySelectorAll('[data-tl]').forEach(x=>x.classList.toggle('on',x.dataset.tl==='p'))}});
  host.querySelector('[data-val]').onchange=e=>{st.v=+e.target.value;st.tool='t';host.querySelectorAll('[data-tl]').forEach(x=>x.classList.toggle('on',x.dataset.tl==='t'))};
  host.querySelector('[data-undo]').onclick=()=>{shapes.pop();opt.change();redraw()};
  host.querySelector('[data-clr]').onclick=()=>{if(!shapes.length||confirm('Remove every mark on this page?')){shapes.length=0;opt.change();redraw()}};
  host.querySelector('[data-zm]').oninput=e=>{inner.style.width=(+e.target.value*100)+'%'};
  return{redraw}}
const MARK_STEPS=m=>{const o=[];for(let v=0;v<=m+1e-9;v+=.5)o.push(v);return o};
let markTimer=null;
async function adminMark(ap,aid,u,backList){
  if(markTimer){clearInterval(markTimer);markTimer=null}
  backList=backList||(()=>adminAsgSubs(ap,aid));
  const r=await api('asgSubGet',{aid,username:u});if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const a=r.assignment,s=r.sub,ans=r.ans||{},QUICK=['Well done!','Good effort. Check your working.','Show all your steps.','Check your spelling.','Please redo this question.','Neat work!'];
  const qs=a.blocks.filter(b=>b.k==='q'),perQ=qs.some(q=>q.marks>0),done=s.status==='marked',anno=r.anno||{},np=r.np||0,LK='bpz_mk_'+aid+'_'+u;
  /* where marking stopped last time: the newest of the saved draft on the server and the copy on this device */
  let dr=r.draft,loc=null;try{loc=JSON.parse(lsGet(LK)||'null')}catch(e){}if(loc&&(!dr||loc.at>dr.at))dr=loc;
  const QM={},QF={...(s.qf||{})};let src=perQ?'q':'t',manual=false,fbInit=s.feedback||'',scInit=done?s.score:'';
  if(done&&s.qm)Object.assign(QM,s.qm);
  if(dr&&(!done||dr.at>(s.markedAt||0))){Object.assign(QM,dr.qm||{});Object.assign(QF,dr.qf||{});fbInit=dr.feedback||fbInit;if(dr.score!==''&&dr.score!=null){scInit=dr.score;manual=true}src=dr.src||src;Object.keys(dr.anno||{}).forEach(k=>{anno[k]=dr.anno[k]})}
  else if(done&&!perQ&&s.score!=null)manual=true;
  let dirty=false;const resumed=!!(dr&&(!done||dr.at>(s.markedAt||0)));
  const stOf=q=>!(q.id in QM)?'':QM[q.id]>=q.marks?'full':QM[q.id]<=0?'zero':'part';
  const mkCard=b=>`<div class="mq" data-card="${esc(b.id)}"><div class="rich"><b>${esc(b.label)}</b> ${rich(b.text)}${b.marks?` <span class="mk">[${b.marks}]</span>`:''}</div><div class="ansbox">${ans[b.id]?esc(ans[b.id]).replace(/\n/g,'<br>'):'<i class="hint">(no typed answer)</i>'}</div>${b.id in a.scheme?`<details><summary class="meta">Model answer</summary><div class="rich">${rich(a.scheme[b.id])}</div></details>`:''}
    ${b.marks>0?`<div class="mrow"><button type="button" class="mb good" data-full="${esc(b.id)}" aria-label="Correct, full marks">✔ Correct (${b.marks})</button><button type="button" class="mb bad" data-zero="${esc(b.id)}" aria-label="Wrong, zero">✘ Wrong (0)</button><span class="meta">or choose the marks:</span>${b.marks<=10?`<span class="chips2">${MARK_STEPS(b.marks).map(v=>`<button type="button" class="mc" data-q="${esc(b.id)}" data-v="${v}">${v}</button>`).join('')}</span>`:`<span class="stepper"><button type="button" data-st="${esc(b.id)}|-.5">−</button><input type="number" min="0" max="${b.marks}" step="0.5" data-qi="${esc(b.id)}"><button type="button" data-st="${esc(b.id)}|.5">+</button></span>`}<span class="qv" data-qv="${esc(b.id)}"></span></div>`:''}
    <label class="f">Comment<input data-qf="${esc(b.id)}" value="${esc(QF[b.id]||'')}"></label></div>`;
  const body=a.blocks.length?a.blocks.map(b=>b.k==='sec'?`<h4 class="psec">${esc(b.label)} ${esc(b.text||'')}</h4>`:b.k==='t'?`<div class="rich">${rich(b.text)}</div>`:mkCard(b)).join(''):(ans.all?`<div class="ansbox">${esc(ans.all).replace(/\n/g,'<br>')}</div>`:'');
  ap.innerHTML=`<div class="panel"><button class="btn sm" id="bk">← Back to the list</button><h3 style="margin-top:10px">${nm_({fullName:s.fullName,username:s.username})} · ${esc(a.title)}</h3>${s.took?`<p class="meta">Time used: ${Math.round(s.took/60)} min${s.over?' · <b>handed in after the time</b>':''}</p>`:''}
  ${resumed?`<div class="msg okm">✏ Continuing where you stopped (saved ${ago(dr.at)}).</div>`:''}
  ${s.added&&done?`<div class="msg err" style="background:#fff3cd;color:#7a4b00">📎 The learner added ${s.added} new page${s.added===1?'':'s'} after you marked this. They are labelled NEW below. Your earlier marks are kept.</div>`:''}
  ${perQ&&np?`<div class="f"><b>Total comes from</b><div class="seg" role="radiogroup" aria-label="Total comes from"><label><input type="radio" name="src" value="q"> Question marks</label><label><input type="radio" name="src" value="t"> Ticks on the pages</label><label><input type="radio" name="src" value="qt"> Both added</label></div></div>`:''}
  ${body}
  ${s.cleared&&!np?'<p class="hint">📷 The photos of this work were removed to save space. Answers and marks are kept.</p>':''}
  ${np?`<h4>Learner's written work <span class="meta">· ${np} page${np===1?'':'s'} · ticks on the pages add up to <b id="ts">0</b></span></h4><p class="hint">Use the tools above each page: ✔ gives the marks you pick, ✘ for wrong, pen, highlighter or a note. Ticks with marks are added up for you.</p><div id="pgs"></div>
  <div class="actions"><button class="btn sm" id="rmph">🗑 Remove photos only (keep marks and answers)</button>${s.status==='marked'&&!s.dl?'<span class="meta">The learner has not downloaded this script yet.</span>':''}</div>`:''}
  ${perQ?'':`<div class="two" style="margin-top:14px"><label class="f">Score (out of ${a.max}, halves allowed)<input id="sc" type="number" min="0" max="${a.max}" step="0.5" value="${scInit}"></label>${np?'<div class="f">The score follows the ticks you make on the pages until you type a score yourself.</div>':''}</div>`}
  <div class="f" style="margin-top:10px">Quick comments<div class="chips" style="margin-top:6px">${QUICK.map(q=>`<button type="button" class="cchip pick" data-qc="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>
  <label class="f">Overall feedback for the learner<textarea id="fb" style="min-height:100px">${esc(fbInit)}</textarea></label>
  <div class="actions"><button class="btn primary" id="sv">Finish &amp; save mark</button><button class="btn good" id="svn">Finish &amp; mark next</button><button class="btn" id="rt">↩ Return for resubmission</button><button class="btn danger" id="dl">Delete submission</button></div><div id="mm"></div></div><div style="height:96px"></div>
  <div class="totbar" id="tb" role="status"><div class="tt"><b id="tot">0</b> <span>/ ${a.max}</span><div class="meta" id="tsub"></div></div><div class="bar"><i id="tbar"></i></div><div class="meta" id="svst"></div><button class="btn" id="sdr">💾 Save progress</button><button class="btn good" id="sv2">Finish &amp; save</button></div>`;
  ap.querySelectorAll('input[name=src]').forEach(i=>{i.checked=i.value===src;i.onchange=()=>{src=i.value;paint()}});
  const tsum=()=>tickSum(anno),qsum=()=>qs.reduce((t,q)=>t+(q.marks>0&&q.id in QM?QM[q.id]:0),0);
  const total=()=>perQ?(src==='q'?qsum():src==='t'?tsum():qsum()+tsum()):(manual?(+$('#sc').value||0):tsum());
  const paint=()=>{const n=qs.filter(q=>q.marks>0&&q.id in QM).length,tm=qs.filter(q=>q.marks>0).length;
    qs.forEach(q=>{const card=ap.querySelector(`[data-card="${q.id}"]`);if(!card)return;const c=stOf(q);card.className='mq '+c;card.querySelectorAll('.mc').forEach(b=>{const v=+b.dataset.v;b.classList.toggle('on',q.id in QM&&QM[q.id]===v);b.classList.toggle('g',v>=q.marks);b.classList.toggle('r',v===0)});const qv=card.querySelector('.qv');if(qv)qv.innerHTML=q.id in QM?(c==='full'?'<b class="gok">✔ '+QM[q.id]+'/'+q.marks+'</b>':c==='zero'?'<b class="rbad">✘ 0/'+q.marks+'</b>':'<b class="amb">'+QM[q.id]+'/'+q.marks+'</b>'):'<span class="meta">not marked yet</span>';const inp=card.querySelector('[data-qi]');if(inp&&document.activeElement!==inp)inp.value=q.id in QM?QM[q.id]:''});
    if(!perQ&&!manual&&$('#sc'))$('#sc').value=tsum()||'';
    const t=total(),over=t>a.max;$('#tot').textContent=t;$('#tot').style.color=over?'#d62828':'';$('#tbar').style.width=Math.min(100,a.max?t/a.max*100:0)+'%';$('#tbar').style.background=over?'#d62828':'';
    $('#tsub').textContent=over?'More than the maximum. Please check.':perQ?(src==='t'?'Ticks on the pages':n+' of '+tm+' question'+(tm===1?'':'s')+' marked'+(src==='qt'?' + ticks '+tsum():'')+(n<tm&&src!=='t'?' · '+(tm-n)+' to go':'')):(manual?'Score typed by you':'Adding up your ticks');
    const e1=$('#ts');if(e1)e1.textContent=tsum();dirty=true;sched()};
  ap.querySelectorAll('[data-full]').forEach(b=>b.onclick=()=>{const q=qs.find(x=>x.id===b.dataset.full);QM[q.id]=q.marks;paint()});
  ap.querySelectorAll('[data-zero]').forEach(b=>b.onclick=()=>{QM[b.dataset.zero]=0;paint()});
  ap.querySelectorAll('.mc').forEach(b=>b.onclick=()=>{QM[b.dataset.q]=+b.dataset.v;paint()});
  ap.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{const[id,d]=b.dataset.st.split('|'),q=qs.find(x=>x.id===id);QM[id]=Math.max(0,Math.min(q.marks,(QM[id]||0)+ +d));paint()});
  ap.querySelectorAll('[data-qi]').forEach(i=>i.oninput=()=>{const q=qs.find(x=>x.id===i.dataset.qi),v=Math.round(+i.value*2)/2;if(i.value===''){delete QM[q.id]}else QM[q.id]=Math.max(0,Math.min(q.marks,v||0));paint()});
  ap.querySelectorAll('[data-qf]').forEach(i=>i.oninput=()=>{QF[i.dataset.qf]=i.value;dirty=true;sched()});
  const sc=$('#sc');if(sc)sc.oninput=()=>{manual=sc.value!=='';paint()};$('#fb').oninput=()=>{dirty=true;sched()};
  /* pages with the marking tools (fetched as they scroll into view) */
  const NEWN=done||true?(s.added||0):0;
  if(np)lazyPages($('#pgs'),np,async i=>{const x=await api('asgSubGet',{aid,username:u,i});return x&&x.ok?x.d:''},anno,(el,i,d)=>{anno[i]=anno[i]||[];const box=document.createElement('div');el.appendChild(box);pageView(box,d,anno[i],{edit:true,alt:'Page '+(i+1),change:paint});if(NEWN&&i>=np-NEWN)el.querySelector('.meta b').insertAdjacentHTML('afterend',' <span class="badge d">NEW</span>')});
  const collect=()=>({aid,username:u,qm:{...QM},qf:Object.fromEntries(Object.entries(QF).filter(([,v])=>String(v).trim())),feedback:$('#fb').value,score:$('#sc')?$('#sc').value:'',src,anno});
  let saving=false,stmr=null;const sched=()=>{clearTimeout(stmr);stmr=setTimeout(()=>saveDraft(true),6000)};
  const saveDraft=async(quiet)=>{if(saving||!document.body.contains($('#tb')))return;saving=true;const d=collect();d.at=Date.now();lsSet(LK,JSON.stringify(d));const x=await api('asgDraft',d);saving=false;const st=$('#svst');if(st)st.textContent=x.queued?'📴 Saved on this device':x.ok?'✓ Progress saved '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'⚠ '+(x.error||'Not saved');if(x.ok){dirty=false;if(!quiet)toast(x.queued?'Saved on this device. It will upload when you are back online.':'Progress saved. You can carry on later.',4000)}else if(!quiet)toast(x.error||'Could not save',5000)};
  markTimer=setInterval(()=>{if(!document.body.contains($('#tb'))){clearInterval(markTimer);markTimer=null}else if(dirty)saveDraft(true)},25000);
  const say=(m,ok)=>{$('#mm').innerHTML=`<div class="msg ${ok?'okm':'err'}">${esc(m)}</div>`;$('#mm').scrollIntoView({block:'nearest'})};
  const leave=async()=>{clearTimeout(stmr);if(dirty)await saveDraft(true);clearInterval(markTimer);markTimer=null;backList()};
  $('#bk').onclick=leave;$('#sdr').onclick=()=>saveDraft(false);
  ap.querySelectorAll('[data-qc]').forEach(b=>b.onclick=()=>{const t=$('#fb');t.value=(t.value?t.value.replace(/\s+$/,'')+'\n':'')+b.dataset.qc;dirty=true;sched()});
  const rp=$('#rmph');if(rp)rp.onclick=async()=>{if(!confirm(s.status==='marked'&&!s.dl?'This learner has not downloaded the script yet. Remove the photos anyway? Marks and typed answers stay.':'Remove the photos only? Marks and typed answers stay.'))return;const x=await api('photosClear',{scope:'one',aid,username:u});toast(x.ok?'Photos removed':x.error);adminMark(ap,aid,u,backList)};
  const finish=async next=>{const t=total();if(t>a.max)return say('The total ('+t+') is more than the maximum ('+a.max+'). Please check the marks.');if(!perQ&&$('#sc').value==='')return say('Enter a score first.');
    if(perQ&&src!=='t'){const un=qs.filter(q=>q.marks>0&&!(q.id in QM));if(un.length&&!confirm(un.length+' question'+(un.length===1?' is':'s are')+' not marked yet and will count as 0. Save anyway?'))return}
    clearTimeout(stmr);if(np){const x=await api('asgAnno',{aid,username:u,pages:anno});if(!x.ok)return say(x.error)}
    const o={aid,username:u,feedback:$('#fb').value};if(perQ){o.qm=src==='t'?{}:{...QM};o.qf=Object.fromEntries(Object.entries(QF).filter(([,v])=>String(v).trim()));o.bonus=src==='q'?0:tsum()}else o.score=$('#sc').value;
    const x=await api('asgMark',o);if(!x.ok)return say(x.error);dirty=false;lsSet(LK,null);clearInterval(markTimer);markTimer=null;
    if(x.queued){toast('Saved on this device. The mark will be sent when you are back online.',6000);return backList()}
    toast('Mark saved: '+x.score+'/'+a.max);if(next){const l=await api('asgSubs',{aid}),n=l.ok&&l.subs.find(z=>z.status==='submitted'&&z.username!==u);if(n)return adminMark(ap,aid,n.username,backList);toast('That was the last one waiting.')}backList()};
  $('#sv').onclick=()=>finish(false);$('#sv2').onclick=()=>finish(false);$('#svn').onclick=()=>finish(true);
  $('#rt').onclick=async()=>{if(!confirm('Send this back so the learner can hand it in again?'))return;const x=await api('asgReturn',collect());if(!x.ok)return say(x.error);lsSet(LK,null);toast('Returned');backList()};
  $('#dl').onclick=async()=>{if(!confirm("Delete this learner's submission and mark?"))return;const x=await api('asgSubDelete',{aid,username:u});if(!x.ok)return say(x.error);lsSet(LK,null);toast('Deleted');backList()};
  paint();dirty=false}
/* ---- Paper 1 upload helpers: answer keys and PDF layouts ---- */
function splitKey(text){
  const lines=String(text||'').replace(/\r/g,'').split('\n'),ix=lines.findIndex((l,i)=>i>3&&/^\s*(?:#+\s*)?(?:\*\*)?\s*(?:answers?(?:\s*key)?|answer\s*sheet|marking\s*scheme|key|mark\s*scheme)\s*[:.]?\s*(?:\*\*)?\s*$/i.test(l));
  if(ix<0)return{main:lines,key:{}};
  const key={};lines.slice(ix+1).join(' ').replace(/\|/g,' ').replace(/(\d{1,3})\s*[.):\-–=]?\s*\(?([A-E])\)?(?=\s|$|,|;)/gi,(m,n,l)=>{if(!(n in key))key[n]=l.toUpperCase();return m});
  return{main:lines.slice(0,ix),key}}
function prepPaper1(text){
  let{main,key}=splitKey(text),out=[];
  main=main.map(l=>l.replace(/^\(([A-E])\)\s*/,'$1. ').replace(/^- (?=[A-E][.)]\s)/,'').replace(/^- (?=\d{1,3}[.)]\s)/,''));
  main.forEach(l=>{if(/^A[.)]\s/.test(l.trim())&&/\sB[.)]\s/.test(l)){l.split(/\s+(?=[B-E][.)]\s)/).forEach(x=>out.push(x))}else out.push(l)});
  const has=Object.keys(key).length;if(!has)return out.join('\n');
  const res=[];let qn=null,seen=false;const close=()=>{if(qn!=null&&!seen&&key[qn])res.push('Answer: '+key[qn])};
  out.forEach(l=>{const m=l.trim().match(/^(\d{1,3})[.)]\s+\S/);if(m){close();qn=m[1];seen=false}else if(/^(answer|ans)\s*[:=]/i.test(l.trim()))seen=true;res.push(l)});close();
  return res.join('\n')}
/* ---- long scripts: pages are fetched and drawn only when they come into view ---- */
function lazyPages(host,n,getPage,anno,mk){/* mk(box,i,data) draws one page */
  host.innerHTML=Array.from({length:n},(_,i)=>`<div class="pgbox lz" data-i="${i}" style="min-height:240px"><div class="meta" style="margin-top:10px"><b>Page ${i+1} of ${n}</b></div></div>`).join('');
  const go=async el=>{if(el.dataset.done)return;el.dataset.done='1';const i=+el.dataset.i,d=await getPage(i);if(!d){el.insertAdjacentHTML('beforeend','<p class="hint">This page could not be loaded. Check your internet and open the script again.</p>');return}el.style.minHeight='';mk(el,i,d)};
  if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);go(e.target)}}),{rootMargin:'900px'});host.querySelectorAll('.lz').forEach(el=>io.observe(el))}else host.querySelectorAll('.lz').forEach(go)}
/* ---- learner: download / print the marked script ---- */
async function scriptHtml(A,sub,scheme,pages){
  const qm=sub.qm||{},qf=sub.qf||{},ans=sub.ans||{},marked=sub.status==='marked',nl=t=>esc(t||'').replace(/\n/g,'<br>');
  const body=(A.blocks.length?A.blocks.map(b=>b.k==='sec'?`<h2>${esc(b.label)}${b.text?' · '+esc(b.text):''}</h2>${b.intro?`<p class="i">${esc(b.intro)}</p>`:''}`:b.k==='t'?`<div>${rich(b.text)}</div>`:`<div class="q"><div><b>${esc(b.label)}</b> ${rich(b.text)}${b.marks?` <span class="m">[${b.marks} mark${b.marks===1?'':'s'}]</span>`:''}</div><div class="a"><span class="l">Your answer</span>${ans[b.id]?nl(ans[b.id]):'<i>(nothing typed)</i>'}</div>${marked&&b.id in qm?`<div class="r">Mark: <b>${qm[b.id]}/${b.marks}</b>${qf[b.id]?' · '+esc(qf[b.id]):''}</div>`:(marked&&qf[b.id]?`<div class="r">${esc(qf[b.id])}</div>`:'')}${b.id in (scheme||{})?`<div class="s"><span class="l">Model answer</span>${rich(scheme[b.id])}</div>`:''}</div>`).join(''):(ans.all?`<div class="a">${nl(ans.all)}</div>`:''));
  const photos=pages.length?`<h2>Photos of my written work</h2>${pages.map((d,i)=>`<img class="ph" src="${d}" alt="Page ${i+1}">`).join('')}`:(sub.cleared?'<p class="i">The photos of this work were removed by the teacher to save space.</p>':'');
  const d=document.createElement('div');d.innerHTML=body;
  for(const im of d.querySelectorAll('img[data-pic]')){const id=im.dataset.pic;if(!PIC.has(id))PIC.set(id,api('imgGet',{id}).then(r=>r.ok?r.d:''));const u=await PIC.get(id);if(u)im.src=u;else im.remove()}
  const who=S.fullName||S.username,css='body{font:16px/1.5 Arial,sans-serif;max-width:800px;margin:20px auto;padding:0 14px;color:#222}h1{font-size:24px;margin:0}h2{margin:24px 0 4px;color:#006b3f}.q{margin:14px 0;padding-bottom:10px;border-bottom:1px dashed #bbb}.a{background:#f4f4f4;border-radius:8px;padding:8px 10px;margin:6px 0}.l{display:block;font-size:12px;color:#666;text-transform:uppercase}.r{background:#fff3cd;border-radius:8px;padding:6px 10px;margin:6px 0}.s{background:#e7f6ec;border-radius:8px;padding:6px 10px;margin:6px 0}.m{color:#666;font-size:13px}.i{color:#666}.ph{max-width:100%;margin:8px 0;border:1px solid #ccc}.top{border:2px solid #006b3f;border-radius:12px;padding:10px 14px;margin:12px 0}img{max-width:100%}';
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(A.title)} · ${esc(who)}</title><style>${css}</style></head><body><h1>${esc(A.title)}</h1><div>${esc(subj(A.subject).title)} · ${esc(who)} · ${new Date().toLocaleDateString()}</div>${marked?`<div class="top"><b>Mark: ${sub.score} / ${A.max}</b>${sub.feedback?`<div>${nl(sub.feedback)}</div>`:''}</div>`:'<div class="top">Handed in. Not marked yet.</div>'}${d.innerHTML}${photos}<p class="i">Saved from ${esc(APP_NAME)}.</p></body></html>`}
/* ---- learner: homework and papers ---- */
const GA_KEYS=['ɛ','ɔ','ŋ','Ɛ','Ɔ','Ŋ'];
async function assignments(){
  window.scrollTo(0,0);stopSpeak();
  app.innerHTML=`<header class="hero"><div class="wrap"><h1>📬 My homework</h1><p class="lede">Answer on the screen, or do the work on paper and upload clear photos. Your teacher will mark it and send feedback.</p></div></header><main class="wrap" id="al"><p>Loading…</p></main>${nav('asg')}`;wireNav();
  const [r,nt]=await Promise.all([api('asgList'),loadNotice()]),al=$('#al');if(!al)return;if(!r.ok){al.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}
  const L=r.assignments.filter(a=>a.type!=='paper'),fresh=new Set(nt.hw.map(h=>h.id));
  if(fresh.size){api('noticeSeen',{kind:'hw',ids:[...fresh]}).then(()=>{nt.hw=[];nt.homework=nt.marks.hw||0;S.asgUnseen=nt.homework;const d=document.querySelector('[data-go="asg"] .dot');if(d){nt.homework?d.textContent=nt.homework:d.remove()}})}
  al.innerHTML=L.length?`<div class="lessons">${L.map(a=>`<button class="lesson ${a.sub&&a.sub.status==='marked'?'read':''}" data-a="${a.id}"><span class="lno">${subj(a.subject).mas}</span><span><b>${esc(a.title)}</b><small>${esc(subj(a.subject).title)} · out of ${a.max}${a.minutes?' · '+a.minutes+' min':''}${a.due?' · due '+dueTxt(a.due):''}</small>${asgChip(a.sub)}${(fresh.has(a.id)||(a.sub&&a.sub.status==='marked'&&!a.sub.seen))?' <span class="tag new">New</span>':''}</span></button>`).join('')}</div>`:`<div class="panel soon"><div style="font-size:42px">🌤️</div><h3>No homework yet</h3><p class="hint">When your teacher sets some, it will show up here.</p></div>`;
  al.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>asgOpen(L.find(a=>a.id===b.dataset.a),assignments))}
async function asgOpen(a,back){
  window.scrollTo(0,0);stopSpeak();back=back||(a.type==='paper'?examHub:assignments);
  const r=await api('asgGet',{aid:a.id});if(!r.ok)return toast(r.error);
  const A=r.assignment,blocks=A.blocks,timed=A.minutes>0,qs=blocks.filter(b=>b.k==='q'),mode=A.mode||'both',scheme=r.scheme||{};let sub=r.sub,pages=[],annoP=null;
  const marked=()=>sub&&sub.status==='marked',locked=()=>A.closed||marked()||(timed&&sub&&sub.status==='submitted'),dk='bpz_d_'+S.username+'_'+A.id;let lockedOut=!!r.expired;
  let ans={...(sub?sub.ans:{})};if(!marked()){try{const d=JSON.parse(lsGet(dk)||'null');if(d&&d.ans)ans={...ans,...d.ans}}catch(e){}}
  const isGa=A.subject==='ga',draft=()=>{if(!locked())lsSet(dk,JSON.stringify({ans}))};
  /* timed papers: start screen */
  let timerId=null;
  const hdr=`<header class="hero"><div class="wrap"><div class="topbar"><button class="btn sm" id="back">← ${A.type==='paper'?'Exams':'Homework'}</button>${timed&&!locked()&&!sub&&!r.expired?'<span class="timer" id="tm">⏱</span>':''}</div><h1>${subj(A.subject).mas} ${esc(A.title)}</h1><p class="lede">${esc(subj(A.subject).title)} · out of ${A.max}${A.minutes?' · '+A.minutes+' minutes':''}${A.due?' · due '+dueTxt(A.due):''}</p></div></header>`;
  if(timed&&!locked()&&!sub&&!r.started&&!r.expired){
    app.innerHTML=`${hdr}<main class="wrap"><div class="panel"><h3>Before you start</h3>${A.instructions?`<div class="rich">${rich(A.instructions)}</div>`:''}<p>${A.nq?`This has <b>${A.nq} question${A.nq===1?'':'s'}</b>${A.max?` and is marked out of <b>${A.max}</b>`:''}. `:''}You have <b>${A.minutes} minutes</b>. <b>The clock starts as soon as you press Start</b> and the questions only appear then. When time is up the questions are locked until you hand in your work. After you hand in, you can read the questions and your answers again to check and correct.</p><p class="hint">Make sure you are ready and will not be interrupted.</p><div class="actions"><button class="btn primary" id="go">▶ Start now</button><button class="btn" id="no">Not yet</button></div></div></main>${nav(A.type==='paper'?'exam':'asg')}`;wireNav();$('#back').onclick=back;$('#no').onclick=back;
    $('#go').onclick=async()=>{$('#go').disabled=true;const x=await api('asgStart',{aid:A.id});if(!x.ok){toast(x.error);return back()}asgOpen(a,back)};return}
  const q2=b=>{const mk=b.marks>0?` <span class="mk">[${b.marks} mark${b.marks===1?'':'s'}]</span>`:'',qm=marked()&&sub.qm&&b.id in sub.qm?`<div class="qres ${sub.qm[b.id]>=b.marks?'full':''}">${sub.qm[b.id]}/${b.marks}${sub.qf&&sub.qf[b.id]?' · '+esc(sub.qf[b.id]):''}</div>`:(marked()&&sub.qf&&sub.qf[b.id]?`<div class="qres">${esc(sub.qf[b.id])}</div>`:'');
    return `<div class="pq"><div class="rich"><b>${esc(b.label)}</b> ${rich(b.text)}${mk}</div>${mode==='photo'?'':`<textarea class="qa" data-q="${esc(b.id)}" rows="${Math.min(14,Math.max(3,b.lines||4))}" maxlength="8000" ${locked()?'readonly':''} placeholder="Write your answer here" aria-label="Answer to ${esc(b.label)}">${esc(ans[b.id]||'')}</textarea>`}${qm}${b.id in scheme?`<details class="ms"><summary>Model answer</summary><div class="rich">${rich(scheme[b.id])}</div></details>`:''}</div>`};
  const bodyHtml=blocks.map(b=>b.k==='sec'?`<h2 class="psec">${esc(b.label)}${b.text?' · '+esc(b.text):''}</h2>${b.intro?`<p class="hint">${esc(b.intro)}</p>`:''}`:b.k==='t'?`<div class="rich">${rich(b.text)}</div>`:q2(b)).join('')||(mode==='photo'?'':`<div class="pq"><textarea class="qa" data-q="all" rows="12" maxlength="8000" ${locked()?'readonly':''} placeholder="Write your answer here">${esc(ans.all||'')}</textarea></div>`);
  app.innerHTML=`${hdr}<main class="wrap">${A.instructions?`<div class="panel"><h3>What to do</h3><div class="rich">${rich(A.instructions)}</div></div>`:''}<div class="panel" id="stat"></div>
  ${isGa&&!locked()&&mode!=='photo'?`<div class="kbd" role="group" aria-label="Ga letters">${GA_KEYS.map(k=>`<button type="button" class="key" data-k="${k}">${k}</button>`).join('')}</div>`:''}
  <div class="panel paper">${bodyHtml}</div>${mode==='typed'?'':'<div class="panel" id="up"></div>'}
  ${locked()?'':`<div class="panel"><div class="actions"><button class="btn good" id="send">⬆ Hand in</button></div><div id="sm"></div></div>`}</main>${nav(A.type==='paper'?'exam':'asg')}`;wireNav();$('#back').onclick=()=>{clearInterval(timerId);back()};
  const stat=$('#stat'),paintStatus=()=>{if(marked())stat.innerHTML=`<h3>Your mark</h3><div class="markbox"><div class="big">${sub.score}<small>/${A.max}</small></div><div><b>Teacher's feedback</b><div class="rich">${sub.feedback?rich(sub.feedback):'<p class="hint">No written feedback.</p>'}</div></div></div>`;
    else if(sub&&sub.status==='returned')stat.innerHTML=`<h3>Your teacher asked you to try again</h3><div class="rich">${rich(sub.feedback||'Please look at your work again and hand it in once more.')}</div>`;
    else if(sub)stat.innerHTML=timed?`<h3>Handed in ✓</h3><p class="hint">Your answers are locked now. Read your questions and answers again below to check your work and learn from any mistakes. Your teacher will mark it soon.</p>`:`<h3>Handed in ✓</h3><p class="hint">Your teacher will mark it soon. You can change your answers until it is marked.</p>`;
    else if(lockedOut)stat.innerHTML=`<h3>⏰ Time is up</h3><p><b>The questions are locked.</b> Add photos of your written work if you need to, then press <b>Hand in</b>. After that you can read the questions and your answers again.</p>`;else stat.innerHTML=`<h3>Not handed in yet</h3>${A.closed?'<p class="hint">This is closed.</p>':'<p class="hint">Your answers are saved on this device while you work.</p>'}`};paintStatus();
  let lastTa=null;app.querySelectorAll('.qa').forEach(t=>{t.onfocus=()=>{lastTa=t};t.oninput=()=>{ans[t.dataset.q]=t.value;draft()}});
  app.querySelectorAll('[data-k]').forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>{const t=lastTa||app.querySelector('.qa');if(!t)return;const s=t.selectionStart??t.value.length,e=t.selectionEnd??s;t.value=t.value.slice(0,s)+b.dataset.k+t.value.slice(e);t.focus();t.selectionStart=t.selectionEnd=s+1;ans[t.dataset.q]=t.value;draft()}});
  let extra=[];const MAXP=40;
  const up=$('#up'),thumbs=(list,rm)=>list.length?`<div class="thumbs">${list.map((d,i)=>`<figure><img src="${d}" alt="Page ${i+1}"><figcaption>Page ${i+1} <button class="link" data-${rm}="${i}">Remove</button></figcaption></figure>`).join('')}</div>`:'';
  const picker=(id,label)=>`<div class="actions"><label class="btn primary" style="cursor:pointer">${label}<input type="file" id="${id}" accept="image/*,.pdf,application/pdf" multiple hidden></label></div>`;
  const readFiles=async(inp,list,room,um)=>{um.innerHTML='<div class="msg okm">Getting your pages ready…</div>';try{const add=await filesToPages([...inp.files],room-list.length);if(!add.length)throw new Error('No more pages can be added.');um.innerHTML='';return add}catch(e){um.innerHTML=`<div class="msg err">${esc(e.message||'Could not read that file.')}</div>`;return[]}};
  const paintUp=()=>{if(!up)return;
    if(!sub){up.innerHTML=`<h3>${mode==='photo'?'Photos of your work':'Photos of written work (optional)'}</h3><p class="hint">You can add up to ${MAXP} pages. Take clear photos in good light, with the whole page in view. You can also choose a PDF.</p>${thumbs(pages,'rm')}${picker('pf','📷 Take or choose photos')}<div id="um"></div>${pages.length?`<p class="meta">${pages.length} page${pages.length===1?'':'s'} ready to send</p>`:''}`;
      up.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{pages.splice(+b.dataset.rm,1);paintUp()});$('#pf').onchange=async()=>{const add=await readFiles($('#pf'),pages,MAXP,$('#um'));if(add.length){pages=pages.concat(add);paintUp()}};return}
    const n=sub.pages||0,canAdd=!A.closed&&sub.status!=='returned'||(!A.closed&&sub.status==='returned');
    up.innerHTML=`${n?`<h3>Your photos (${n} page${n===1?'':'s'})${annoP?' with your teacher\'s marks':''}</h3><div id="sp"></div>`:(sub.cleared?'<p class="hint">Your photos were removed by your teacher to save space.</p>':'')}${canAdd&&mode!=='typed'?`<div class="panel" style="margin-top:12px"><h3>➕ Add more pages</h3><p class="hint">Forgot a page? Add more. ${marked()?'Pages you add are shown to your teacher as new. ':''}You can have up to ${MAXP} pages in total.</p>${thumbs(extra,'rx')}${picker('pf2','📷 Take or choose more pages')}<div id="um2"></div>${extra.length?`<div class="actions"><button class="btn good" id="sendx">⬆ Send ${extra.length} more page${extra.length===1?'':'s'}</button></div>`:''}</div>`:''}`;
    if(n)lazyPages($('#sp'),n,async i=>{const x=await api('asgPages',{aid:A.id,i});return x&&x.ok?x.d:''},annoP,(el,i,d)=>pageView(el,d,(annoP&&annoP[i])||[],{edit:false,alt:'Page '+(i+1)}));
    up.querySelectorAll('[data-rx]').forEach(b=>b.onclick=()=>{extra.splice(+b.dataset.rx,1);paintUp()});const p2=$('#pf2');if(p2)p2.onchange=async()=>{const add=await readFiles(p2,extra,Math.max(0,MAXP-n),$('#um2'));if(add.length){extra=extra.concat(add);paintUp()}};
    const sx=$('#sendx');if(sx)sx.onclick=async()=>{sx.disabled=true;const um=$('#um2');let q=false;for(let i=0;i<extra.length;i+=4){um.innerHTML=`<div class="msg okm">Sending pages ${i+1} to ${Math.min(i+4,extra.length)} of ${extra.length}…</div>`;const x=await api('asgAddPages',{aid:A.id,pages:extra.slice(i,i+4)});if(!x.ok){um.innerHTML=`<div class="msg err">${esc(x.error)}${i?' The first '+i+' page'+(i===1?' was':'s were')+' sent. Add the rest again.':''}</div>`;if(i){extra=extra.slice(i)}sx.disabled=false;return}if(x.queued)q=true}
      toast(q?'Saved on this device. The pages will be sent when the internet is back.':'Pages added. Your teacher will see them.',5000);extra=[];if(q)return back();asgOpen(a,back)}};
  if(sub&&sub.pages){const x=await api('asgPages',{aid:A.id});if(x.ok)annoP=x.anno||null}paintUp();
  if(sub&&sub.status!=='returned'){const box=document.createElement('div');box.className='panel';box.innerHTML=`<h3>📥 Keep a copy of your script</h3><p class="hint">${sub.cleared?'Your photos were removed to save space, but your answers and marks are still here. ':''}Download your script to keep it${marked()?' with your marks and comments':''}. ${marked()?'Your teacher may clear the photos later, so download it now.':''}</p><div class="actions"><button class="btn primary" id="dlh">⬇ Download my script</button><button class="btn" id="dlp">🖨 Print / save as PDF</button></div><div id="dlm"></div>`;const pn=app.querySelector('.paper');if(pn)pn.after(box);else $('#stat').after(box);
    const build=async()=>{$('#dlm').innerHTML='<div class="msg okm">Preparing…</div>';const pg2=[],tot=sub.pages||0;for(let i=0;i<tot;i++){$('#dlm').innerHTML=`<div class="msg okm">Preparing page ${i+1} of ${tot}…</div>`;const x=await api('asgPages',{aid:A.id,i});if(!x.ok||!x.d)continue;pg2.push(annoP&&annoP[i]&&annoP[i].length?await annotatedUrl(x.d,annoP[i]):x.d)}const h=await scriptHtml(A,sub,scheme,pg2);$('#dlm').innerHTML='';if(marked())api('asgDl',{aid:A.id});return h};
    $('#dlh').onclick=async()=>{const h=await build(),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([h],{type:'text/html'}));a.download=(A.title+' - '+(S.fullName||S.username)).replace(/[^A-Za-z0-9 _.-]+/g,'').trim().replace(/\s+/g,'-')+'.html';document.body.appendChild(a);a.click();a.remove()};
    $('#dlp').onclick=async()=>{const h=await build(),f=document.createElement('iframe');f.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.appendChild(f);f.srcdoc=h;f.onload=()=>{setTimeout(()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000)},400)}}}
  let busy=false;const lockOut=()=>{if(lockedOut||locked())return;lockedOut=true;clearInterval(timerId);app.querySelectorAll('.qa').forEach(t=>{ans[t.dataset.q]=t.value});draft();const pp=app.querySelector('.paper');if(pp)pp.style.display='none';const kb=app.querySelector('.kbd');if(kb)kb.style.display='none';const tm0=$('#tm');if(tm0){tm0.textContent='⏱ 0:00';tm0.classList.add('low')}paintStatus();window.scrollTo(0,0);toast('Time is up! The questions are locked. Hand in your work.',6000)};
  const submit=async(auto)=>{if(busy)return;busy=true;clearInterval(timerId);const b=$('#send'),say=m=>{const e=$('#sm');if(e)e.innerHTML=m};if(b){b.disabled=true;b.textContent='Sending…'}
    app.querySelectorAll('.qa').forEach(t=>{ans[t.dataset.q]=t.value});
    const fail=m=>{busy=false;say(`<div class="msg err">${esc(m)}</div>`);if(b){b.disabled=false;b.textContent='⬆ Hand in'}if(auto)toast(m,6000)};
    let queued=false;const keep=!!(sub&&sub.pages>0);
    let x=await api('asgSubmit',{aid:A.id,ans,pages:keep?[]:pages.slice(0,4),keep});if(!x.ok)return fail(x.error);if(x.queued)queued=true;
    const rest=keep?pages:pages.slice(4);
    for(let i=0;i<rest.length;i+=4){say(`<div class="msg okm">Sending pages ${(keep?0:4)+i+1} to ${(keep?0:4)+Math.min(i+4,rest.length)} of ${(keep?0:4)+rest.length}…</div>`);x=await api('asgAddPages',{aid:A.id,pages:rest.slice(i,i+4)});if(!x.ok)return fail('Your answers were handed in, but some pages did not upload: '+x.error+' Open the work again and add the missing pages.');if(x.queued)queued=true}
    busy=false;lsSet(dk,null);confetti();
    if(queued){toast('Saved on this device. It will be handed in automatically when the internet is back.',7000);return back()}
    toast('Handed in! Your teacher will mark it.',5000);S.nt&&(S.nt.p2=S.nt.p2.filter(p=>p.id!==A.id));asgOpen(a,back)};
  const sb=$('#send');if(sb)sb.onclick=()=>{if(!lockedOut&&!Object.values(ans).some(v=>String(v).trim())&&!pages.length&&!(sub&&sub.pages))return $('#sm').innerHTML='<div class="msg err">Write at least one answer or add a photo first.</div>';submit(false)};
  const tm=$('#tm');if(tm&&r.started&&!lockedOut){const end=Date.now()+(r.left||0)*1000,tick=()=>{const left=Math.max(0,Math.round((end-Date.now())/1000));tm.textContent='⏱ '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');tm.classList.toggle('low',left<=300);if(left<=0){clearInterval(timerId);lockOut()}};tick();timerId=setInterval(tick,1000)}
  if(lockedOut){const pp=app.querySelector('.paper');if(pp)pp.style.display='none';const kb=app.querySelector('.kbd');if(kb)kb.style.display='none'}
  if(marked()&&!sub.seen){api('asgSeen',{aid:A.id});sub.seen=true;if(S.nt){const k=A.type==='paper'?'p':'hw';S.nt.marks[k]=Math.max(0,(S.nt.marks[k]||0)-1);S.nt.homework=S.nt.hw.length+(S.nt.marks.hw||0);S.nt.exams=S.nt.p1.length+S.nt.p2.length+(S.nt.marks.p||0)}}}
/* ---- learner: exams (Paper 1 questions and Paper 2 written papers) ---- */
async function examHub(){
  window.scrollTo(0,0);stopSpeak();
  app.innerHTML=`<header class="hero" style="--brand:#0ea5e9;--brand2:#6366f1">${deco('home',1)}<div class="wrap"><div class="herorow"><div class="mascot" aria-hidden="true">📝</div><div><h1>Exams</h1><p class="lede">${lvlName(S.level)} · exam papers to try</p></div></div></div></header><main class="wrap" id="xh"><p>Loading…</p></main>${nav('exam')}`;wireNav();
  const [r,pr,nt]=await Promise.all([api('examList'),api('asgList'),loadNotice()]),xh=$('#xh');if(!xh)return;
  const ps=r.ok?r.papers.filter(p=>p.level===S.level):[],P2=(pr.ok?pr.assignments:[]).filter(a=>a.type==='paper'&&(!a.level||a.level===S.level||S.year==='b9'));
  const newKeys=new Set([...nt.p1.map(x=>x.key),...nt.p2.map(x=>'p:'+x.id)]);
  if(newKeys.size)api('noticeSeen',{kind:'exam',ids:[...newKeys]}).then(()=>{nt.p1=[];nt.p2=[];nt.exams=nt.marks.p||0;const d=document.querySelector('[data-go="exam"] .dot');if(d){nt.exams?d.textContent=nt.exams:d.remove()}});
  const by=new Map();ps.forEach(p=>{if(!by.has(p.subject))by.set(p.subject,new Map());const m=by.get(p.subject),o=m.get(p.paper)||{n:0,mins:0};o.n+=p.n;o.mins=Math.max(o.mins,p.mins||0);m.set(p.paper,o)});
  const subs=SUBJ.filter(s=>by.has(s.id)||P2.some(a=>a.subject===s.id));
  xh.innerHTML=levelPills()+(subs.length?subs.map(s=>{const m=by.get(s.id)||new Map(),p2=P2.filter(a=>a.subject===s.id),tot=[...m.values()].reduce((a,b)=>a+b.n,0);
    return `<div class="panel"><h3>${s.mas} ${s.title}</h3>
    ${m.size?`<h4 class="ph">Paper 1 · multiple choice</h4><div class="stack">${[...m.entries()].map(([p,o])=>`<div class="ucard"><div><b>${esc(p)}</b>${newKeys.has('e:'+s.id+'|'+S.level+'|'+p)?' <span class="tag new">New</span>':''}<div class="meta">${o.n} question${o.n===1?'':'s'}${o.mins?' · '+o.mins+' min':''}</div></div><div class="actions" style="margin:0"><button class="btn sm primary" data-t="${s.id}|${esc(p)}">Take this paper</button><button class="btn sm" data-x="${s.id}|${esc(p)}">Practise</button></div></div>`).join('')}</div>${m.size>1?`<div class="actions"><button class="btn sm" data-x="${s.id}|">Mixed practice (${tot} questions)</button></div>`:''}`:''}
    ${p2.length?`<h4 class="ph">Paper 2 · written</h4><div class="stack">${p2.map(a=>`<button class="lesson ${a.sub&&a.sub.status==='marked'?'read':''}" data-p="${a.id}"><span class="lno">${s.mas}</span><span><b>${esc(a.title)}</b><small>out of ${a.max}${a.minutes?' · '+a.minutes+' min':''}${a.due?' · due '+dueTxt(a.due):''}</small>${asgChip(a.sub)}${(newKeys.has('p:'+a.id)||(a.sub&&a.sub.status==='marked'&&!a.sub.seen))?' <span class="tag new">New</span>':''}</span></button>`).join('')}</div>`:''}</div>`}).join(''):`<div class="panel soon"><div style="font-size:54px">📝</div><h3>No exam papers yet</h3><p class="hint">When your teacher uploads exam papers, they will show up here.</p></div>`);
  wireLevel(examHub);xh.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const [sid,...pp]=b.dataset.x.split('|');examPractice(sid,pp.join('|'))});
  xh.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const [sid,...pp]=b.dataset.t.split('|');examPractice(sid,pp.join('|'),true)});
  xh.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>asgOpen(P2.find(a=>a.id===b.dataset.p),examHub))}

boot();
