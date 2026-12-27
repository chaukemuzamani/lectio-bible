/* Synthetic fixtures only: no real licensed scripture requests. */
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({serviceWorkers:'block'});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('lectio.par2','""');window.__views=[]});
  const root=path.resolve(__dirname,'..');
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='pkg.api.bible')return route.fulfill({contentType:'application/javascript',body:'window.fums=(...a)=>window.__views.push(a)'});
    if(u.hostname.endsWith('workers.dev')){
      requests.push(u.searchParams.get('version'));
      assert.equal(route.request().headers()['cache-control']??'no-cache','no-cache');
      const ver=u.searchParams.get('version'),ch=u.searchParams.get('chapter');
      const content='<p class="s1">Synthetic opening heading</p><p class="p"><span class="c">99</span><span class="v" data-number="99" data-sid="JHN 1:1">1:1</span> '+ver+' synthetic A <span class="wj">spoken synthetic A</span><span class="f"><span class="ft">Synthetic editorial note</span></span></p><p class="s1">Synthetic next heading</p><p class="p"><span class="c">99</span><span class="v" data-number="99" data-sid="JHN 1:2">1:2</span> synthetic B <img src=x onerror="window.bad=1"></p>';
      const data=ver==='esv'?{passages:['<h3>Synthetic opening heading</h3><p><b class="verse-num">1</b> esv synthetic A</p><h3>Synthetic next heading</h3><p><b class="verse-num">2</b> synthetic B</p>']}:{data:{id:'JHN.'+ch,content,copyright:'Synthetic copyright '+ver},meta:{fumsToken:'synthetic-'+ver+'-'+ch}};
      return route.fulfill({json:data,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
    }
    if(u.hostname!=='lectio.test')return route.abort();
    const f=u.pathname.slice(1);
    if(f==='index.html'||f==='licensed.js'||!f)return route.fulfill({path:path.join(root,f||'index.html')});
    if(f.includes('index.json'))return route.fulfill({json:{t:'Mock',b:[['John',2,1]]}});
    if(f.startsWith('data/')&&f.endsWith('/1.json'))return route.fulfill({json:{c:[['local synthetic A','local synthetic B'],['local synthetic C','local synthetic D'],['E','F']]}});
    if(f==='data/vrs.json')return route.fulfill({json:{ver:{},map:{}}});
    if(f==='data/BSB.json')return route.fulfill({json:{t:'Mock',b:[{n:'John',c:[['local BSB A','local BSB B'],['local BSB C','local BSB D']]}]}});
    return route.fulfill({status:404,body:'fixture absent'});
  });
  try{
    await page.goto('http://lectio.test/index.html#42.1');
    await page.locator('#page').getByText('local synthetic A').first().waitFor();
    for(const id of ['ESV','NASB1995','NASB2020','NKJV']){
      await page.selectOption('#verSel',id);
      await page.locator('.licensed-text').filter({hasText:'synthetic A'}).first().waitFor();
      assert(await page.locator('.licensed-notice').count());
      assert.equal(await page.locator('.licensed-text img').count(),0);
      assert.equal(await page.locator('.licensed-row .licensed-heading').count(),0);
      assert.equal(await page.locator('.licensed-heading').count(),2);
      assert.equal(await page.locator('.licensed-row .vn').allTextContents().then(a=>a.join(',')),'1,2');
      assert.equal(await page.locator('.licensed-row').filter({hasText:/\b99\b/}).count(),0);
      if(id!=='ESV'){
        const speech=page.locator('.licensed-text .provider-wj').first();
        assert.equal(await speech.count(),1);
        assert.equal(await page.locator('.licensed-row .provider-ft').count(),0);
        assert.equal(await page.locator('.notes .provider-ft').count(),1);
        await page.evaluate(()=>{S.red=1;render()});
        await page.locator('.red-enabled .provider-wj').first().waitFor();
        assert.notEqual(await speech.evaluate(e=>getComputedStyle(e).color),await speech.evaluate(e=>getComputedStyle(e.parentElement).color));
      }
    }
    await page.selectOption('#parSel','ESV');
    await page.locator('.cols-head').waitFor();
    assert.equal(await page.locator('.licensed-notice').count(),2);
    assert.equal(await page.locator('.row.licensed-row').count(),2);
    assert.equal(await page.locator('.row.licensed-sect').count(),2);
    assert.equal(await page.locator('.row.licensed-row .licensed-heading').count(),0);
    const bridge=await page.evaluate(()=>LectioLicensed.parseHTML('<p><span class="v" data-sid="JHN 1:1-2" data-number="1-2">1-2</span>fictional bridge</p>','apiBible'));
    assert.equal(bridge.verses[1].end,2);assert.equal(bridge.verses[1].label,'1–2');
    await page.selectOption('#verSel','KJV');
    await page.locator('.row.licensed-row').filter({hasText:'local synthetic A'}).first().waitFor();
    assert.equal(await page.locator('.licensed-notice').count(),1);
    await page.selectOption('#verSel','NASB1995');
    await page.locator('.licensed-notice').first().waitFor();
    const before=requests.length;
    await page.locator('#searchBtn').click();
    await page.fill('#searchIn','John 1:2');
    await page.locator('#searchBody').getByText('Reference and dictionary search only',{exact:false}).waitFor();
    assert.equal(requests.length,before);
    const views=await page.evaluate(()=>window.__views);
    assert(views.some(x=>x[0]==='trackView'&&x[1].includes('nasb1995')));
    assert(views.some(x=>x[1].includes('nasb2020')));
    assert(views.some(x=>x[1].includes('nkjv')));
    assert(!views.some(x=>x[1].includes('esv')));
    assert(!await page.evaluate(()=>window.bad));
    await page.evaluate(()=>{closeSheets();showHome(false)});
    assert.equal(await page.locator('.licensed-text').count(),0);
    assert.equal(requests.length,before);
    await page.selectOption('#verSel','KJV',{force:true}).catch(()=>{});
    assert.deepEqual(errors,[]);
    console.log('PASS: four versions, attribution, comparisons, synthetic FUMS, sanitization, reference search, home cleanup.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
