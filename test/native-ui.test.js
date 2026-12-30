import test from "node:test";
import assert from "node:assert/strict";
import {JSDOM,VirtualConsole} from "jsdom";
import {APP_HTML} from "../src/generated/native-ui.js";
import {webcrypto} from "node:crypto";
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check){for(let i=0;i<200;i++){if(check())return;await delay(10);}throw Error("Native workspace did not reach the expected state");}
test("real native SDK handshake delivers entrypoint context; trial requires consent and never charges automatically",async()=>{
 const calls=[],links=[],errors=[],outgoing=[];let expire,denyFirstTrial=true;let access={state:"trial_eligible",fullMode:false,trialAvailable:true,ticketsRemaining:0,offer:{continuation:{available:true}}};
 const virtualConsole=new VirtualConsole();virtualConsole.on("jsdomError",e=>errors.push(e.message));
 const dom=new JSDOM(APP_HTML,{url:"https://view.example.invalid/",runScripts:"dangerously",pretendToBeVisual:true,virtualConsole,beforeParse(w){
  const setTimer=w.setTimeout.bind(w);w.setTimeout=(fn,ms,...args)=>{if(ms>86400000){expire=fn;return 12345;}return setTimer(fn,ms,...args);};
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.ResizeObserver=class{observe(){}disconnect(){}};Object.defineProperty(w,"crypto",{value:webcrypto});
  const emit=data=>setTimeout(()=>w.dispatchEvent(new w.MessageEvent("message",{data,source:w})),0);
  w.postMessage=data=>{outgoing.push({method:data.method,keys:Object.keys(data)});
   if(data.method==="ui/initialize")emit({jsonrpc:"2.0",id:data.id,result:{protocolVersion:data.params.protocolVersion,hostInfo:{name:"SDK integration fixture",version:"1"},hostCapabilities:{serverTools:{},openLinks:{},updateModelContext:{}},hostContext:{theme:"light",displayMode:"fullscreen",availableDisplayModes:["inline","fullscreen"]}}});
   if(data.method==="ui/notifications/initialized")emit({jsonrpc:"2.0",method:"ui/notifications/tool-result",params:{content:[],structuredContent:{workspace:true,fullModeReady:true}}});
   if(data.method==="tools/call"){
    calls.push(data.params);const name=data.params.name;
    if(name==="oneclick_get_full_access"&&access.state==="trial_active")access={...access,state:"trial_expired",fullMode:false,ticketsRemaining:0};
    if(name==="oneclick_start_full_trial"&&denyFirstTrial){denyFirstTrial=false;emit({jsonrpc:"2.0",id:data.id,result:{isError:true,content:[{type:"text",text:"Host denied the requested write."}]}});return;}
    if(name==="oneclick_start_full_trial")access={...access,state:"trial_active",fullMode:true,trialAvailable:false,ticketsRemaining:25,trial:{expiresAt:new Date(Date.now()+259200000).toISOString()}};
    emit({jsonrpc:"2.0",id:data.id,result:{content:[],structuredContent:access}});
   }
   if(data.method==="ui/open-link"){links.push(data.params.url);emit({jsonrpc:"2.0",id:data.id,result:{}});}
  };
 }});
 try{
  const document=dom.window.document,button=id=>document.getElementById(id);
  await until(()=>!button("connect").disabled);
  assert.ok(document.body.textContent.includes("3-day Full Mode trial"));assert.ok(document.body.textContent.includes("No automatic charge"));assert.equal(calls.length,0);
  button("connect").click();await until(()=>!button("trial-consent").hidden&&!button("start-trial").disabled);
  assert.equal(calls[0].name,"oneclick_get_full_access");assert.equal(calls.filter(c=>c.name==="oneclick_start_full_trial").length,0);
  button("start-trial").click();await until(()=>button("status").textContent.includes("confirm the trial duration"));assert.equal(calls.filter(c=>c.name==="oneclick_start_full_trial").length,0);
  button("accept-trial").checked=true;button("start-trial").click();await until(()=>button("status").textContent==="Host denied the requested write."&&!button("start-trial").disabled);
  assert.equal(access.state,"trial_eligible");assert.equal(button("full-fields").hidden,true);assert.equal(calls.filter(c=>c.name==="oneclick_create_checkout").length,0);
  button("start-trial").click();await until(()=>!button("full-fields").hidden&&!button("prepare").disabled);
  const activation=calls.find(c=>c.name==="oneclick_start_full_trial");assert.deepEqual({...activation.arguments},{accept_trial_terms:true,policy_version:"oneclick.full-trial.v1"});assert.equal(calls.filter(c=>c.name==="oneclick_create_checkout").length,0);assert.equal(links.length,0);assert.equal(errors.length,0);assert.equal(button("checkout"),null);
  assert.match(button("availability").textContent,/25 support tickets remain/);
  assert.equal(button("trial-consent").hidden,true);
  expire();
  await until(()=>button("availability").textContent.includes("trial has ended")&&!button("prepare").disabled);
  assert.equal(button("checkout"),null);
  assert.equal(button("connect").hidden,false);
  assert.equal(button("trial-consent").hidden,true);
  assert.equal(button("full-fields").hidden,true);assert.equal(calls.filter(c=>c.name==="oneclick_create_checkout").length,0);assert.equal(links.length,0);
 }catch(e){throw new Error(e.message+"; status="+dom.window.document.getElementById("status").textContent+"; errors="+JSON.stringify(errors)+"; messages="+JSON.stringify(outgoing));}finally{dom.window.close();}
});

