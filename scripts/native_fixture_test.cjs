// Verifies a real OS click against our own disposable practice page only.
const {_electron:electron}=require('playwright');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
async function main(){
  const app=await electron.launch({args:['scripts/native_fixture.cjs']});
  try{
    const page=await app.firstWindow();
    await page.waitForSelector('#practiceButton');
    // file:// uses relative assets in this isolated test surface.
    await page.addStyleTag({path:'ui/style.css'});
    await page.addScriptTag({path:'ui/practice.js'});
    await page.bringToFront();
    const box=await page.locator('#practiceButton').boundingBox();
    const bounds=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].getBounds());
    const x=bounds.x+box.x+box.width/2,y=bounds.y+box.y+box.height/2;
    const python=process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python';
    let code=`import json,threading\nfrom stride.desktop import Desktop\nfrom stride.policy import validate_action\nd=Desktop()\nf=d.capture()\na=validate_action({'kind':'click','summary':'Click our disposable practice button','x':${x}*1000/(f.width-1),'y':${y}*1000/(f.height-1)})\nassert d.unchanged(f,d.capture())\nd.execute(a,f,threading.Event())\nprint(json.dumps({'capture':True,'native_click':True,'size':[f.width,f.height]}))`;
    if(process.env.STRIDE_VISION_E2E){
      code=`import json,time\nfrom stride.engine import Engine\nfrom stride.policy import pixel_point\ne=Engine(delay=0.2)\ne.start('Click the button labelled Mark practice complete. Do not type or do anything else.','qwen3-vl:2b','screen')\ndeadline=time.monotonic()+190\nwhile e.busy and time.monotonic()<deadline: time.sleep(0.05)\ns=e.snapshot()\nassert s['phase']=='review',s['message']\na=s['action']\nassert a['kind']=='click',a\nx,y=pixel_point(a,e.frame.width,e.frame.height)\nassert ${bounds.x+box.x}<=x<=${bounds.x+box.x+box.width} and ${bounds.y+box.y}<=y<=${bounds.y+box.y+box.height},'Model click missed the test button; no approval given.'\ne.approve(s['approval_id'])\nwhile e.busy and time.monotonic()<deadline: time.sleep(0.05)\nassert e.snapshot()['phase']=='ready',e.snapshot()['message']\nprint(json.dumps({'live_vision_to_native_click':True,'metrics':s['metrics'],'action':a}))`;
    }
    const result=spawnSync(python,['-c',code],{encoding:'utf8',timeout:200000});
    if(result.status!==0)throw new Error(result.stderr||result.stdout);
    await page.waitForFunction(()=>document.getElementById('practiceStatus').textContent.includes('Practice complete'),{timeout:5000});
    console.log(result.stdout.trim());
  }finally{await app.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

