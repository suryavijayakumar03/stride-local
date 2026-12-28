const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({testDir:'./tests/ui',timeout:20000,use:{baseURL:'http://127.0.0.1:18765',viewport:{width:1440,height:1000}},webServer:{command:(process.platform==='win32'?'.venv\\Scripts\\python.exe':'.venv/bin/python')+' -m stride --no-browser --port 18765',url:'http://127.0.0.1:18765',reuseExistingServer:!process.env.CI},reporter:'list'});

