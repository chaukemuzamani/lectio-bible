/* Lectio online-only licensed reader. No Scripture data or API keys are bundled.
   Provider HTML is parsed deterministically for human display; no AI analysis. */
(() => {
  'use strict';
  const endpoint='https://lectio-bible-api.mzetchax99.workers.dev';
  const versions=Object.freeze({
    ESV:'esv', NASB1995:'nasb1995', NASB2020:'nasb2020', NKJV:'nkjv'
  });
  const esvNotice='Scripture quotations marked “ESV” are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved. The ESV text may not be quoted in any publication made available to the public by a Creative Commons license. The ESV may not be translated into any other language.';
  const copyNotice='Users may not copy or download more than 500 verses of the ESV Bible or more than one half of any book of the ESV Bible.';
  const isOnline=id=>Object.prototype.hasOwnProperty.call(versions,id);
  let tracker=null;
  function prepareTracker(){
    if(tracker)return tracker;
    tracker=new Promise((resolve,reject)=>{
      window.fumsData=window.fumsData||[];
      window.fums=window.fums||function(){window.fumsData.push(arguments)};
      const s=document.createElement('script');
      s.src='https://pkg.api.bible/fumsV3.min.js';s.async=true;
      let timer=setTimeout(()=>{s.remove();reject(new Error('Usage reporting is unavailable. Check your connection.'));},9000);
      s.onload=()=>{clearTimeout(timer);resolve()};
      s.onerror=()=>{clearTimeout(timer);s.remove();reject(new Error('Usage reporting is unavailable. Check your connection.'))};
      document.head.append(s);
    }).catch(e=>{tracker=null;throw e});
    return tracker;
  }
  const permitted=new Set('P DIV SPAN B STRONG I EM SUP SUB BR SMALL H2 H3 H4 H5 UL OL LI A BLOCKQUOTE SECTION HR'.split(' '));
  const permittedClass=/^(?:[a-zA-Z][\w-]{0,48})$/;
  // Build a fresh allowlisted tree inside an inert template. Never attach,
  // adopt or clone unsanitized provider nodes into the live document.
  function sanitized(fragment){
    const safe=document.createElement('template'), root=safe.content, owner=root.ownerDocument;
    const blocked=new Set('SCRIPT STYLE NOSCRIPT IFRAME OBJECT EMBED SVG MATH FORM LINK META IMG VIDEO AUDIO INPUT BUTTON TEMPLATE'.split(' '));
    function append(node,target){
      if(node.nodeType===3){target.append(owner.createTextNode(node.data));return;}
      if(node.nodeType!==1)return;
      const tag=node.tagName.toUpperCase();
      if(blocked.has(tag))return;
      if(!permitted.has(tag)||tag==='A'){
        for(const child of node.childNodes)append(child,target);
        return;
      }
      const el=owner.createElement(tag.toLowerCase());
      const cls=(node.getAttribute('class')||'').split(/\s+/).filter(x=>permittedClass.test(x)).filter(x=>!['w','v','vn','row','tag','hl','fn','alt','xref','sect','hit'].includes(x));
      if(cls.length)el.className=cls.map(x=>'provider-'+x).join(' ');
      const title=node.getAttribute('title');
      if(title)el.setAttribute('title',title);
      for(const child of node.childNodes)append(child,el);
      target.append(el);
    }
    for(const node of fragment.childNodes)append(node,root);
    return safe.innerHTML;
  }
  function parseHTML(html,provider,maxVerses=500){
    if(typeof html!=='string'||!html.trim())throw Error('No passage was returned.');
    const input=document.createElement('template');input.innerHTML=html;
    const body=input.content,doc=body.ownerDocument;
    // Keep copyright and footnote material separately from the last verse.
    const copyright=[],notes=[];
    for(const el of [...body.querySelectorAll('.copyright, .footnotes, .footnote-body')]){
      if(!body.contains(el))continue;
      const isCopyright=el.classList.contains('copyright');
      const block=isCopyright?(el.closest('p,div')||el):el;
      if(block===body)continue;
      const f=doc.createDocumentFragment();f.append(block.cloneNode(true));
      (isCopyright?copyright:notes).push(sanitized(f));block.remove();
    }
    // Providers use explicit verse-number markers. Never infer numbers from prose.
    const marks=[...body.querySelectorAll(provider==='esv'?'.verse-num, .chapter-num':'.v[data-number],span.v')].map(node=>{
      const txt=provider==='esv'&&node.classList.contains('chapter-num')?'1':(node.getAttribute('data-number')||node.textContent||'').trim();
      const m=txt.match(/^(\d{1,3})(?:[-–](\d{1,3}))?$/);
      return m&&{node,v:+m[1],end:+(m[2]||m[1]),label:txt};
    }).filter(Boolean).filter((x,i,a)=>!a.some(y=>y!==x&&x.node.contains(y.node))).filter((x,i,a)=>!(x.node.classList.contains('chapter-num')&&a.some(y=>y!==x&&y.v===1)));
    if(!marks.length)throw Error('The provider returned a passage without supported verse markers.');
    const verses=Object.create(null);let shown=0,limited=false;
    for(let i=0;i<marks.length;i++){
      const {node,v,end,label}=marks[i],count=end-v+1;
      if(v<1||end<v||count>maxVerses-shown){limited=true;break;}
      const range=doc.createRange();range.setStartAfter(node);
      if(i+1<marks.length)range.setEndBefore(marks[i+1].node);
      else range.setEnd(body,body.childNodes.length);
      const html=sanitized(range.cloneContents());
      // A leading title is kept, preceding verse text is never duplicated.
      let before='';
      if(i===0){const lead=doc.createRange();lead.setStart(body,0);lead.setEndBefore(node);before=sanitized(lead.cloneContents())}
      if(verses[v])throw Error('Unexpected duplicate verse numbering.');
      verses[v]={html:before+html,end,label};
      shown+=count;
    }
    if(!shown)throw Error('The provider display limit does not permit this passage.');
    return {verses,shown,limited,notes:limited?'':notes.join(''),copyright:copyright.join('')};
  }
  // Compatibility with the initial gateway's plain-text ESV response. The HTML
  // gateway is preferred; text fallback preserves exact passage wording.
  function parseESVText(text,maxVerses){
    if(typeof text!=='string')throw Error('Missing ESV passage.');
    const htmlEscape=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const copyrightStart=text.search(/(?:^|\n)\s*(?:Scripture quotations|The Holy Bible, English Standard Version|ESV® Bible|Copyright ©)/i);
    let copyright='',main=text;
    if(copyrightStart>=0){copyright=htmlEscape(text.slice(copyrightStart).trim());main=text.slice(0,copyrightStart);}
    const noteAt=main.search(/(?:^|\n)\s*Footnotes\s*(?:\n|$)/i);
    let notes='';
    if(noteAt>=0){notes=htmlEscape(main.slice(noteAt).trim());main=main.slice(0,noteAt);}
    const marks=[...main.matchAll(/\[(\d{1,3})\]/g)];
    if(!marks.length)throw Error('The ESV response did not include verse numbering.');
    const verses=Object.create(null);let shown=0;
    for(let i=0;i<Math.min(maxVerses,marks.length);i++){
      const m=marks[i],v=+m[1],start=m.index+m[0].length,end=marks[i+1]?.index??main.length;
      if(verses[v]||v<1)throw Error('Unexpected ESV numbering.');
      const lead=i===0?main.slice(0,m.index).trim():'';
      verses[v]={html:(lead?htmlEscape(lead).replace(/\n/g,'<br>')+'<br>':'')+htmlEscape(main.slice(start,end).trim()).replace(/\n/g,'<br>'),label:String(v),end:v};
      shown++;
    }
    const limited=shown<marks.length;
    return {verses,shown,limited,notes:limited?'':notes,copyright};
  }
  async function fetchChapter(id,book,ch,{signal,maxVerses=500}={}){
    if(!isOnline(id)||!/^([1-3][A-Z]{2}|[A-Z]{3})$/.test(book)||!Number.isInteger(ch)||ch<1||ch>150)throw Error('Invalid chapter.');
    if(id!=='ESV')await prepareTracker();
    const url=new URL(endpoint+'/chapter');
    url.search=new URLSearchParams({version:versions[id],book,chapter:String(ch)});
    const response=await fetch(url,{cache:'no-store',credentials:'omit',signal});
    if(!response.ok)throw Error(response.status===429?'Reading limit reached. Wait a minute and try again.':response.status===503?'Online reading is temporarily unavailable.':'The Scripture provider could not load this chapter.');
    const payload=await response.json();
    let parsed,token=null,notice='';
    if(id==='ESV'){
      const passage=Array.isArray(payload.passages)?payload.passages.join('\n'):'';
      parsed=/<(?:p|b|div|span)\b/i.test(passage)?parseHTML(passage,'esv',maxVerses):parseESVText(passage,maxVerses);
      notice=esvNotice;
      if(parsed.copyright){const cp=document.createElement('template');cp.innerHTML=parsed.copyright;const supplied=cp.content.textContent.trim();if(supplied)notice+=' ' + supplied;}
    }else{
      const data=payload.data;
      if(data?.id!==book+'.'+ch)throw Error('The returned chapter does not match the request.');
      token=payload.meta?.fumsToken;
      if(typeof token!=='string'||!token)throw Error('The provider did not return its required fair-use token.');
      if(typeof data.copyright!=='string'||!data.copyright.trim())throw Error('The provider did not return copyright attribution.');
      notice=data.copyright;parsed=parseHTML(data.content,'apiBible',maxVerses);
    }
    return {...parsed,notice,token,id,book,ch};
  }
  function track(chapter){
    if(chapter?.token&&typeof window.fums==='function'&&!chapter.reported){
      window.fums('trackView',chapter.token);chapter.reported=true;
    }
  }
  window.LectioLicensed=Object.freeze({versions,isOnline,endpoint,esvNotice,copyNotice,fetchChapter,parseHTML,parseESVText,track});
})();
