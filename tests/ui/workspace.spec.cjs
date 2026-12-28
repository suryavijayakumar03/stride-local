const {test,expect}=require('@playwright/test');
const idle={phase:'idle',busy:false,message:'Ready',events:[],step:0,action:null,preview:null,answer:'',mode:'guide'};
test.beforeEach(async({page})=>{
  await page.route('**/api/health',route=>route.fulfill({json:{connected:true,models:[{name:'qwen3-vl:4b',size:3300000000}]}}));
  await page.route('**/api/status',route=>route.fulfill({json:idle}));
  await page.goto('/');
});
test('workspace loads without script errors and fits desktop',async({page})=>{
  await expect(page.getByRole('heading',{name:'What can I help you with?'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Let’s do this'})).toBeEnabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/workspace.png',fullPage:true});
});
test('recipe fills composer and can be saved',async({page})=>{
  await page.getByRole('button',{name:/Find the right words/}).click();
  await expect(page.locator('#task')).toHaveValue(/Draft a short/);
  await page.getByRole('button',{name:'Save as recipe'}).click();
  await page.getByLabel('Recipe name').fill('My customer follow-up');
  await page.getByRole('button',{name:'Save recipe',exact:true}).click();
  await page.getByRole('button',{name:/Task recipes/}).click();
  await expect(page.getByText('My customer follow-up')).toBeVisible();
  await page.reload();await page.getByRole('button',{name:/Task recipes/}).click();
  await expect(page.getByText('My customer follow-up')).toBeVisible();
});
test('screen mode requires consent before starting',async({page})=>{
  let calls=0;
  await page.route('**/api/start',route=>{calls++;return route.fulfill({json:{ok:true}});});
  await page.getByRole('button',{name:'Help on my screen'}).click();
  await page.locator('#task').fill('Find appearance settings');
  await page.getByRole('button',{name:'Let’s do this'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();expect(calls).toBe(0);
  await page.getByRole('button',{name:'Not now'}).click();expect(calls).toBe(0);
});
test('model output is rendered as text, never HTML',async({page})=>{
  await page.route('**/api/status',route=>route.fulfill({json:{...idle,phase:'done',answer:'<img src=x onerror="window.pwned=true">'}}));
  await expect(page.locator('#answer')).toContainText('<img src=x');
  expect(await page.evaluate(()=>window.pwned)).toBeUndefined();
});
test('offline state explains setup and prevents starting',async({page})=>{
  await page.route('**/api/health',route=>route.fulfill({json:{connected:false,models:[],error:'Open Ollama to connect.'}}));
  await page.getByRole('button',{name:'Refresh',exact:false}).click();
  await expect(page.getByRole('button',{name:'Let’s do this'})).toBeDisabled();
  await expect(page.locator('#connectionText')).toHaveText('Open Ollama to connect.');
});
test('mobile layout has no horizontal overflow',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.getByRole('button',{name:/Setup & help/}).click();
  await expect(page.getByRole('heading',{name:'Install Ollama'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/mobile-setup.png',fullPage:true});
});
test('practice pad creates a controlled vision fixture',async({page})=>{
  await page.goto('/practice.html');
  const button=await page.locator('#practiceButton').boundingBox();
  const viewport=page.viewportSize();
  require('node:fs').writeFileSync('test-results/practice-button.json',JSON.stringify({...button,viewportWidth:viewport.width,viewportHeight:viewport.height}));
  await page.screenshot({path:'test-results/practice-fixture.png'});
  await page.locator('#practiceButton').click();
  await expect(page.locator('#practiceStatus')).toContainText('Practice complete');
});

test('two local writing steps pass the result forward',async({page})=>{
 let tasks=[]
 await page.route('**/api/start',route=>{tasks.push(route.request().postDataJSON());return route.fulfill({json:{ok:true}})})
 await page.route('**/api/status',route=>route.fulfill({json:{...idle,phase:'done',answer:'First draft'}}))
 await page.click('#expandTools')
 for(const t of ['Draft','Improve']){await page.fill('#task',t);await page.click('#record')}
 await page.click('#runFlow')
 await expect(page.locator('#toolStatus')).toContainText('Workflow complete')
 expect(tasks[1].task).toContain('First draft')
 expect(tasks.every(t=>t.mode==='guide')).toBe(true)
})
