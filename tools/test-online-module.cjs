const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const calls=[];
const window={fums:(...args)=>calls.push(args)};
const context={window,URL,URLSearchParams,AbortController,setTimeout,clearTimeout,fetch:async(url,opts)=>{
  assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');
  assert.equal(url.searchParams.get('version'),'esv');assert.equal(url.searchParams.get('book'),'JHN');
  return {ok:true,json:async()=>({passages:['Synthetic heading\n[1] fictional A\n[2] fictional B\nFootnotes\nFake note']})};
}};
vm.createContext(context);vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../licensed.js'),'utf8'),context);
(async()=>{
 const l=window.LectioLicensed;
 assert.deepEqual(Object.keys(l.versions),['ESV','NASB1995','NASB2020','NKJV']);
 assert(l.isOnline('NASB1995'));assert(!l.isOnline('KJV'));
 const p=l.parseESVText('Synthetic heading\n[1] fictional <b>\n[2] fictional B\nFootnotes\nFake note',1);
 assert.equal(p.shown,1);assert(p.limited);assert.equal(p.notes,'');assert(p.verses[1].html.includes('&lt;b&gt;'));assert(!p.verses[2]);
 const full=await l.fetchChapter('ESV','JHN',1);
 assert.equal(full.shown,2);assert(full.notes.includes('Fake note'));assert(full.notice.includes('Crossway'));
 await assert.rejects(l.fetchChapter('KJV','JHN',1));await assert.rejects(l.fetchChapter('ESV','JHN',151));
 const sample={token:'synthetic-fums'};l.track(sample);l.track(sample);l.track(full);assert.deepEqual(calls,[['trackView','synthetic-fums']]);
 console.log('PASS: online editions, no-store request, ESV synthetic parsing and cap, escaping, request validation, once-per-view FUMS dispatch.');
})().catch(e=>{console.error(e);process.exitCode=1});
