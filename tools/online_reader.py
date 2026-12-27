"""Apply licensed reader integration to the generated Lectio page."""
from pathlib import Path

def integrate(s):
    if 'id:"ESV",name:"English Standard Version"' in s:
        return s
    def rep(a,b):
        nonlocal s
        assert s.count(a)==1,(s.count(a),a[:100])
        s=s.replace(a,b)
    rep('</head>','''<script src="licensed.js"></script>
<style>
.licensed-notice{font-size:12px;line-height:1.5;margin:16px 0;color:var(--muted);overflow-wrap:anywhere}
.licensed-notice a{color:inherit;text-decoration:underline}
.licensed-status{font-size:13px;margin:12px 0}
.licensed-text .provider-q,.licensed-text .provider-q1,.licensed-text .provider-q2{margin-left:12px}
.licensed-text p,.licensed-text div{margin:0}
.licensed-text h2,.licensed-text h3,.licensed-text h4{font-size:1em;margin:.65em 0 .3em}
.licensed-text .provider-it{font-style:italic}
.licensed-text .provider-bd{font-weight:bold}
.licensed-row{margin-bottom:.4em}
.licensed-text .provider-nd{font-variant:small-caps}
/* Keep the verse number inline; preserve subsequent poetry/paragraph breaks. */
.licensed-row .licensed-text{display:inline}
.licensed-row .licensed-text>p:first-child,.licensed-row .licensed-text>div:first-child{display:inline}
.licensed-row .licensed-text>p:empty,.licensed-row .licensed-text>div:empty{display:none}
.licensed-heading{display:block;margin:.9em 0 .35em;font-family:var(--display);font-size:1.12em;font-weight:600;line-height:1.3;color:var(--ink)}
.licensed-heading.ps-title{font-size:.88em;font-weight:400;font-style:italic}
.licensed-heading p,.licensed-heading h2,.licensed-heading h3,.licensed-heading h4{margin:0;font:inherit}
.licensed-text.red-enabled .provider-wj,.licensed-text.red-enabled .provider-red-letter,.licensed-text.red-enabled .provider-words-of-jesus,.licensed-text.red-enabled .provider-redletter{color:var(--wj)}
.licensed-row,.licensed-sect{overflow-wrap:anywhere}

</style>
</head>''')
    rep('const V=[','''const Licensed=window.LectioLicensed;
const isOnline=id=>Licensed.isOnline(id);
const V=[
 {id:"ESV",name:"English Standard Version",short:"ESV",lang:"en",g:"English — licensed online",hint:"online only"},
 {id:"NASB1995",name:"New American Standard Bible 1995",short:"NASB 1995",lang:"en",g:"English — licensed online",hint:"online only"},
 {id:"NASB2020",name:"New American Standard Bible 2020",short:"NASB 2020",lang:"en",g:"English — licensed online",hint:"online only"},
 {id:"NKJV",name:"New King James Version",short:"NKJV",lang:"en",g:"English — licensed online",hint:"online only"},''')
    rep('VP[id]=(vi.dir?', '''if(isOnline(id)){
    return VP[id]=loadVer("KJV").then(d=>{
      const books=d.books.filter(b=>PROT.includes(b.n)).map(b=>({n:b.n,cn:b.cn}));
      const map={};books.forEach((b,i)=>map[b.n]=i);
      return VC[id]={t:vi.name,books,map,online:true};
    });
  }
  VP[id]=(vi.dir?''')
    rep('async function loadBook(id,name){','async function loadBook(id,name){\n  if(isOnline(id))return null; // Never bulk-load licensed text.')
    rep('const vi=vinfo(verId);if(vi.tagged','const vi=vinfo(verId);if(isOnline(verId)||vi.tagged')
    rep('async function render(){\n  const seq=++renderSeq,page=$("#page");','''let licensedAbort=null;
async function render(){
  const seq=++renderSeq,page=$("#page");
  if(licensedAbort){licensedAbort.abort();licensedAbort=null;}
  if(isOnline(S.ver)||isOnline(resolvePar())){
    if(atHome()){page.innerHTML="";return;}
    return renderLicensed(seq,page);
  }''')
    rep('  if(d.map[S.book]==null){const o=orderedBooks(d);','  if(seq!==renderSeq)return;\n  if(d.map[S.book]==null){const o=orderedBooks(d);')
    rep('  // Compare: the other version', '  if(seq!==renderSeq)return;\n  // Compare: the other version')
    rep('  const chaptersB=rows?', '  if(seq!==renderSeq)return;\n  const chaptersB=rows?')
    rep('function bibleComLinks(){', Path(__file__).with_name('online_render.js').read_text()+'\nfunction bibleComLinks(){')
    rep('+(cur?\'<button class="tx" data-c="">Remove</button>\':\'\')+\'<button class="tx" data-copy>Copy</button>\'+','+(cur?\'<button class="tx" data-c="">Remove</button>\':\'\')+(isOnline(S.ver)||isOnline(resolvePar())?\'\':\'<button class="tx" data-copy>Copy</button>\')+')
    rep('async function copyVerse(vn){','async function copyVerse(vn){\n  if(isOnline(S.ver)||isOnline(resolvePar()))return;')
    rep('  const words=norm(q).split', '''  if(isOnline(vid)){
    body.innerHTML=h+'<div class="hits-meta">Reference and dictionary search only for online editions. Switch to an offline edition to search Bible text.</div>';
    body.querySelectorAll("[data-dk]").forEach(b=>b.onclick=()=>openDict(b.dataset.dk));
    body.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{const [n,c,v]=b.dataset.r.split("|");closeSheets();showReader(true);go(n,+c,v?+v:null)});
    return;
  }
  const words=norm(q).split''')
    rep('tv=vinfo(S.ver).orig?"KJV":S.ver','tv=(vinfo(S.ver).orig||isOnline(S.ver))?"KJV":S.ver')
    rep('getChapter(S.ver,ST.book,ST.ch)','getChapter(isOnline(S.ver)?"KJV":S.ver,ST.book,ST.ch)')
    rep('getChapter(S.ver,book,ch).then(cc','getChapter(isOnline(S.ver)?"KJV":S.ver,book,ch).then(cc')
    rep('if(!t){$("#homeLast").hidden=true;return}','if(!t&&!isOnline(S.ver)){$("#homeLast").hidden=true;return}')
    rep('q.textContent=t.length>240?', 'q.textContent=isOnline(S.ver)?"Open saved verse online":t.length>240?')
    rep('  document.body.classList.add("at-home");','  if(licensedAbort)licensedAbort.abort();\n  if(isOnline(S.ver)||isOnline(resolvePar())){++renderSeq;$("#page").innerHTML="";}\n  document.body.classList.add("at-home");')
    rep('  sizeBar();updateDock(PROT.indexOf(S.book)>=0);window.scrollTo(0,0);','  sizeBar();updateDock(PROT.indexOf(S.book)>=0);window.scrollTo(0,0);\n  if(isOnline(S.ver)||isOnline(resolvePar()))render();')
    rep('  const offUrls=async id=>{','  const offUrls=async id=>{\n    if(isOnline(id))return [];')
    rep('btn.textContent="Saved ✓";$("#offNote").textContent=vinfo(S.ver).short+(par?" + "+vinfo(par).short:"")+", Hebrew, Greek and word details are on this device";','btn.textContent="Saved ✓";$("#offNote").textContent=[S.ver,par].filter(id=>id&&!isOnline(id)).map(id=>vinfo(id).short).concat(["Hebrew, Greek and word details saved. Online editions are excluded."]).join(" · ");')
    rep('Save the selected version on this device','Save eligible editions on this device (licensed online editions excluded)')
    rep('NASB, NKJV, ESV, CJB, NIV, NLT, CSB, AMP, the modern Russian translations and all Xitsonga Bibles are under copyright, so they open on Bible.com.', '''ESV, NASB 1995, NASB 2020 and NKJV are licensed online reading editions. They are not included in offline downloads, bulk search or word-link processing. NASB and NKJV chapter views are reported to API.Bible using its Fair Use Management System (FUMS); its reporting script is provided by API.Bible. No account or highlight data is sent by Lectio. Copyright notices supplied by the providers appear with every chapter. Scripture quotations marked “ESV” are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated into any other language. Users may not copy or download more than 500 verses of the ESV Bible or more than one half of any book of the ESV Bible. <a href="https://www.esv.org/" target="_blank" rel="noopener">ESV.org</a>. Other copyrighted versions remain available on Bible.com.''')
    return s

if __name__=='__main__':
    p=Path(__file__).resolve().parent.parent/'index.html'
    p.write_text(integrate(p.read_text()))
