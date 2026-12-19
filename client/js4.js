/* =============== textbook chapter importer (Word) =============== */
async function compressForUpload(src,maxPx=900,limit=420000){
  const w0=src.width||src.naturalWidth,h0=src.height||src.naturalHeight;
  for(const [mx,q] of [[maxPx,.8],[Math.round(maxPx*.8),.7],[640,.6],[480,.5]]){const sc=Math.min(1,mx/Math.max(w0,h0)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w0*sc));c.height=Math.max(1,Math.round(h0*sc));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0,c.width,c.height);const d=c.toDataURL('image/jpeg',q);if(d.length<=limit)return d}
  throw new Error('That picture is too detailed.')}
const loadImg=url=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('bad image'));i.src=url});
async function readBookDoc(file){
  await loadScript(LIBS.mammoth,()=>window.mammoth);
  const r=await window.mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()},{convertImage:window.mammoth.images.imgElement(im=>im.read('base64').then(b=>({src:'data:'+im.contentType+';base64,'+b})))});
  const doc=new DOMParser().parseFromString(r.value,'text/html'),images=[];let skipped=0;
  for(const im of [...doc.querySelectorAll('img')]){try{const src=im.getAttribute('src')||'';if(!/^data:image\/(png|jpeg|jpg|gif|webp)/.test(src))throw 0;const id='i'+Math.random().toString(36).slice(2,9)+images.length;images.push({id,d:await compressForUpload(await loadImg(src))});im.setAttribute('src','img:'+id)}catch(e){skipped++;im.remove()}}
  return{doc,images,skipped}}
function bookMarkup(doc){
  const out=[],clean=s=>s.replace(/[ \t ]+/g,' ').replace(/ ([,.;:!?])/g,'$1').trim();
  const inl=n=>{let s='';n.childNodes.forEach(c=>{if(c.nodeType===3)s+=c.nodeValue;else if(c.nodeType===1){const t=c.tagName.toLowerCase();if(t==='img')return;const i=inl(c);if(t==='strong'||t==='b')s+=i.trim()?'**'+i.trim()+'** ':'';else if(t==='sup')s+='^{'+i+'}';else if(t==='sub')s+='_{'+i+'}';else if(t==='br')s+=' ';else s+=i}});return s};
  const imgsIn=n=>[...n.querySelectorAll('img')].map(i=>'[[img:'+(i.getAttribute('src')||'').slice(4)+']]');
  const cellLines=c=>{const L=[];c.childNodes.forEach(x=>{if(x.nodeType!==1)return;const t=x.tagName.toLowerCase();if(t==='ul'||t==='ol')x.querySelectorAll(':scope>li').forEach(li=>{const z=clean(inl(li));if(z)L.push('- '+z)});else{const z=clean(inl(x));if(z)L.push(z)}});if(!L.length){const z=clean(inl(c));if(z)L.push(z)}return L};
  let noHead=false;
  const special=(lines)=>{const f=lines[0].replace(/\*\*/g,'').trim(),rest=lines.slice(1);
    if(/^what you will learn/i.test(f)){out.push('','> 🎯 **'+f+'**',...rest.map(x=>x.startsWith('- ')?x:'- '+x),'');return}
    if(/^[A-H]\.\s+\S/.test(f)){out.push('','@@SEC '+f.replace(/\s+/g,' '),'',...rest,'');return}
    if(/^diagram to insert/i.test(f)){out.push('','[[pic: '+(rest.join(' ').replace(/\*\*/g,'').trim()||'diagram')+']]','');return}
    if(/^activity\b/i.test(f)){out.push('','> 🧪 **'+f+'** '+rest.map(x=>x.replace(/^- /,'')).join(' '),'');return}
    if(/^chapter summary$/i.test(f)){out.push('','@@SUMMARY','');return}
    if(/^word bank$/i.test(f)){out.push('','@@WORDS','');return}
    if(/^(revision exercises|end of chapter assessment)$/i.test(f)){out.push('','@@QUESTIONS','');return}
    if(/^teacher answer key$/i.test(f)){out.push('','@@KEY','');return}
    out.push('','> '+lines.map(x=>x.replace(/^- /,'')).join(' '),'')};
  doc.body.childNodes.forEach(n=>{if(n.nodeType!==1)return;const t=n.tagName.toLowerCase();
    if(t==='table'){const rows=[...n.querySelectorAll('tr')];const imgs=imgsIn(n);
      if(rows.length===1&&rows[0].children.length===2){const A=cellLines(rows[0].children[0]),Bc=cellLines(rows[0].children[1]),f=A.join(' ').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
        if(/^lesson\b/i.test(f)&&Bc.length){noHead=false;out.push('','@@LESSON '+Bc.join(' ').replace(/\*\*/g,'').trim(),'');return}
        if(!Bc.length&&/^(explore|connect|show and share|try this|think about it|reflect)\b/i.test(f)){noHead=/show and share|try this/i.test(f);out.push('','@@MARK '+f.toLowerCase(),'');return}}
      if(rows.length===1&&rows[0].children.length===1){const L=cellLines(rows[0].children[0]);if(imgs.length)out.push('',...imgs,'');if(L.length)special(L);return}
      if(rows.length===1&&rows[0].children.length>=2){const cells=[...rows[0].children].map(c=>cellLines(c));if(cells.every(L=>L.length>=3)){if(imgs.length)out.push('',...imgs,'');cells.forEach(L=>{out.push('','**'+L[0].replace(/\*\*/g,'').replace(/[:;.]$/,'')+'**');L.slice(1).forEach(x=>out.push('- '+x.replace(/^- /,'')));out.push('')});return}}
      const g=rows.map(tr=>[...tr.children].map(c=>clean(cellLines(c).map(x=>x.replace(/^- /,'')).join('; ')).replace(/\|/g,'/')));
      if(imgs.length)out.push('',...imgs,'');out.push('');g.forEach((r,i)=>{out.push('| '+r.join(' | ')+' |');if(i===0)out.push('|'+r.map(()=>'---').join('|')+'|')});out.push('');return}
    if(/^h[1-6]$/.test(t)){const x=clean(inl(n).replace(/\*\*/g,''));if(x)out.push('','## '+x,'');return}
    if(t==='ul'||t==='ol'){let k=(parseInt(n.getAttribute('start'))||1)-1;out.push('');n.querySelectorAll(':scope>li').forEach(li=>{const x=clean(inl(li));if(x)out.push(t==='ul'?'- '+x:(++k)+'. '+x)});out.push('');return}
    if(t==='p'){const imgs=imgsIn(n),x=clean(inl(n));if(imgs.length)out.push('',...imgs,'');if(!x)return;
      const y=x.replace(/\*\*/g,'').trim();
      if(/^(end of chapter assessment|revision exercises)$/i.test(y)){noHead=true;out.push('','@@QUESTIONS','');return}if(/^teacher answer key$/i.test(y)){out.push('','@@KEY','');return}
      if(/^chapter summary$/i.test(y)){out.push('','@@SUMMARY','');return}if(/^(word bank|key terms)$/i.test(y)){out.push('','@@WORDS','');return}
      if(/^Part\s+\d+\b/i.test(y)){noHead=true;out.push('','## '+y,'');return}
      if(!noHead&&/^\d{1,2}\.\s+[A-Z]/.test(y)&&wc(y)<=11&&!/[.!?:;,]$/.test(y)&&!/\d{2,}/.test(y)){out.push('','## '+y.replace(/^\d+\.\s*/,''),'');return}
      if(/^sub ?strand/i.test(x.replace(/\*\*/g,''))){out.push('@@META '+x.replace(/\*\*/g,''));return}
      if(/^(basic\s*\d|strand\s*\d)/i.test(x.replace(/\*\*/g,''))&&wc(x)<12)return;
      out.push(x,'')}});
  return out.join('\n').replace(/\n{3,}/g,'\n\n')}
