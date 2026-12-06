// Browser smoke of the actual bundled isolated lab; no fake game state is injected.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright-core';
import {findChromium,LAUNCH_ARGS} from '../../src/games/circuit-climb/tools/circuitClimbBrowserHarness.mjs';
const dir='cc2-foundation-b-evidence';mkdirSync(dir,{recursive:true});
const html=readFileSync(dir+'/living-effects-lab.html');
const server=createServer((_req,res)=>{res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end(html);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:findChromium(),args:LAUNCH_ARGS});
const checks=[];
function check(ok,name){checks.push({ok:Boolean(ok),name});assert(ok,name);}
try{
  for(const width of [390,988]){
    const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    check(await page.locator('#species option').count()===6,width+' species');
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' no horizontal overflow');
    const before=await page.locator('#stage').evaluate(c=>c.toDataURL());
    await page.locator('#material-glow').evaluate(e=>{e.value='.95';e.dispatchEvent(new Event('input',{bubbles:true}));});
    check((await page.locator('#diff').textContent()).includes('material.glow'),width+' preset delta');
    check(before!==await page.locator('#stage').evaluate(c=>c.toDataURL()),width+' canvas responds');
    await page.locator('#inspector details').first().getByRole('button',{name:'Comment',exact:true}).first().click();
    await page.locator('textarea').fill('Exact-context smoke note');
    await page.getByRole('button',{name:'Save contextual note'}).click();
    check((await page.locator('#status').textContent()).includes('1 note'),width+' contextual note');
    await page.locator('#capture').click();
    check((await page.locator('#diff').textContent()).trim()==='[]',width+' capture baseline');
    await page.locator('#species').selectOption('RELAY');
    check((await page.locator('#diff').textContent()).includes('species'),width+' species swap');
    await page.locator('#restore').click();
    check(await page.locator('#species').inputValue()==='MOLASSES_GUARDIAN',width+' restore');
    await page.locator('#play').click();await page.waitForTimeout(150);await page.locator('#play').click();
    check(Number((await page.locator('#clock').textContent()).match(/Tick (\d+)/)[1])>0,width+' clock advances');
    await page.locator('#reset').click();check((await page.locator('#clock').textContent()).startsWith('Tick 0'),width+' reset');
    const downloaded=page.waitForEvent('download');await page.locator('#export').click();
    const file=await downloaded;const saved=JSON.parse(readFileSync(await file.path(),'utf8'));
    check(saved.notes[0].comment==='Exact-context smoke note'&&saved.notes[0].preset.species==='MOLASSES_GUARDIAN',width+' exported context');
    if(width===988){
      await page.locator('#audioToggle').click();
      await page.waitForFunction(()=>document.getElementById('audioToggle').textContent==='Pause audio',{},{timeout:30000});
      const s=JSON.parse(await page.locator('#audioState').textContent());
      check(s.transportStarted&&s.decodedStemCount===5&&s.contextState==='running','reference audio graph started five stems (not audibility)');
      await page.locator('#audioToggle').click();await page.waitForFunction(()=>document.getElementById('audioToggle').textContent==='Start audio');
    }
    check(errors.length===0,width+' no page errors');
    await page.screenshot({path:dir+'/lab-'+width+'.png',fullPage:true});await page.close();
  }
}finally{writeFileSync(dir+'/lab-browser.json',JSON.stringify(checks,null,2));await browser.close();await new Promise(r=>server.close(r));}
console.log('PASS lab browser',checks.length);