for(const state of ["paid","trial_active"]){
test(state+" with zero support tickets allows a Full brief save and keeps Basic ephemeral",async()=>{
 const calls=[],errors=[];let emit;
 const draft={tier:"full",brief:{businessName:"Paws",businessType:"Grooming",location:"Bristol",primaryGoal:"Bookings",brandVibe:"Calm",preset:"minimalist",referenceUrl:"https://example.com/",services:["Grooming"]},projectInput:{business_name:"Paws"},lovable:{initial_message:"<script>window.untrusted=true</script>Full brief",project_knowledge:"Separate knowledge"}};
 const virtualConsole=new VirtualConsole();virtualConsole.on("jsdomError",e=>errors.push(e.message));
 const html=APP_HTML.replace("<!-- SERVICE_CONFIGURATION -->",'<script type="application/json" id="service-configuration">{"fullModeReady":true}</script>');
 const dom=new JSDOM(html,{url:"https://view.example.invalid/",runScripts:"dangerously",pretendToBeVisual:true,virtualConsole,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.ResizeObserver=class{observe(){}disconnect(){}};
  emit=data=>setTimeout(()=>w.dispatchEvent(new w.MessageEvent("message",{data,source:w})),0);
  w.postMessage=data=>{
   if(data.method==="ui/initialize")emit({jsonrpc:"2.0",id:data.id,result:{protocolVersion:data.params.protocolVersion,hostInfo:{name:"SDK prepared-draft fixture",version:"1"},hostCapabilities:{serverTools:{},openLinks:{},updateModelContext:{}},hostContext:{theme:"light",displayMode:"fullscreen"}}});
   if(data.method==="ui/notifications/initialized")emit({jsonrpc:"2.0",method:"ui/notifications/tool-result",params:{content:[],structuredContent:draft}});
   if(data.method==="tools/call"){calls.push(data.params);emit({jsonrpc:"2.0",id:data.id,result:{content:[],structuredContent:{state,fullMode:true,trialAvailable:false,ticketsRemaining:0,trial:state==="paid"?null:{expiresAt:new Date(Date.now()+3600000).toISOString()}}}});}
  };
 }});
 try{
  const document=dom.window.document,el=id=>document.getElementById(id);
  await until(()=>!el("save-project").hidden&&!el("save-project").disabled);
  assert.equal(el("full-fields").hidden,false);
  assert.equal(el("ticket-form").querySelector("button").disabled,true);
  assert.equal(el("load-tickets").disabled,false);
  assert.match(el("support-balance").textContent,/No support tickets remain/);
  assert.equal(el("create-branding").disabled,false);
  assert.equal(el("save-knowledge").disabled,false);
  assert.equal(el("load-handoff").disabled,false);
  assert.match(el("result").textContent,/<script>window.untrusted=true<\/script>Full brief/);assert.match(el("result").textContent,/Separate knowledge/);assert.equal(dom.window.untrusted,undefined);assert.equal(el("business-name").value,"Paws");assert.equal(el("preset").value,"minimalist");assert.equal(el("reference").value,"https://example.com/");assert.equal(el("trial-consent").hidden,true);assert.deepEqual(calls.map(c=>c.name),["oneclick_get_full_access"]);
  emit({jsonrpc:"2.0",method:"ui/notifications/tool-result",params:{content:[],structuredContent:{tier:"basic",lovable:{initial_message:"Anonymous Basic brief"}}}});
  await until(()=>el("result").textContent==="Anonymous Basic brief");assert.equal(el("save-project").hidden,true);assert.equal(el("reference").value,"");assert.equal(el("services").value,"");assert.equal(calls.length,1);assert.equal(errors.length,0);
 }finally{dom.window.close();}
});
}