function segmentBook(lines){
  if(!lines.some(l=>l.startsWith('@@LESSON ')))return [{title:'',lines,tries:[],assess:[]}];
  const segs=[];let cur=null,mode='keep';
  for(const l of lines){
    if(l.startsWith('@@LESSON ')){cur={title:l.slice(9).trim(),lines:[],tries:[],assess:[]};segs.push(cur);mode='keep';continue}
    if(!cur)continue;
    if(l.startsWith('@@MARK ')){const m=l.slice(7);mode=/show and share/.test(m)?'skip':/try this/.test(m)?'try':/explore/.test(m)?'explore':'keep';continue}
    if(/^## Part\s+\d/i.test(l))mode='assess';
    if(mode==='assess'){cur.assess.push(l);continue}
    if(mode==='skip')continue;
    if(mode==='try'){const m=l.match(/^(\d{1,2})[.)]\s+(.*)$/);if(m){if(!/^(draw|sketch|make a (drawing|model))/i.test(m[2].trim()))cur.tries.push({t:'st',q:m[2].trim(),parts:[{q:'Write your answer.',m:2,a:'',ideas:[]}]})}else if(l.trim()&&cur.tries.length&&!/^(answer these|work through)/i.test(l))cur.tries[cur.tries.length-1].q+=' '+l.trim();continue}
    if(mode==='explore'&&/^(talk with|share your|discuss|compare your|draw your)/i.test(l.trim()))continue;
    cur.lines.push(l)}
  return segs}
