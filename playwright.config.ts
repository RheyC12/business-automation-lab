import { defineConfig } from '@playwright/test';
const e2eDb=`.data/browser-${process.pid}.sqlite`;
export default defineConfig({testDir:'./browser',use:{baseURL:'http://127.0.0.1:4173',headless:true,launchOptions:{executablePath:process.platform==='win32'?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':undefined}},webServer:{command:'npm run dev',url:'http://127.0.0.1:4173/api/health',reuseExistingServer:!process.env.CI,env:{HOST:'127.0.0.1',PORT:'4173',DB_PATH:e2eDb}}});
