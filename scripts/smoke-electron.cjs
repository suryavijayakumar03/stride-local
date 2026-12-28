// Developer smoke test: opens only this app, runs a harmless writing task, then closes.
const {_electron:electron}=require('playwright');
const fs=require('node:fs');
async function main(){
  const args=process.env.STRIDE_TEST_APP?[]:['.'];
  const app=await electron.launch({args,...(process.env.STRIDE_TEST_APP?{executablePath:process.env.STRIDE_TEST_APP}:{}),timeout:30000});
  try{
    const page=await app.firstWindow();
    await page.waitForSelector('#startTask:enabled',{timeout:20000});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.screenshot({path:'docs/workspace.png',fullPage:true});
    await page.selectOption('#model','qwen2.5:7b');
    await page.fill('#task','Write one short friendly sentence thanking a customer for a meeting.');
    await page.click('#startTask');
    await page.waitForSelector('#answer:not([hidden])',{timeout:180000});
    const answer=await page.locator('#answer').textContent();
    if(!answer.trim())throw new Error('Empty answer');
    if(errors.length)throw new Error(errors.join('\n'));
    console.log(JSON.stringify({nativeWindow:true,answer,metrics:await page.locator('#metrics').textContent(),scriptErrors:errors}));
    await page.screenshot({path:'test-results/electron-writing.png',fullPage:true});
  }finally{await app.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});