const wc=s=>(String(s).replace(/\[\[img:[^\]]*\]\]/g,' ').match(/\S+/g)||[]).length;
function bookBlocks(lines){const blocks=[];let cur=[];const fl=()=>{if(cur.length)blocks.push({t:cur.join('\n')});cur=[]};
  for(const l of lines){if(!l.trim()){fl();continue}if(/^@@SEC /.test(l)){fl();blocks.push({sec:l.slice(6).replace(/^[A-H]\.\s*/,'')});continue}
    if(/^## /.test(l)&&cur.length){fl()}cur.push(l);if(/^## /.test(l))fl()}fl();return blocks}
function microLessons(blocks,topic){
  const out=[];let cur=null,sec='',n=0;const isH=b=>b.t&&/^## /.test(b.t)&&!b.t.includes('\n');
  const begin=()=>{cur={blocks:[],w:0,sec};out.push(cur)};
  for(const b of blocks){
    if(b.sec!==undefined){sec=b.sec;if(cur&&cur.w>=70)cur=null;continue}
    const bw=wc(b.t);
    if(cur&&cur.w>=100&&(isH(b)&&cur.w>=110||cur.w+bw>260)){const last=cur.blocks[cur.blocks.length-1];if(last&&isH(last)&&cur.blocks.length>1){cur.blocks.pop();cur.w-=wc(last.t);begin();cur.blocks.push(last);cur.w+=wc(last.t)}else begin()}
    if(!cur)begin();cur.blocks.push(b);cur.w+=bw}
  const res=[];for(const m of out.filter(m=>m.w>0)){const p=res[res.length-1];if(p&&m.w<80&&p.w+m.w<=330){p.blocks.push(...m.blocks);p.w+=m.w}else res.push(m)}return res}
function toPages(blocks){const pages=[];let pg=null;
  for(const b of blocks){const bw=wc(b.t),h=/^## /.test(b.t);if(!pg||(pg.w>=40&&(pg.w+bw>135||h&&b.t.split('\n').length===1))){pg={bl:[],w:0};pages.push(pg)}pg.bl.push(b.t);pg.w+=bw}
  return pages.map((p,i)=>{let t='',txt=p.bl.join('\n\n');const m=txt.match(/^##\s+(.+)\n+/);if(m){t=m[1].replace(/^\d+[.)]\s*/,'');txt=txt.slice(m[0].length)}const m2=txt.match(/^##\s+(.+)\n+/);if(m2&&m2[1].trim().toLowerCase()===t.trim().toLowerCase())txt=txt.slice(m2[0].length);return{title:t,body:txt.trim()}}).filter(p=>p.body||p.title)}
function bookQuestions(ql,kl){
  const keyMap={};{let on=false;for(const l of kl){if(/^## /.test(l)){on=/multiple/i.test(l)}else if(on||/multiple choice/i.test(l)){if(/multiple choice/i.test(l)){on=true;continue}let m,re=/(\d{1,2})\s*[:.)-]?\s*([A-E])\b/g;while((m=re.exec(l)))keyMap[+m[1]]=m[2]}}}
  const parts=[];for(const l of ql){const m=l.match(/^## Part\s+\d+\s*(.*)$/i);if(m)parts.push({name:m[1],lines:[]});else if(parts.length)parts[parts.length-1].lines.push(l)}
  const out=[],sk={tf:0,syn:0,mcqNoKey:0};
  const items=lines=>{const it=[];for(const l of lines){if(!l.trim()||/^answer\s*_*\s*$/i.test(l.trim()))continue;const m=l.replace(/\*\*/g,'').match(/^(\d{1,2})[.)]\s+(.*)$/);if(m)it.push({n:+m[1],t:m[2]});else if(it.length&&!/^(Choose|Answer each|Write |Work through|Read the|These questions)/i.test(l))it[it.length-1].t+=' '+l}return it};
  for(const p of parts){const nm=p.name.toLowerCase();
    if(/multiple/.test(nm)){let cur=null,bold=false;const qs=[];for(const l of p.lines){let m;
      if((m=l.match(/^\*\*(\d{1,2})[.)]\s+(.*?)\*\*$/))){cur={n:+m[1],q:m[2],o:[]};qs.push(cur);bold=true}
      else if(!bold&&(m=l.match(/^(\d{1,2})[.)]\s+(.*)$/))){cur={n:+m[1],q:m[2],o:[]};qs.push(cur)}
      else if(cur&&(m=l.match(/^([A-E])[.)]\s+(.*)$/)))cur.o.push(m[2]);
      else if(cur&&bold&&(m=l.match(/^\d[.)]\s+(.*)$/)))cur.o.push(m[1]);
      else if(cur&&l.trim()&&!/^(Choose|Answer)/i.test(l)){cur.o.length?cur.o[cur.o.length-1]+=' '+l:cur.q+=' '+l}}
      for(const q of qs){if(q.o.length<2)continue;const kk=keyMap[q.n],k=kk?'ABCDE'.indexOf(kk):-1;if(k<0||k>=q.o.length){sk.mcqNoKey++;out.push({t:'mcq',q:q.q.trim(),o:q.o.map(x=>x.trim()),c:-1,nokey:true,e:''});continue}out.push({t:'mcq',q:q.q.trim(),o:q.o.map(x=>x.trim()),c:k,e:''})}}
    else if(/true/.test(nm))sk.tf+=items(p.lines).length;
    else if(/synthesis/.test(nm))sk.syn+=items(p.lines).length;
    else{const it=items(p.lines);
      if(/extended/.test(nm)&&it.length>1)out.push({t:'st',q:it[0].t,parts:it.slice(1).map((x,i)=>({q:x.t,m:2,a:'',ideas:[]}))});
      else it.forEach(x=>out.push({t:'st',q:x.t,parts:[{q:'Write your answer.',m:2,a:'',ideas:[]}]}))}}
  return{questions:out,skipped:sk}}
async function bookToLessons(file,subject,level0){
  const{doc,images,skipped}=await readBookDoc(file),lines=bookMarkup(doc).split('\n');
  const fm=file.name.match(/B(\d)_(\d+\.\d+[a-z]?)_(.+)\.docx$/i),level=fm?('b'+fm[1]):level0;
  const meta=(lines.find(l=>l.startsWith('@@META '))||'').slice(7).replace(/^sub ?strand\s*/i,'').replace(/\s+/g,' ').trim();
  const topic=fm?fm[2]+' '+fm[3].replace(/_/g,' '):(meta||file.name.replace(/\.[^.]+$/,''));
  const body=lines.filter(l=>!l.startsWith('@@META '));
  const at=k=>body.findIndex(l=>l===k),iS=at('@@SUMMARY'),iW=at('@@WORDS'),iQ=at('@@QUESTIONS'),iK=at('@@KEY');
  const ends=[iS,iW,iQ,iK].filter(x=>x>=0).sort((a,b)=>a-b);const end=ends.length?ends[0]:body.length;
  const seg=(i)=>{if(i<0)return[];const nx=[iS,iW,iQ,iK].filter(x=>x>i).sort((a,b)=>a-b)[0];return body.slice(i+1,nx===undefined?body.length:nx)};
  const lessons=[],E=EM;let order=0;const mk=(title,emoji,pages)=>{order++;lessons.push({subject,level,topic,kind:'learn',title:title.slice(0,100),emoji,order,status:'draft',pages,questions:[],source:file.name})};
  const segsB=segmentBook(body.slice(0,end));let first=true;
  for(const sg of segsB){const ml=microLessons(bookBlocks(sg.lines),topic),made=[];
    ml.forEach((m,i)=>{const pages=toPages(m.blocks);if(!pages.length)return;let title=(m.blocks.find(b=>/^## /.test(b.t))||{}).t;title=title?title.split('\n')[0].replace(/^##\s*/,'').replace(/^\d+[.)]\s*/,''):(sg.title?(made.length?sg.title+' (part '+(made.length+1)+')':sg.title):(m.sec||topic));
      if(first&&i===0&&!sg.title&&!/^## /.test(m.blocks[0].t)&&/🎯/.test(m.blocks[0].t))title='Get ready! What you will learn';first=false;mk(title,E[order%E.length],pages);made.push(lessons[lessons.length-1])});
    if(sg.assess&&sg.assess.length&&made.length){const qa=bookQuestions(sg.assess,[]);made[made.length-1].questions.push(...qa.questions);made[made.length-1].segId=segsB.indexOf(sg)}
    if(sg.tries.length&&made.length)made[made.length-1].questions.push(...sg.tries)
    made.forEach(m=>m.segId=segsB.indexOf(sg))}
  const rec=bookBlocks(seg(iS));if(rec.length){const pages=toPages(rec);pages.length&&mk('Quick recap','⭐',pages)}
  const wd=bookBlocks(seg(iW));if(wd.length){const pages=toPages(wd);pages.length&&mk('Word bank','📚',pages)}
  const q=bookQuestions(seg(iQ),seg(iK));
  if(q.questions.length)lessons.push({subject,level,topic,kind:'test',title:'Topic test',emoji:'🏆',order:900,status:'draft',pages:[],questions:q.questions,source:file.name});
  // keep only images that are actually used
  const used=new Set();lessons.forEach(l=>l.pages.forEach(p=>(p.body.match(/\[\[img:([a-z0-9]+)/gi)||[]).forEach(x=>used.add(x.slice(6)))));
  return{topic,level,lessons,images:images.filter(i=>used.has(i.id)),skippedPics:skipped,skippedQs:q.skipped}}
function bookPanelHtml(){return `<div class="panel"><h3>📖 Import a textbook chapter (Word)</h3><p class="hint">Best for your chapter books. Each file becomes a topic: short mini-lessons (a few cards each), the pictures, a recap, a word bank, and a topic test drafted from the end-of-chapter questions. True/false and creative "design a poster" tasks are left out. Everything is saved as <b>drafts</b>. You add the key ideas and key words to the structured questions, then publish.</p>
  <div class="two"><label class="f">Subject<select id="bs">${SUBJ.map(s=>`<option value="${s.id}">${s.title}</option>`).join('')}</select></label><label class="f">Class (used if the file name has no B7, B8 or B9)<select id="bl">${LVL.map(l=>`<option value="${l[0]}">${l[1]}</option>`).join('')}</select></label></div>
  <label class="f">Word files (.docx), one or many<input type="file" id="bf" accept=".docx" multiple></label><div class="actions"><button class="btn primary" id="bb">Import chapter(s)</button></div><div id="bm"></div></div>`}
function bookPanelWire(ap,again){
  $('#bb').onclick=async()=>{const fs=[...$('#bf').files],bm=$('#bm');if(!fs.length)return bm.innerHTML='<div class="msg err">Choose at least one .docx file.</div>';$('#bb').disabled=true;const rep=[];
    for(let i=0;i<fs.length;i++){const f=fs[i];bm.innerHTML=`<div class="msg okm">Reading ${esc(f.name)} (${i+1} of ${fs.length})…</div>`;
      try{const r=await bookToLessons(f,$('#bs').value,$('#bl').value);let up=0,bad=[];
        for(const im of r.images){const x=await api('imgSave',im);if(x.ok)up++;else bad.push(x.error)}
        let ok=0;for(const L of r.lessons){const x=await api('lessonSave',L);if(x.ok)ok++;else bad.push(L.title+': '+x.error)}
        rep.push(`<b>${esc(r.topic)}</b> (${lvlName(r.level)}): ${ok} lessons saved as drafts, ${up} pictures${r.skippedPics?`, ${r.skippedPics} pictures could not be used`:''}. Left out: ${r.skippedQs.tf} true/false, ${r.skippedQs.syn} creative tasks${r.skippedQs.mcqNoKey?`, ${r.skippedQs.mcqNoKey} multiple-choice with no answer key`:''}.${bad.length?'<br>Problems: '+bad.map(esc).join('<br>'):''}`)}
      catch(e){rep.push(`<b>${esc(f.name)}</b>: could not be read (${esc(e.message||'error')})`)}}
    bm.innerHTML=`<div class="msg okm">${rep.join('<br><br>')}</div><div class="actions"><button class="btn primary" id="bd">Show my lessons</button></div>`;$('#bd').onclick=again;$('#bb').disabled=false}}
/* ---- upload prepared questions: filed by class, subject and strand/topic ---- */
const QTEMPLATE=`Class: JHS 2
Subject: Integrated Science
Strand: 4.2 Electricity and Electronics

1. Which part of a circuit stores electrical charge for a short time?
A. Resistor
B. Capacitor
C. Diode
D. Switch
Answer: B
Explain: A capacitor stores electrical charge temporarily.

Structured: A farmer uses a solar panel to charge a phone.
(a) Name the energy change in the solar panel. [2]
Answer: Light energy changes to electrical energy
Ideas: light energy = light, sun, solar | changes to electrical = electrical, electricity
(b) State one advantage of solar power. [1]
Answer: It is renewable; it does not pollute

Class: JHS 3
Subject: Mathematics
Strand: 1.1 Number

1. What is 3 + 4?
A. 5
B. 6
C. 7
D. 8
Answer: C
`;
const QLV=t=>{t=String(t);let m=t.match(/jhs\s*([123])/i);if(m)return 'b'+(6+ +m[1]);m=t.match(/([789])/);return m?'b'+m[1]:null};
const QSB=t=>{t=String(t).toLowerCase();return /sci/.test(t)?'sci':/math/.test(t)?'math':/\bga\b|ghanaian/.test(t)?'ga':/comput|ict/.test(t)?'comp':null};
function qTopicFor(text,level,subject){text=String(text||'').trim();const have=[...new Set((S.lessons||[]).filter(l=>l.level===level&&l.subject===subject&&l.topic).map(l=>l.topic))];
  const m=text.match(/^(\d+\.\d+[a-z]?)(?=\s|$)/i);if(m){const f=have.find(t=>t.toLowerCase().startsWith(m[1].toLowerCase())&&/^(\s|$)/.test(t.slice(m[1].length)));if(f)return f}
  const f=have.find(t=>t.toLowerCase()===text.toLowerCase());return f||text}
function parseQUpload(text,def){
  const lines=String(text||'').replace(/\r/g,'').split('\n'),cur={level:def.level,subject:def.subject,topic:def.topic},buf=[],groups=[];
  const push=()=>{if(buf.join('').trim()){const pq=parseQs(buf.join('\n'));groups.push({level:cur.level,subject:cur.subject,topic:cur.topic,qs:pq.qs,warn:pq.warn})}buf.length=0};
  for(const raw of lines){const l=raw.trim();let m;
    if((m=l.match(/^(?:class|level|year)\s*[:=]\s*(.+)$/i))){push();cur.level=QLV(m[1])||cur.level;continue}
    if((m=l.match(/^subject\s*[:=]\s*(.+)$/i))){push();cur.subject=QSB(m[1])||cur.subject;continue}
    if((m=l.match(/^(?:strand|sub-?strand|topic|paper|exam)\s*[:=]\s*(.+)$/i))){push();cur.topic=m[1].trim();continue}
    buf.push(raw)}
  push();const out=new Map();
  groups.forEach(g=>{const topic=qTopicFor(g.topic,g.level,g.subject),k=g.level+'|'+g.subject+'|'+topic;if(!out.has(k))out.set(k,{level:g.level,subject:g.subject,topic,qs:[],warn:[]});const o=out.get(k);o.qs.push(...g.qs);o.warn.push(...g.warn)});
  return[...out.values()]}
function qUploadHtml(){return `<div class="panel"><h3>📥 Upload prepared questions</h3><p class="hint">Upload a Word (.docx) or text file of ready-made questions. Each question goes into the question bank of the <b>class, subject and strand</b> you choose, or the ones written inside the file (lines such as <i>Class: Basic 8</i>, <i>Subject: Integrated Science</i>, <i>Strand: 4.2</i>). Learners then get them mixed at random in practice, topic tests and challenges. Questions that are already there are skipped.</p>
  <div class="two"><label class="f">Class<select id="ql">${LVL.map(l=>`<option value="${l[0]}" ${l[0]===S.level?'selected':''}>${l[1]}</option>`).join('')}</select></label><label class="f">Subject<select id="qs">${SUBJ.map(s=>`<option value="${s.id}">${s.title}</option>`).join('')}</select></label></div>
  <label class="f">Strand or topic (used when the file does not say)<input id="qt" list="qtl" placeholder="For example 4.2 Electricity and Electronics"><datalist id="qtl"></datalist></label>
  <label class="f">Files (.docx or .txt), one or many<input type="file" id="qf" accept=".docx,.txt" multiple></label>
  <label class="f">Or paste the questions here<textarea id="qp" rows="4" placeholder="1. Question…&#10;A. …&#10;B. …&#10;Answer: B"></textarea></label>
  <div class="actions"><button class="btn primary" id="qc">Check the questions</button><button class="btn" id="qd">⬇ Blank template</button></div><div id="qm"></div></div>`}
function qUploadWire(ap){
  const fillTopics=()=>{const lv=$('#ql').value,sb=$('#qs').value;$('#qtl').innerHTML=[...new Set((S.lessons||[]).filter(l=>l.level===lv&&l.subject===sb&&l.topic).map(l=>l.topic))].sort().map(t=>`<option value="${esc(t)}">`).join('')};
  $('#ql').onchange=fillTopics;$('#qs').onchange=fillTopics;fillTopics();
  $('#qd').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([QTEMPLATE],{type:'text/plain'}));a.download='questions-template.txt';a.click()};
  $('#qc').onclick=async()=>{const qm=$('#qm'),fs=[...$('#qf').files];let text=$('#qp').value||'';const def={level:$('#ql').value,subject:$('#qs').value,topic:$('#qt').value.trim()};
    if(!fs.length&&!text.trim())return qm.innerHTML='<div class="msg err">Choose a file or paste some questions first.</div>';
    const bad=[];let all=[];
    for(const f of fs){try{const t=/\.docx$/i.test(f.name)?await readDocx(f):await f.text();all.push(...parseQUpload(t,def))}catch(e){bad.push(f.name+': '+(e.message||'could not be read'))}}
    if(text.trim())all.push(...parseQUpload(text,def));
    const m=new Map();all.forEach(g=>{const k=g.level+'|'+g.subject+'|'+g.topic;if(!m.has(k))m.set(k,{...g,qs:[...g.qs],warn:[...g.warn]});else{m.get(k).qs.push(...g.qs);m.get(k).warn.push(...g.warn)}});
    const groups=[...m.values()],noTopic=groups.filter(g=>!g.topic&&(g.qs.length||g.warn.length)),ok=groups.filter(g=>g.topic&&g.qs.length);
    if(!ok.length&&!noTopic.length&&!bad.length)return qm.innerHTML='<div class="msg err">No questions were found. Number each question (1. 2. 3.), put the options on lines A. B. C. D., and add a line “Answer: B”.</div>';
    const row=g=>{const mc=g.qs.filter(q=>q.t==='mcq').length,st=g.qs.filter(q=>q.t==='st').length,fb=g.qs.filter(q=>q.t==='fib').length;return `<li><b>${lvlName(g.level)} · ${esc(subj(g.subject).title)} · ${esc(g.topic||'(no strand or topic)')}</b>: ${g.qs.length} question${g.qs.length===1?'':'s'} (${mc} multiple-choice, ${st} structured${fb?`, ${fb} fill-in`:''})${g.warn.length?`<br><span class="hint">Left out: ${g.warn.slice(0,6).map(esc).join('; ')}${g.warn.length>6?` and ${g.warn.length-6} more`:''}</span>`:''}</li>`};
    qm.innerHTML=`<div class="msg okm"><ul style="margin:0;padding-left:18px">${groups.map(row).join('')}</ul>${bad.length?'<br>'+bad.map(esc).join('<br>'):''}${noTopic.length?'<br>Some questions have no strand or topic. Type one above or add a “Strand:” line to the file. They will not be saved.':''}</div>${ok.length?'<div class="actions"><button class="btn primary" id="qg">File these questions</button></div>':''}`;
    const qg=$('#qg');if(qg)qg.onclick=async()=>{qg.disabled=true;let added=0,dup=0,rej=[];
      try{for(const g of ok){for(let i=0;i<g.qs.length;i+=40){qm.innerHTML=`<div class="msg okm">Filing ${esc(g.topic)}… ${Math.min(i+40,g.qs.length)} of ${g.qs.length}</div>`;const x=await api('questionsAdd',{level:g.level,subject:g.subject,topic:g.topic,questions:g.qs.slice(i,i+40)});if(!x.ok)throw new Error(x.error||'Something went wrong.');added+=x.added;dup+=x.duplicates;rej.push(...x.rejected)}}
        qm.innerHTML=`<div class="msg okm">Done. ${added} question${added===1?'':'s'} filed${dup?`, ${dup} skipped because they were already there`:''}${rej.length?`, ${rej.length} rejected: ${rej.slice(0,4).map(esc).join('; ')}`:''}.</div>`;const r2=await api('lessonList');if(r2.ok){S.lessons=r2.lessons;fillTopics()}}
      catch(e){qm.innerHTML=`<div class="msg err">${esc(e.message)}</div>`}}}}
/* ---- admin: exam papers by year ---- */
async function adminExams(ap){
  const r=await api('lessonList');if(!r.ok){ap.innerHTML=`<div class="msg err">${esc(r.error)}</div>`;return}S.lessons=r.lessons;
  const ex=r.lessons.filter(l=>l.kind==='exam'),by=new Map();ex.forEach(l=>{const k=l.level+'|'+l.subject+'|'+l.topic;if(!by.has(k))by.set(k,{level:l.level,subject:l.subject,paper:l.topic,n:0,ids:[],mins:0});const o=by.get(k);o.n+=l.nq;o.ids.push(l.id);o.mins=Math.max(o.mins,l.mins||0)});
  const list=[...by.values()].sort((a,b)=>a.level.localeCompare(b.level)||a.subject.localeCompare(b.subject)||a.paper.localeCompare(b.paper));
  const again=()=>adminExams(ap);
  ap.innerHTML=`<div class="panel"><h3>📝 Paper 1 · upload multiple-choice exam questions</h3><p class="hint">Choose the year and subject, <b>name the paper</b> (learners see it exactly as you type it, for example <i>2024 BECE Mock 1 · Paper 1</i>), then upload a Word (.docx) or PDF file, or paste the questions. Number the questions (1. 2. 3.) with options A. B. C. D. The correct answers can be written as <i>Answer: B</i> under each question, or listed in an <i>Answers</i> section at the end of the file (1. B, 2. C, ...). Learners can take the paper in its own order with a timer, and the questions also join general practice under <b>Exam questions</b>.</p>
  <div class="two"><label class="f">Year<select id="xl">${LVL.map(l=>`<option value="${l[0]}">${l[1]}</option>`).join('')}</select></label><label class="f">Subject<select id="xs">${SUBJ.map(s=>`<option value="${s.id}">${s.title}</option>`).join('')}</select></label></div>
  <div class="two"><label class="f">Paper name<input id="xp" placeholder="For example 2024 BECE Mock 1 · Paper 1"></label><label class="f">Time allowed (minutes, 0 = automatic)<input id="xmi" type="number" min="0" max="300" value="0"></label></div>
  <label class="f">Files (.docx, .pdf or .txt), one or many<input type="file" id="xf" accept=".docx,.pdf,.txt" multiple></label>
  <label class="f">Or paste the questions here<textarea id="xt" rows="4"></textarea></label>
  <div class="actions"><button class="btn primary" id="xc">Check the questions</button><button class="btn" id="xd">⬇ Blank template</button></div><div id="xm"></div></div>
  <div class="panel"><h3>Paper 1 papers uploaded (${list.length})</h3>${list.length?list.map((p,i)=>`<div class="ucard"><div><b>${esc(p.paper)}</b><div class="meta">${lvlName(p.level)} · ${esc(subj(p.subject).title)} · ${p.n} question${p.n===1?'':'s'}${p.mins?' · '+p.mins+' min':''}</div></div><div class="actions" style="margin:0"><button class="btn sm danger" data-xd="${i}">Delete</button></div></div>`).join(''):'<p class="hint">No Paper 1 papers yet.</p>'}</div>
  <div class="panel"><h3>✍️ Paper 2 · written papers</h3><p class="hint">Upload a written paper (Word or PDF) with sections, questions and parts, marks and a time limit. Learners type or photograph their answers, and you mark each question. Works for Science, Computing and Ghanaian Language (Ga), which gets a Ga letters keypad.</p><div class="actions"><button class="btn primary" id="np">➕ New Paper 2</button></div></div><div id="p2l"><p>Loading…</p></div>`;
  $('#np').onclick=()=>{window.scrollTo(0,0);asgBuilder(ap,{type:'paper',back:again})};livePanel(ap);
  asgListPanel(ap,'paper').then(h=>{const e=$('#p2l');if(!e)return;e.innerHTML=h;asgListWire(ap,e,'paper',again)});
  $('#xd').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([QTEMPLATE],{type:'text/plain'}));a.download='questions-template.txt';a.click()};
  ap.querySelectorAll('[data-xd]').forEach(b=>b.onclick=async()=>{const p=list[+b.dataset.xd];if(!confirm('Delete the paper "'+p.paper+'" ('+p.n+' questions)?'))return;for(const id of p.ids)await api('lessonDelete',{id});toast('Deleted');adminExams(ap)});
  $('#xc').onclick=async()=>{const xm=$('#xm'),fs=[...$('#xf').files],def={level:$('#xl').value,subject:$('#xs').value,topic:$('#xp').value.trim()},all=[],bad=[];
    if(!fs.length&&!$('#xt').value.trim())return xm.innerHTML='<div class="msg err">Choose a file or paste some questions first.</div>';
    xm.innerHTML='<div class="msg okm">Reading…</div>';
    for(const f of fs){try{const t=/\.txt$/i.test(f.name)?await f.text():(await readAnyDoc(f)).text;all.push(...parseQUpload(prepPaper1(t),def))}catch(e){bad.push(f.name+': '+(e.message||'could not be read'))}}
    if($('#xt').value.trim())all.push(...parseQUpload(prepPaper1($('#xt').value),def));
    const m=new Map();all.forEach(g=>{const k=g.level+'|'+g.subject+'|'+g.topic;if(!m.has(k))m.set(k,{...g,qs:[...g.qs],warn:[...g.warn]});else{m.get(k).qs.push(...g.qs);m.get(k).warn.push(...g.warn)}});
    const groups=[...m.values()],ok=groups.filter(g=>g.topic&&g.qs.length),noName=groups.filter(g=>!g.topic&&(g.qs.length||g.warn.length));
    if(!ok.length&&!noName.length&&!bad.length)return xm.innerHTML='<div class="msg err">No questions were found. Number each question (1. 2. 3.), put the options on lines A. B. C. D., and add the answers (a line “Answer: B” under each question, or an Answers list at the end).</div>';
    xm.innerHTML=`<div class="msg okm"><ul style="margin:0;padding-left:18px">${groups.map(g=>`<li><b>${lvlName(g.level)} · ${esc(subj(g.subject).title)} · ${esc(g.topic||'(no paper name)')}</b>: ${g.qs.length} question${g.qs.length===1?'':'s'}${g.warn.length?`<br><span class="hint">Left out: ${g.warn.slice(0,6).map(esc).join('; ')}${g.warn.length>6?` and ${g.warn.length-6} more`:''}</span>`:''}</li>`).join('')}</ul>${bad.length?'<br>'+bad.map(esc).join('<br>'):''}${noName.length?'<br>Some questions have no paper name. Type one above. They will not be saved.':''}</div>${ok.length?'<div class="actions"><button class="btn primary" id="xg">File these questions</button></div>':''}`;
    const xg=$('#xg');if(xg)xg.onclick=async()=>{xg.disabled=true;let added=0,dup=0,rej=[];
      try{for(const g of ok){for(let i=0;i<g.qs.length;i+=40){xm.innerHTML=`<div class="msg okm">Filing ${esc(g.topic)}… ${Math.min(i+40,g.qs.length)} of ${g.qs.length}</div>`;const x=await api('questionsAdd',{exam:true,minutes:$('#xmi').value,level:g.level,subject:g.subject,topic:g.topic,questions:g.qs.slice(i,i+40)});if(!x.ok)throw new Error(x.error||'Something went wrong.');added+=x.added;dup+=x.duplicates;rej.push(...x.rejected)}}
        xm.innerHTML=`<div class="msg okm">Done. ${added} question${added===1?'':'s'} filed${dup?`, ${dup} skipped because they were already there`:''}${rej.length?`, ${rej.length} rejected: ${rej.slice(0,4).map(esc).join('; ')}`:''}.</div>`;setTimeout(()=>adminExams(ap),1500)}
      catch(e){xm.innerHTML=`<div class="msg err">${esc(e.message)}</div>`}}}}