for(const mode of ["accepted","declined","failed","unsupported"]){
 test("SVG export via the native host: "+mode,async()=>{
  const requests=[],revoked=[],svg='<svg xmlns="http://www.w3.org/2000/svg"><text>OD</text></svg>';
  const data={
   oneclick_list_projects:{items:[{business_name:"One Click",id:"one"},{business_name:"Second",id:"two"}]},
   oneclick_get_knowledge_base:{items:[]},
   oneclick_create_brand_kit:{businessName:"One Click",logoSvg:svg,monogram:"OD",palette:{primary:"#234567"},typography:{heading:"A",body:"B"},guidelines:"Test"}
  };
  const dom=new JSDOM(APP_HTML,{url:"https://view.example.invalid/",runScripts:"dangerously",pretendToBeVisual:true,virtualConsole:new VirtualConsole(),beforeParse(w){
   w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.ResizeObserver=class{observe(){}disconnect(){}};
   Object.defineProperty(w,"crypto",{value:webcrypto});
   w.URL.createObjectURL=()=>"blob:https://view.example.invalid/logo";
   w.URL.revokeObjectURL=url=>revoked.push(url);
   w.postMessage=m=>{
    if(m.id===undefined)return;
    const response={jsonrpc:"2.0",id:m.id};
    if(m.method==="ui/initialize"){
     response.result={protocolVersion:m.params.protocolVersion,hostInfo:{name:"Export fixture",version:"1"},hostCapabilities:{serverTools:{},...(mode==="unsupported"?{}:{downloadFile:{}})},hostContext:{theme:"light",displayMode:"fullscreen"}};
    }else if(m.method==="tools/call"){
     response.result={content:[],structuredContent:data[m.params.name]};
    }else if(m.method==="ui/download-file"){
     requests.push(m.params.contents);
     if(mode==="failed")response.error={code:-32601,message:"Unavailable"};
     else response.result={isError:mode==="declined"};
    }else return;
    setTimeout(()=>w.dispatchEvent(new w.MessageEvent("message",{data:response,source:w})),0);
   };
  }});
  try{
   const doc=dom.window.document,find=s=>doc.querySelector(s);
   const click=async s=>{await until(()=>find(s)&&!find(s).disabled);find(s).click();};
   await click("[data-view=projects]");
   await click("#load-projects");
   await click("#project-results button");
   await until(()=>!find("#project-detail").hidden);
   await click("#create-branding");
   await until(()=>find("#brand-preview a[download]"));
   const preview=find("#brand-preview"),link=preview.querySelector("a"),notice=preview.querySelector("[role=status]");
   const button=Array.from(preview.querySelectorAll("button")).find(b=>b.textContent==="Download editable SVG");
   assert.equal(link.download,"one-click-logo.svg");
   if(mode==="unsupported"){
    assert.equal(button,undefined);
    link.click();
    assert.match(find("#status").textContent,/Save link as/);
    assert.equal(requests.length,0);
   }else{
    button.click();button.click();
    const expected={accepted:/request accepted/,declined:/declined or cancelled/,failed:/could not be confirmed/};
    await until(()=>expected[mode].test(notice.textContent));
    assert.deepEqual(JSON.parse(JSON.stringify(requests)),[[{type:"resource",resource:{uri:"file:///one-click-logo.svg",mimeType:"image/svg+xml",text:svg}}]]);
   }
   await click("#brand-preview button:last-of-type");
   assert.equal(preview.querySelector("textarea").value,svg);
   await click("#project-results .actions:last-child button");
   assert.deepEqual(revoked,[link.href]);
   assert.equal(preview.childElementCount,0);
   assert.equal(find("#project-output").textContent,"");
  }finally{dom.window.close();}
 });
}
