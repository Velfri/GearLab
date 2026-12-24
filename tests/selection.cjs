const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage({locale:'uk-UA',viewport:{width:1460,height:920},deviceScaleFactor:1.25});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  page.setDefaultTimeout(25000);
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  const key=()=>page.getAttribute('#dimension','data-key');
  const snap=async name=>{if(process.env.GEARLAB_CAPTURE)await page.screenshot({path:'../'+name+'.png'})};
  const panel=await page.locator('#view').boundingBox(),x=panel.x+panel.width/2,y=panel.y+panel.height/2-6,R=(panel.height-180)/2;
  const aim=(a,b)=>page.mouse.click(x+a,y+b);
  const roles=()=>page.locator('.role .on').evaluateAll(rows=>rows.map(b=>b.dataset.role));
  const original=await roles();
  await page.click('[data-member="2"]');
  assert.equal(await key(),'role2');assert.match(await page.innerText('#dimension'),/Вінець/);
  assert.deepEqual(await roles(),original);assert.ok(await page.isHidden('#draftState'));
  await aim(0,0);assert.equal(await key(),null);
  await aim(R*.939,0);assert.equal(await key(),'role2');
  await aim(60,0);assert.equal(await key(),'role0');
  await aim(39,-.65*R);assert.equal(await key(),'part:planet-1');
  await aim(-R-111,-R*.82);assert.equal(await key(),'role2');
  await page.keyboard.press('Escape');assert.equal(await key(),null);
  await page.click('#three');
  await aim(R*.942,-20);assert.equal(await key(),'role2');
  await snap('planet28');
  await page.mouse.down();await page.mouse.move(x+76,y+20,{steps:3});await page.mouse.up();
  assert.equal(await key(),'role2');
  await aim(-402,175);assert.equal(await key(),null);
  await page.click('#fit');await page.click('#cutToggle');
  await aim(.94*R,-32);assert.equal(await key(),'role2');
  await page.click('#cutToggle');
  const img=async()=>{
   await page.mouse.move(x,y);
   await page.waitForTimeout(150);
   return page.screenshot({clip:{x:x-220,y:y-194,width:440,height:388}})
  };
  const before=await img();
  const toggle=async()=>{
   await page.click('#layers');await page.click('[data-k="marks"]');await page.click('#layers');
  };
  await toggle();const after=await img();assert.ok(!before.equals(after));
  await toggle();assert.ok(before.equals(await img()));
  await page.click('#kind');await page.click('[data-type="4"]');
  assert.equal(await page.locator('[data-role]').count(),9);
  await page.click('[data-member="1"]');assert.equal(await key(),'role1');
  await page.click('[data-i2="0"][data-role="1"]');
  await page.click('[data-i2="1"][data-role="0"]');
  assert.deepEqual(await roles(),['1','0','2']);
  assert.match(await page.innerText('#metrics'),/1,025 : 1/);
  await page.click('[data-i2="1"][data-role="1"]');
  await aim(-450,80);await snap('wave28');
  await page.click('#two');await aim(0,78);assert.equal(await key(),'role0');
  await aim(R*.93,0);assert.equal(await key(),'role2');
  assert.deepEqual(errors,[]);
  console.log('2D profile and label selection, 3D part picking, cut, drag, markers and role table passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
