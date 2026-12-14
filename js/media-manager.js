const form=document.getElementById("media-form");
form.addEventListener("submit",async e=>{e.preventDefault();const fd=new FormData(form);const r=await api("/api/admin/media",{method:"POST",body:fd,headers:{}});if(r.ok){form.reset();loadMedia()}else alert((await r.json()).error)});
async function loadMedia(){const r=await api("/api/admin/media");const items=await r.json();document.getElementById("media-grid").innerHTML=items.map(i=>`<article class="stat"><img src="/uploads/${i.filename}" style="width:100%;height:140px;object-fit:cover;border-radius:8px"><strong style="font-size:14px">${escapeHtml(i.original_name)}</strong><button onclick="deleteMedia(${i.id})">Delete</button></article>`).join("")||"<p>No media uploaded.</p>"}
window.deleteMedia=async id=>{if(!confirm("Delete this image?"))return;await api(`/api/admin/media/${id}`,{method:"DELETE",body:{}});loadMedia()};
function escapeHtml(v){const d=document.createElement("div");d.textContent=v||"";return d.innerHTML}loadMedia();
