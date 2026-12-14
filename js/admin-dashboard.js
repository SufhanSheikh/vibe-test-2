(async()=>{
  const [session,pages,services,media,activity] = await Promise.all([
    api("/api/admin/session"),api("/api/admin/pages"),api("/api/admin/services"),api("/api/admin/media"),api("/api/admin/activity")
  ]);
  const pagesData=await pages.json(), servicesData=await services.json(), mediaData=await media.json(), activityData=await activity.json();
  document.getElementById("stats").innerHTML=[
    ["Website Pages",pagesData.length],["Active Services",servicesData.filter(s=>s.enabled).length],
    ["Media Files",mediaData.length],["Theme & Content","Live"]
  ].map(([label,value])=>`<article class="stat"><span>${label}</span><strong>${value}</strong></article>`).join("");
  document.getElementById("activity").innerHTML=activityData.map(item=>`<div class="activity-item"><strong>${escapeHtml(item.action)}</strong>${escapeHtml(item.details||"")}<time>${new Date(item.created_at).toLocaleString()}</time></div>`).join("")||"<p>No activity yet.</p>";
  function escapeHtml(value){const d=document.createElement("div");d.textContent=value;return d.innerHTML}
})();
