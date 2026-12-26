import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
fs.mkdirSync(".runtime",{recursive:true});
const dir=fs.mkdtempSync(path.resolve('.runtime/edge-test-'));
const exe='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const edge=spawn(exe,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{windowsHide:true,stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const root='http://127.0.0.1:'+process.argv[2];
let ws; const errors=[];
try{
const file=dir+'/DevToolsActivePort';
for(let i=0;i<100&&!fs.existsSync(file);i++) await delay(200);
const port=fs.readFileSync(file,'utf8').split(/\s/)[0];
const tab=(await (await fetch('http://127.0.0.1:'+port+'/json')).json()).find(t=>t.type==='page');
ws=new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0, pending=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)pending.get(m.id)(m.result);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)};
const send=(method,params={})=>new Promise(r=>{pending.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
await send('Runtime.enable');
await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
async function ev(expression){
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(r?.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);
 return r?.result.value;
}
async function wait(expr){
 for(let i=0;i<120;i++){if(await ev(expr))return;await delay(200)}
 throw Error(expr+' '+await ev('document.body.innerText.slice(0,900)'));
}
async function open(route){
 await send('Page.navigate',{url:root+'/'+route});
 await wait('location.pathname==="/'+route.split('?')[0]+'"&&document.readyState==="complete"&&document.querySelector("h1")!==null');
 await delay(450);
 console.log(route,await ev('document.querySelector("h1").textContent'));
 await ev("window.q=s=>document.querySelector(s);window.fill=(s,v)=>{const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};window.click=t=>[...document.querySelectorAll('button,summary')].find(b=>b.innerText.includes(t)).click();true");
}
await open('');
assert.equal(await ev("document.querySelectorAll('#workspace-sidebar-nav a').length"),6);
await open('audiences');
await wait("q('a[href*=cohort]') && !!q('#activity table')");
const link=await ev("q('a[href*=cohort]').getAttribute('href')");
await open(link.slice(1));
await wait("document.body.innerText.includes('as a note to this draft')");
await ev("click('as a note');[...document.querySelectorAll('#draft input')].forEach((el,i)=>{el.id='d'+i;fill('#d'+i,['Journey QA','Retail',25000,7][i])})");
await ev("q('#strategy article:last-child button').click()");
await ev("click('Save draft')");
await wait("document.body.innerText.includes('Draft saved in this browser')");
const saved=await ev("JSON.parse(localStorage.getItem('adintel.campaignDraft.v1'))");
assert.equal(saved.strategy,'Uplift-informed');
assert.equal(saved.audienceSegment,link.split('=')[1]);
await open('campaigns');
await wait("q('#draft input').value==='Journey QA' && !!q('#decision tbody tr')");
await ev("click('Use editor budget');fill('#decision-cost','10');fill('#decision-minimum','150')");
await ev("click('Check the plan')");
await wait("!!q('[data-state=supported]')");
await ev("fill('#decision-minimum','250')");
await ev("click('Check the plan')");
await wait("!!q('[data-state=pilot_threshold]')");
await ev("fill('#decision-budget','24999')");
await ev("click('Check the plan')");
await wait("!!q('[data-state=pilot_cap]')");
await ev("click('Campaign Copilot');fill('textarea','budget INR 25000, INR 10 per person reached, at least 150 extra website visits')");
await ev("click('Review draft')");
await wait("document.body.innerText.includes('Confirm and check')");
await ev("click('Confirm and check')");
await wait("!!q('[data-state=supported]')");
console.log('PASS audience handoff, saved strategy, evidence gates and Copilot');
await open('simulator');
await wait("q('input[type=number]').value==='25000'");
await ev("[...document.querySelectorAll('.work-slider input[type=number]')].forEach((el,i)=>{el.id='a'+i;if(i)fill('#a'+i,[0,100,2,50][i])})");
await ev("click('Save hypothetical')");
await wait("q('#saved').innerText.includes('7,500')");
await ev("fill('.work-slider input[type=text]','Second scenario');fill('#a3',0)");
await ev("click('Save hypothetical')");
await wait("document.querySelectorAll('#saved tbody tr').length===2");
await open('predict');
await ev("fill('[name=seconds]',20);fill('[name=tab]',1);fill('[name=at]','2022-05-08T10:00')");
await ev("click('Predict with logistic')");
await wait("document.body.innerText.includes('Signed feature contributions')");
await ev("fill('[name=seconds]',21)");
assert.equal(await ev("q('.result')"),null);
await open('models');
await wait("document.body.innerText.includes('DeepFM') && !!q('#serving tbody tr')");
await ev("click('Download benchmark CSV')");
await wait("document.body.innerText.includes('Prepared verified metrics')");
for(let i=0;i<100&&!fs.existsSync(dir+'/AdIntel-verified-model-metrics.csv');i++)await delay(100);
const csv=fs.readFileSync(dir+'/AdIntel-verified-model-metrics.csv','utf8');
assert(csv.includes('KuaiRand') && csv.includes('Criteo') && !csv.includes(saved.name));
console.log('PASS simulator, prediction, explanation and verified CSV');
await send('Network.enable');
await send('Network.setBlockedURLs',{urls:['*/criteo-campaign-decision']});
await open('campaigns');
await wait("document.body.innerText.includes('Decision unavailable')");
assert.equal(await ev("q('[data-state]')"),null);
await send('Network.setBlockedURLs',{urls:[]});
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
for(const route of ['','audiences','campaigns','simulator','predict','models']){
 await open(route);
 await delay(1100);
 assert.equal(await ev("document.querySelectorAll('#workspace-sidebar-nav [aria-current=page]').length"),1);
 assert.equal(await ev("document.documentElement.scrollWidth"),390,route);
}
assert.deepEqual(await ev("JSON.parse(localStorage.getItem('adintel.campaignDraft.v1'))"),saved);
assert.equal(await ev("JSON.parse(localStorage.getItem('adintel.simulations.v1')).length"),2);
assert.deepEqual(errors,[]);
console.log('PASS unavailable state, mobile routes and preserved draft');
}finally{ws?.close();edge.kill()}
