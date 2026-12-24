const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL,headless:true});
 try{
  const page=await browser.newPage({locale:'uk-UA',viewport:{width:1460,height:920}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await page.click('#kind');await page.click('[data-type="10"]');
  const result=()=>page.innerText('#beltLength');
  assert.equal(await result(),'460,19 мм');
  if(process.env.GEARLAB_CAPTURE)await page.screenshot({path:'../belt281.png'});
  await page.fill('#val_dist','60');assert.equal(await result(),'—');
  await page.fill('#val_dist','200');
  await page.fill('#val_d1','60');await page.fill('#val_d2','60');
  assert.equal(await result(),'588,5 мм');
  await page.click('#layers');await page.click('#units button:nth-child(2)');
  assert.equal(await result(),'23,169 in');
  await page.click('#layers');await page.click('#lang');
  assert.match(await page.innerText('#fields'),/Belt length/);
  assert.equal(await result(),'23.169 in');
  await page.click('#kind');await page.click('[data-type="11"]');
  assert.equal(await page.locator('#beltLength').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Live belt length, invalid distance, units, language and chain switch passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
