(async()=>{
  const draftRes=await api("/api/admin/drafts"); const draft=await draftRes.json();
  const content={...draft.content}, theme={...draft.theme};
  const history=[], future=[];
  const ids=["websiteName","tagline","phone","whatsapp","email","address"];
  ids.forEach(id=>{const el=document.getElementById(id);el.value=content[id]||""});
  ["theme","primary","accent","background","header","footer","text","headingFont","bodyFont","headingSize","paragraphSize","buttonSize","borderRadius","cardRadius","sectionSpacing","animations"].forEach(key=>{const el=document.getElementById(key);if(!el)return;if(el.type==="checkbox")el.checked=theme[key]!==false;else el.value=theme[key]??""});
  function snapshot(){return JSON.stringify({content:{...content},theme:{...theme}})}
  let undoStack=[], redoStack=[];
  function pushHistory(){undoStack.push(snapshot()) ; if(undoStack.length>50)undoStack.shift();redoStack=[]}
  function applyLive(){
    document.querySelectorAll("[data-editor-value]").forEach(el=>el.textContent=el.dataset.editorValue);
    const frame=document.getElementById("preview");
    try{
      const css=(`
        :root{--primary:${theme.primary};--accent:${theme.accent};--background:${theme.background};--header:${theme.header};--footer:${theme.footer};--text:${theme.text};--heading-font:${theme.headingFont};--body-font:${theme.bodyFont};--heading-size:${theme.headingSize}px;--paragraph-size:${theme.paragraphSize}px;--button-size:${theme.buttonSize}px;--radius:${theme.borderRadius}px;--card-radius:${theme.cardRadius}px;--spacing:${theme.sectionSpacing}px}
      `);
      let style=frame.contentDocument.getElementById("admin-live-style");
      if(!style){style=frame.contentDocument.createElement("style");style.id="admin-live-style";frame.contentDocument.head.appendChild(style)}
      style.textContent=css;
    }catch{}
  }
  ids.forEach(id=>document.getElementById(id).addEventListener("input",e=>{pushHistory();content[id]=e.target.value}));
  ["theme","primary","accent","background","header","footer","text","headingFont","bodyFont","headingSize","paragraphSize","buttonSize","borderRadius","cardRadius","sectionSpacing","animations"].forEach(key=>{
    const el=document.getElementById(key);if(!el)return;
    el.addEventListener("input",()=>{pushHistory();theme[key]=el.type==="checkbox"?el.checked:(el.type==="range"?Number(el.value):el.value);["headingSize","paragraphSize","buttonSize","borderRadius","cardRadius","sectionSpacing"].forEach(k=>{const v=document.getElementById(k+"Value");if(v)v.textContent=(theme[k]||0)+" px"});applyLive()})
  });
  const presets={
    "navy-gold":{primary:"#15305b",accent:"#d4af37",background:"#f5f7fb",header:"#15305b",footer:"#0d203f",text:"#1c2b3a"},
    "modern-blue":{primary:"#2563eb",accent:"#60a5fa",background:"#ffffff",header:"#ffffff",footer:"#1e3a8a",text:"#1f2937"},
    "black-gold":{primary:"#111827",accent:"#d4af37",background:"#18181b",header:"#111827",footer:"#09090b",text:"#f4f4f5"},
    "royal-blue":{primary:"#1e40af",accent:"#2563eb",background:"#ffffff",header:"#1e40af",footer:"#172554",text:"#1e293b"}
  };
  document.getElementById("themePreset").addEventListener("change",e=>{const preset=presets[e.target.value];if(!preset)return;pushHistory();Object.assign(theme,preset);Object.keys(preset).forEach(k=>{document.getElementById(k).value=preset[k]});applyLive()});
  document.querySelectorAll(".tabs button").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll(".tabs button,.tool-pane").forEach(el=>el.classList.remove("active"));btn.classList.add("active");document.getElementById(btn.dataset.tab+"-pane").classList.add("active")}));
  function restore(state){const parsed=JSON.parse(state);Object.keys(content).forEach(k=>delete content[k]);Object.assign(content,parsed.content);Object.keys(theme).forEach(k=>delete theme[k]);Object.assign(theme,parsed.theme);ids.forEach(id=>document.getElementById(id).value=content[id]||"");["theme","primary","accent","background","header","footer","text","headingFont","bodyFont","headingSize","paragraphSize","buttonSize","borderRadius","cardRadius","sectionSpacing","animations"].forEach(key=>{const el=document.getElementById(key);if(!el)return;if(el.type==="checkbox")el.checked=theme[key]!==false;else el.value=theme[key]??""});applyLive()}
  document.getElementById("undo").addEventListener("click",()=>{if(!undoStack.length)return;redoStack.push(snapshot());restore(undoStack.pop())});
  document.getElementById("redo").addEventListener("click",()=>{if(!redoStack.length)return;undoStack.push(snapshot());restore(redoStack.pop())});
  document.getElementById("reset").addEventListener("click",async()=>{pushHistory();location.reload()});
  document.getElementById("saveDraft").addEventListener("click",async()=>{const r=await api("/api/admin/drafts/save",{method:"POST",body:{content,theme}});if(r.ok)alert("Draft saved privately")});
  document.getElementById("publish").addEventListener("click",async()=>{await api("/api/admin/drafts/save",{method:"POST",body:{content,theme}});const r=await api("/api/admin/publish",{method:"POST",body:{}});if(r.ok){document.getElementById("preview").src="/?published="+Date.now();alert("Changes published")}});
  document.getElementById("mobilePreview").addEventListener("click",()=>document.querySelector(".preview-area").classList.add("mobile"));
  document.getElementById("desktopPreview").addEventListener("click",()=>document.querySelector(".preview-area").classList.remove("mobile"));
  applyLive();
})();
