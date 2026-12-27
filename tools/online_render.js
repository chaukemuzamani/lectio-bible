// Licensed chapter view, using the existing reader UI and local verse tools.
async function renderLicensed(seq,page){
  const ac=new AbortController();licensedAbort=ac;
  const active=()=>seq===renderSeq&&!ac.signal.aborted&&!atHome();
  const id=S.ver;
  page.className="page "+S.layout;
  page.innerHTML='<div class="loading">Loading chapter…</div>';
  let d;
  try{await loadVrs();d=await loadVer(id)}catch(e){if(active())page.innerHTML='<div class="loading">Could not load book navigation. Check your connection.</div>';return}
  if(!active())return;
  if(d.map[S.book]==null){const all=orderedBooks(d).all;S.book=all.includes("John")?"John":all[0];S.ch=1;}
  const book=S.book,bk=d.books[d.map[book]],ch=S.ch=Math.min(Math.max(1,S.ch),bk.cn),par=resolvePar();
  const vi=vinfo(id),pvi=par?vinfo(par):null,usfm=USFM[PROT.indexOf(book)];
  $("#refLabel").textContent=bookLabel(book)+" "+ch;
  document.documentElement.lang=vi.lang==="ru"?"ru":"en";
  const notices=[],errors=[],reported=[];
  async function read(vid,c){
    try{
      if(!isOnline(vid))return {local:await getChapter(vid,book,c)||[],chapter:c};
      if(!usfm)throw Error("This book is not part of this edition.");
      let cap=500;
      if(vid==="ESV"){
        const b=await loadBook("KJV",book);
        if(!b)throw Error("Cannot verify the passage's display limit.");
        cap=Math.min(500,Math.floor((b.reduce((a,v)=>a+v.length,0)-1)/2));
      }
      const result=await Licensed.fetchChapter(vid,usfm,c,{signal:ac.signal,maxVerses:cap});
      if(!active())return {};
      reported.push(result);notices.push(result);
      return {online:result,chapter:c};
    }catch(e){
      if(active())errors.push({id:vid,message:e.message||"Unable to read this chapter."});
      return {chapter:c};
    }
  }
  const pd=par?await loadVer(par).catch(()=>null):null;
  if(!active())return;
  const pch=par&&pd&&pd.map[book]!=null?mapCh(book,ch,id,par):ch;
  const [A,B]=await Promise.all([read(id,ch),par&&pd&&pd.map[book]!=null?read(par,pch):null]);
  if(!active())return;
  // Group all overlapping canonical references, including verse bridges.
  // A combined verse is rendered once, alongside all matching parallel verses.
  const parents=new Map(),entries=[];
  function root(k){if(!parents.has(k))parents.set(k,k);const p=parents.get(k);if(p!==k)parents.set(k,root(p));return parents.get(k)}
  function union(a,b){a=root(a);b=root(b);if(a!==b)parents.set(Math.max(a,b),Math.min(a,b))}
  function collect(data,vid,col){
    if(!data)return;
    const add=(v,t)=>{
      const keys=[];
      const end=isOnline(vid)?t.end:v;
      for(let vv=v;vv<=end;vv++)for(const [kc,kv] of toK(vid,book,data.chapter,vv))keys.push(kc*1000+kv);
      if(!keys.length)return;
      keys.forEach(k=>union(keys[0],k));
      entries.push({v,t,c:data.chapter,col,key:keys[0]});
    };
    if(data.online)Object.entries(data.online.verses).forEach(([v,t])=>add(+v,t));
    if(data.local)data.local.forEach((t,i)=>add(i+1,t));
  }
  collect(A,id,"a");collect(B,par,"b");
  const rows=new Map();
  for(const e of entries){const key=root(e.key);if(!rows.has(key))rows.set(key,{a:[],b:[],kc:Math.floor(key/1000),kv:key%1000});rows.get(key)[e.col].push(e)}
  const [apA,apB]=await Promise.all([A.local?prepApprox(id,book,[[ch,A.local.length]]).catch(()=>null):null,B?.local?prepApprox(par,book,[[pch,B.local.length]]).catch(()=>null):null]);
  if(!active())return;
  REG=[];
  const notesA=[],notesB=[];
  let h='<div class="head"><div class="chnum">'+ch+'</div><div class="head-txt"><div class="bookname">'+esc(bookLabel(book))+'</div><div class="vername">'+esc(vi.name)+(pvi?' · '+esc(pvi.name):'')+'</div></div></div>'+bibleComLinks();
  h+='<div class="note licensed-status">Online editions require an internet connection. Word links and full-text search are available in offline editions.</div>';
  if(par&&(!pd||pd.map[book]==null))h+='<div class="note">'+esc(pvi.name)+' does not contain this book.</div>';
  if(par&&pch!==ch)h+='<div class="note">Comparison: '+esc(pvi.short)+' chapter '+pch+'; verse numbers follow each edition. Only these chapters are displayed.</div>';
  for(const e of errors)h+='<div class="note" role="alert">'+esc(vinfo(e.id).short)+': '+esc(e.message)+' <button id="retryOnline">Try again</button></div>';
  for(const n of notices)if(n.limited)h+='<div class="note">'+esc(vinfo(n.id).short)+': only the permitted portion is displayed. Continue at the publisher’s website.</div>';
  const comparing=!!(par&&pd&&pd.map[book]!=null);
  page.className="page "+(comparing?"parallel":S.layout);
  if(comparing)h+='<div class="cols-head"><div>'+esc(vi.name)+'</div><div>'+esc(pvi.name)+'</div></div>';
  function cell(entries,vid,col,ap,notes){
    const vinfo_=vinfo(vid);let heads="",body="",para=false;
    for(const {v,t,c} of entries){
      const label=isOnline(vid)?t.label:String(v);
      const number='<span class="'+(col==="a"?"vn":"avn")+'" title="Verse '+esc(label)+'">'+esc(label)+'</span>';
      if(isOnline(vid)){
        heads+=t.heading||"";
        // The provider's first paragraph is inline with our own verse number.
        // Red-letter markup is honored only when supplied by the publisher.
        body+=(body?" ":"")+number+'<div class="licensed-text'+(S.red?' red-enabled':'')+'" lang="en">'+t.html+'</div>';
        continue;
      }
      const [kc,kv]=kjvRef(vid,book,c,v);
      const r=renderTokens(t||"",vinfo_,{v,col,notes,ver:vid,book,ch:c,kc,kv,ap});
      heads+=r.h;para=para||r.p;
      body+=(body?" ":"")+titleHTML(r)+number+'<span'+langAttr(vinfo_)+'>'+r.body+'</span>';
    }
    return {heads,body,para};
  }
  for(const r of [...rows.values()].sort((a,b)=>a.kc-b.kc||a.kv-b.kv)){
    const a=cell(r.a,id,"a",apA,notesA),b=comparing?cell(r.b,par,"b",apB,notesB):{heads:"",body:"",para:false};
    const v=r.a[0]?.v,attr=v?' data-v="'+v+'"':'',hl=v&&S.hl===v?' hl':'';
    if(comparing){
      if(a.heads||b.heads)h+='<div class="row sect-row licensed-sect"><div>'+a.heads+'</div><div class="alt">'+b.heads+'</div></div>';
      h+='<div class="row licensed-row'+hl+(a.para||b.para?' pstart':'')+'"'+attr+'><div><span class="tag">'+esc(vi.short)+'</span>'+a.body+'</div><div class="alt"><span class="tag">'+esc(pvi.short)+'</span>'+b.body+'</div></div>';
    }else{
      h+=a.heads+'<div class="v licensed-row'+hl+(a.para?' pstart':'')+'"'+attr+'>'+a.body+'</div>';
    }
  }
  if(notesA.length||notesB.length){
    const list=(arr,col,name)=>arr.length?'<h4>Notes — '+esc(name)+'</h4><ol>'+arr.map((n,i)=>'<li id="n-'+col+'-'+(i+1)+'"><b>'+noteLetter(i)+' · '+ch+':'+n.v+'</b><span>'+esc(n.t)+'</span></li>').join("")+'</ol>':"";
    h+='<section class="notes">'+list(notesA,"a",vi.short)+(pvi?list(notesB,"b",pvi.short):"")+'</section>';
  }
  for(const n of notices){
    if(n.notes)h+='<section class="notes licensed-text"><h4>Notes — '+esc(vinfo(n.id).short)+'</h4>'+n.notes+'</section>';
    h+='<section class="licensed-notice"><b>'+esc(vinfo(n.id).short)+'</b><p>'+esc(n.notice)+'</p>';
    if(n.id==="ESV")h+=(n.copyright||'')+'<p>'+esc(Licensed.copyNotice)+' <a href="https://www.esv.org/" target="_blank" rel="noopener">ESV.org</a></p>';
    else h+='<p>Provided by <a href="https://api.bible/" target="_blank" rel="noopener">API.Bible</a>.</p>';
    h+='</section>';
  }
  const all=orderedBooks(d).all,bi=all.indexOf(book);
  const prev=ch>1?[book,ch-1]:bi>0?[all[bi-1],d.books[d.map[all[bi-1]]].cn]:null;
  const next=ch<bk.cn?[book,ch+1]:bi<all.length-1?[all[bi+1],1]:null;
  h+='<nav class="pager">'+(prev?'<button id="prevBtn"><small>Previous</small><span>'+esc(bookLabel(prev[0]))+' '+prev[1]+'</span></button>':'')+(next?'<button class="next" id="nextBtn"><small>Next</small><span>'+esc(bookLabel(next[0]))+' '+next[1]+'</span></button>':'')+'</nav>';
  page.innerHTML=h;
  page.querySelectorAll("#retryOnline").forEach(b=>b.onclick=()=>render());
  if(prev)$("#prevBtn").onclick=()=>go(...prev);
  if(next)$("#nextBtn").onclick=()=>go(...next);
  S._prev=prev;S._next=next;
  for(const [sel,n] of [["#sidePrev",prev],["#sideNext",next]]){
    const el=$(sel);el.hidden=!n;if(n){el.title=bookLabel(n[0])+" "+n[1];el.onclick=()=>go(...n)}
  }
  store.set("book",book);store.set("ch",ch);
  try{history.replaceState(history.state,"","#"+ALLBOOKS.indexOf(book)+"."+ch)}catch(e){}
  if(S.hl)page.querySelector('[data-v="'+S.hl+'"]')?.scrollIntoView({block:"center"});
  applyHighlights();$("#vmenu").hidden=true;updateDock(PROT.includes(book));
  if(pinned){pinned=null;$("#pinBtn").classList.remove("on")}
  // Report only successfully displayed API.Bible chapters (never prefetches).
  reported.forEach(Licensed.track);
}
