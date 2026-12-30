import {retrySafeWriter} from "./retry-writes.js";
import {App} from "@modelcontextprotocol/ext-apps";
import {OpenAIExtensions} from "@openai/mcp-extensions/app";
const app=new App({name:"One Click workspace",version:"1.1.0"},{});
const extensions=new OpenAIExtensions(app);
const byId=id=>document.getElementById(id);
const serviceConfiguration=JSON.parse(document.getElementById("service-configuration")?.textContent??"{}");
if(serviceConfiguration.reviewMode){const notice=document.createElement("p");notice.className="status";notice.textContent="Review release: synthetic accounts only. Customer sign-up and payments are disabled.";document.querySelector("header").prepend(notice);}
let access=null,result=null,busy=false,hostReady=false,fullReady=serviceConfiguration.fullModeReady===true,selectedProject=null,knowledgeVersion=0,expiryTimer=null,pendingDraftAccess=false;
function controls(){document.querySelectorAll("button").forEach(b=>b.disabled=busy||!hostReady);byId("connect").disabled=busy||!hostReady||!fullReady;
 const noTickets=access && (!access.fullMode || access.ticketsRemaining===0);
 byId("ticket-form").querySelector("button").disabled=busy||!hostReady||Boolean(noTickets);}
function status(text){byId("status").textContent=text;}
function theme(){const context=app.getHostContext();for(const [key,value] of Object.entries(context?.styles?.variables??{}))if(typeof value==="string")document.documentElement.style.setProperty(key,value);const insets=context?.safeAreaInsets;if(insets)document.body.style.padding=`${Math.max(16,insets.top??0)}px ${Math.max(16,insets.right??0)}px ${Math.max(16,insets.bottom??0)}px ${Math.max(16,insets.left??0)}px`;}
function refreshExpiredAccess(){
 if(busy){expiryTimer=setTimeout(refreshExpiredAccess,250);return;}
 // Stop showing stale Full controls even if the host cannot refresh the session.
 if(access?.state==="trial_active")renderAccess({...access,state:"trial_expired",fullMode:false,ticketsRemaining:0});
 void action(async()=>renderAccess(await call("oneclick_get_full_access")));
}
function renderAccess(a){
 if(expiryTimer!==null)clearTimeout(expiryTimer);
 if(a.state==="trial_active"){
  const remaining=Date.parse(a.trial?.expiresAt)-Date.now();
  if(Number.isFinite(remaining)&&remaining>0)expiryTimer=setTimeout(refreshExpiredAccess,remaining+20);
  else a={...a,state:"trial_expired",fullMode:false,ticketsRemaining:0};
 }
 access=a;
 // Software entitlement is independent of the remaining human support balance.
 const full=a.fullMode===true;
 byId("full-fields").hidden=!full;
 byId("goal").maxLength=full?200:240;
 byId("save-project").hidden=!full||result?.tier!=="full"||!result?.projectInput;
 byId("trial-consent").hidden=a.state!=="trial_eligible"||!a.trialAvailable;
 if(byId("trial-consent").hidden)byId("accept-trial").checked=false;
 byId("connect").hidden=Boolean(a.trialAvailable);
 byId("connect").textContent="Refresh account access";
 byId("prepare").textContent=full?"Prepare Full Mode brief":"Prepare website brief";
 const balance=a.ticketsRemaining===0
  ?"No support tickets remain. All other Full Mode features are available."
  :String(a.ticketsRemaining)+(a.ticketsRemaining===1?" support ticket remains.":" support tickets remain.");
 byId("support-balance").textContent=full?balance:"Support requests need active Full Mode access.";
 byId("availability").textContent=a.state==="trial_active"
  ?"Your Full Mode trial ends "+new Date(a.trial.expiresAt).toLocaleString()+". "+balance
  :a.state==="paid"?"Full Mode is active. "+balance
  :a.state==="trial_used"?"This account has already used its trial. Basic briefs are available."
  :a.state==="trial_expired"?"Your trial has ended. Your saved projects remain in your account. You can still prepare Basic briefs."
  :a.trialAvailable?"Your trial starts only when you confirm.":"Full Mode is currently unavailable for this account.";
}
async function call(name,args={}){const r=await app.callServerTool({name,arguments:args});if(r.isError){const message=r.structuredContent?.message??r.content?.find(item=>item.type==="text"&&typeof item.text==="string")?.text;throw Error(typeof message==="string"&&message.trim()?message.slice(0,500):"The request could not be completed. Please try again.");}return r.structuredContent;}
const write=retrySafeWriter(call);
function showDraft(draft){
 if(typeof draft?.lovable?.initial_message!=="string")return;
 result=draft;const brief=draft.brief??{},project=draft.projectInput??{};
 const values={"business-name":brief.businessName??brief.business_name??project.business_name,"industry":brief.businessType??brief.industry??project.business_type,"goal":brief.primaryGoal??brief.primary_goal??project.primary_goal,"brand":brief.brandVibe??brief.brand_vibe??project.brand_vibe,"location":brief.location??project.location,"audience":brief.targetAudience??brief.target_audience,"requirements":brief.extraNotes??brief.extra_notes??project.extra_notes,"layout":brief.selectedLayout??brief.layout??"simple-linear","preset":brief.preset,"reference":brief.referenceUrl??brief.reference_url,"headline":brief.selectedHeadline??brief.headline,"cta":brief.selectedCta??brief.call_to_action};
 for(const [id,value] of Object.entries(values))byId(id).value=typeof value==="string"?value:"";
 byId("services").value=Array.isArray(brief.services)?brief.services.filter(v=>typeof v==="string").join("\n"):"";
 const images=brief.imageUrls??project.image_urls;byId("images").value=Array.isArray(images)?images.filter(v=>typeof v==="string").join("\n"):"";
 byId("result").textContent=draft.lovable.initial_message+(typeof draft.lovable.project_knowledge==="string"?"\n\nPROJECT KNOWLEDGE DRAFT\n"+draft.lovable.project_knowledge:"");byId("result").hidden=false;byId("result-empty").hidden=true;byId("add-to-chat").hidden=false;byId("save-project").hidden=!access?.fullMode||draft.tier!=="full"||!draft.projectInput;status("Your brief is ready to review.");
}
function refreshDraftAccess(){if(!pendingDraftAccess||busy||!hostReady||!fullReady)return;pendingDraftAccess=false;void action(async()=>renderAccess(await call("oneclick_get_full_access")));}
async function action(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){status(e.message||"The request could not be completed. Please try again.");}finally{busy=false;controls();refreshDraftAccess();}}
for(const button of document.querySelectorAll("[data-view]"))button.addEventListener("click",()=>{document.querySelectorAll(".view").forEach(v=>v.hidden=v.id!==button.dataset.view);document.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-selected",String(b===button)));});
byId("connect").addEventListener("click",()=>action(async()=>{if(!fullReady)throw Error("Full Mode connection is not available in this preview yet.");renderAccess(await call("oneclick_get_full_access"));status("One Click account connected.");}));
byId("start-trial").addEventListener("click",()=>action(async()=>{
 if(access?.state!=="trial_eligible"||!access.trialAvailable)return;
 if(!byId("accept-trial").checked)throw Error("Please confirm the trial duration and support allowance.");
 renderAccess(await call("oneclick_start_full_trial",{accept_trial_terms:true,policy_version:"oneclick.full-trial.v1"}));
 status(access.state==="trial_active"?"Your 3-day Full Mode trial is active.":byId("availability").textContent);
}));
byId("brief-form").addEventListener("submit",event=>{event.preventDefault();action(async()=>{const form=Object.fromEntries(new FormData(event.currentTarget));const args={industry:form.industry,primary_goal:form.primary_goal,...(form.business_name?{business_name:form.business_name}:{}),...(form.brand_vibe?{brand_vibe:form.brand_vibe}:{}),...(form.services.trim()?{services:form.services.split("\n").map(s=>s.trim()).filter(Boolean)}:{})};if(access?.fullMode){if(!form.business_name.trim()||!form.location.trim()||!form.brand_vibe.trim())throw Error("Full Mode needs a business name, location and brand feel supplied by you.");Object.assign(args,{location:form.location,target_audience:form.target_audience,extra_notes:form.extra_notes,layout:form.layout,...(form.preset?{preset:form.preset}:{}),...(form.reference_url.trim()?{reference_url:form.reference_url.trim()}:{}),...(form.headline.trim()?{headline:form.headline.trim()}:{}),...(form.call_to_action.trim()?{call_to_action:form.call_to_action.trim()}:{}),image_urls:form.image_urls.split("\n").map(v=>v.trim()).filter(Boolean)});}showDraft(await call(access?.fullMode?"oneclick_prepare_full_draft":"oneclick_prepare_basic_draft",args));});});
byId("add-to-chat").addEventListener("click",()=>action(async()=>{if(!result)return;if(extensions.modelContext)await extensions.modelContext.update({content:[{type:"text",text:byId("result").textContent}],structuredContent:{tier:result.tier,reviewed:true}});else await app.updateModelContext({content:[{type:"text",text:byId("result").textContent}]});status("Reviewed brief added to this conversation.");}));
byId("save-project").addEventListener("click",()=>action(async()=>{if(!result?.projectInput)throw Error("Prepare a Full Mode brief before saving.");const saved=await write("oneclick_save_project",{project:result.projectInput});status("Project saved to your One Click account.");}));
byId("load-projects").addEventListener("click",()=>action(async()=>{const {items}=await call("oneclick_list_projects");const container=byId("project-results");container.replaceChildren();if(!items.length)container.textContent="You have no saved projects yet.";for(const project of items){const row=document.createElement("div");row.className="actions";const button=document.createElement("button");button.textContent=project.business_name;button.addEventListener("click",()=>action(async()=>{clearBranding();selectedProject=project;byId("project-detail").hidden=true;byId("project-title").textContent=project.business_name;const {items}=await call("oneclick_get_knowledge_base",{project_id:project.id});knowledgeVersion=items[0]?.version??0;byId("knowledge-content").value=items[0]?.content??(`# Project knowledge: ${project.business_name}\n\nBusiness type: ${project.business_type}\nLocation: ${project.location}\nGoal: ${project.primary_goal}\nBrand: ${project.brand_vibe}\n\nOwner notes\n${project.extra_notes??"Add verified content and contact details."}\n\nDeveloper insights\n${project.build_insights??"Review and verify implementation requirements before launch."}`);byId("project-detail").hidden=false;status("Project opened.");}));row.append(button);container.append(row);}}));
byId("load-tickets").addEventListener("click",()=>action(async()=>{const {items}=await call("oneclick_list_support_tickets");const container=byId("ticket-results");container.replaceChildren();if(!items.length)container.textContent="You have no support requests yet.";for(const ticket of items){const row=document.createElement("p");row.textContent=ticket.subject+" — "+ticket.status;container.append(row);}}));
byId("ticket-form").addEventListener("submit",event=>{event.preventDefault();action(async()=>{if(access&&(!access.fullMode||access.ticketsRemaining===0))throw Error(byId("support-balance").textContent);const input=Object.fromEntries(new FormData(event.currentTarget));await write("oneclick_create_support_ticket",input);status("Support ticket submitted.");try{renderAccess(await call("oneclick_get_full_access"));}catch{status("Support ticket submitted. Refresh your account access to check the balance.");}});});
app.addEventListener("hostcontextchanged",theme);
app.addEventListener("toolresult",params=>{const draft=params.structuredContent;if(typeof draft?.lovable?.initial_message==="string"){showDraft(draft);if(draft.tier==="full"){pendingDraftAccess=true;refreshDraftAccess();}return;}if(params.structuredContent?.workspace){fullReady=Boolean(params.structuredContent.fullModeReady);controls();status(fullReady?"Prepare a brief or connect your One Click account for Full Mode.":"Website briefs are available. Full Mode is awaiting service activation.");}});
controls();
void app.connect().then(()=>{hostReady=true;theme();controls();if(result)status("Your brief is ready to review.");else status(fullReady?"Prepare a brief or connect your One Click account for Full Mode.":"Website briefs are available. Full Mode is awaiting service activation.");refreshDraftAccess();}).catch(()=>status("Open this workspace inside the One Click plugin in ChatGPT."));

byId("save-knowledge").addEventListener("click",()=>action(async()=>{if(!selectedProject)return;const content=byId("knowledge-content").value;if(!content.trim())throw Error("Add project knowledge before saving.");const saved=await write("oneclick_save_knowledge_base",{project_id:selectedProject.id,content,expected_version:knowledgeVersion},"id");knowledgeVersion=saved.version;status("Knowledge base saved.");}));
byId("load-handoff").addEventListener("click",()=>action(async()=>{if(!selectedProject)return;const handoff=await call("oneclick_get_handoff",{project_id:selectedProject.id});byId("project-output").textContent=handoff.sections.map(([title,text])=>title+"\n"+text).join("\n\n")+"\n\nLaunch checklist\n"+handoff.checklist.join("\n");byId("project-output").hidden=false;status("Developer handoff pack prepared.");}));
function showSvgExport(preview,kit){
  const filename=(kit.businessName.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,60)||"oneclick")+"-logo.svg";
  const link=document.createElement("a");
  const url=URL.createObjectURL(new Blob([kit.logoSvg],{type:"image/svg+xml;charset=utf-8"}));
  const guidance=document.createElement("p");
  guidance.textContent="To save manually, right-click or press and hold the SVG link and choose Save link as. You can also select the SVG source below.";
  link.textContent="SVG link for Save link as";
  link.href=url;
  link.download=filename;
  link.addEventListener("click",event=>{
    event.preventDefault();
    status(guidance.textContent);
  });
  const notice=document.createElement("p");
  notice.setAttribute("role","status");
  if(app.getHostCapabilities()?.downloadFile){
    const button=document.createElement("button");
    button.type="button";
    button.textContent="Download editable SVG";
    button.addEventListener("click",()=>action(async()=>{
      notice.textContent="Requesting the SVG download...";
      try{
        const result=await app.downloadFile({contents:[{
          type:"resource", resource:{uri:"file:///"+filename,mimeType:"image/svg+xml",text:kit.logoSvg}
        }]},{timeout:30000});
        notice.textContent=result.isError
          ?"Download declined or cancelled. You can still save the SVG manually."
          :"Download request accepted. Check your downloads for "+filename+".";
      }catch{
        notice.textContent="The download could not be confirmed. Check your downloads before saving manually.";
      }
    }));
    preview.append(button);
  }
  const select=document.createElement("button");
  select.type="button";
  select.textContent="Select SVG source";
  const svgSource=document.createElement("textarea");
  svgSource.readOnly=true;
  svgSource.setAttribute("aria-label","Editable SVG source");
  svgSource.value=kit.logoSvg;
  svgSource.hidden=true;
  select.addEventListener("click",()=>{
    svgSource.hidden=false;
    svgSource.focus();
    svgSource.select();
    notice.textContent="Copy the selected text and save it as "+filename+".";
  });
  preview.append(notice,guidance,link,select,svgSource);
}
function clearBranding(){
  const preview=byId("brand-preview");
  const previous=preview.querySelector("a[download]");
  if(previous)URL.revokeObjectURL(previous.href);
  preview.replaceChildren();
  preview.hidden=true;
  byId("project-output").textContent="";
  byId("project-output").hidden=true;
}
byId("create-branding").addEventListener("click",()=>action(async()=>{if(!selectedProject)return;const kit=await write("oneclick_create_brand_kit",{project_id:selectedProject.id,palette:byId("palette").value},"id");const preview=byId("brand-preview");clearBranding();const logo=document.createElement("div");logo.textContent=kit.monogram;logo.style.cssText="width:112px;height:112px;border-radius:24px;display:grid;place-items:center;font-size:36px;font-weight:700;color:#fff;margin-top:16px";if(/^#[a-f0-9]{6}$/i.test(kit.palette.primary))logo.style.background=kit.palette.primary;preview.append(logo);const description=document.createElement("p");description.textContent="Colours: "+Object.entries(kit.palette).map(([name,value])=>name+" "+value).join(", ")+". Headings: "+kit.typography.heading+". Body: "+kit.typography.body+".";preview.append(description);
showSvgExport(preview,kit);preview.hidden=false;byId("project-output").textContent=kit.guidelines+"\n\nEditable SVG source\n"+kit.logoSvg;byId("project-output").hidden=false;status("Editable brand kit saved to this project.");}));
