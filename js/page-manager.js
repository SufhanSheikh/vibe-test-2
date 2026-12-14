let selectedId=null;
const form=document.getElementById("page-form");
async function loadPages(){const r=await api("/api/admin/pages");const pages=await r.json();document.getElementById("page-list").innerHTML=pages.map(p=>`<tr><td>${escapeHtml(p.title)}</td><td>${escapeHtml(p.slug)}</td><td>${p.status}</td><td><button onclick="editPage(${p.id},${JSON.stringify(p.title)},${JSON.stringify(p.slug)},${JSON.stringify(p.content||p.draft||"")})">Edit</button> <button onclick="deletePage(${p.id})">Delete</button></td></tr>`).join("")}
window.editPage=(id,title,slug,content)=>{selectedId=id;form.title.value=title;form.slug.value=slug;form.content.value=content};
window.deletePage=async id=>{if(!confirm("Delete this page?"))return;await api(`/api/admin/pages/${id}`,{method:"DELETE",body:{}});loadPages()};
form.addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(form);const body={title:f.get("title"),slug:f.get("slug"),content:f.get("content"),draft:f.get("content"),status:"published"};const r=selectedId?await api(`/api/admin/pages/${selectedId}`,{method:"PUT",body}):await api("/api/admin/pages",{method:"POST",body});if(r.ok){selectedId=null;form.reset();loadPages()}else alert((await r.json()).error)});
function escapeHtml(v){const d=document.createElement("div");d.textContent=v||"";return d.innerHTML}loadPages();
