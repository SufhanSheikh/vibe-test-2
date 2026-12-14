(async function () {
  const response = await fetch("/api/public");
  if (response.status === 503) { document.body.innerHTML = "<main style='min-height:100vh;display:grid;place-items:center'><h1>Website Maintenance</h1></main>"; return; }
  const data = await response.json();
  const theme = data.theme || {};
  const root = document.documentElement;
  const map = { primary:"--primary",accent:"--accent",background:"--background",header:"--header",footer:"--footer",text:"--text",headingFont:"--heading-font",bodyFont:"--body-font",headingSize:"--heading-size",paragraphSize:"--paragraph-size",buttonSize:"--button-size",borderRadius:"--radius",cardRadius:"--card-radius",shadow:"--shadow",sectionSpacing:"--spacing" };
  Object.entries(map).forEach(([key, css]) => { if (theme[key] != null) root.style.setProperty(css, ["headingSize","paragraphSize","buttonSize","shadow","sectionSpacing"].includes(key) ? `${theme[key]}px` : theme[key]); });
  document.querySelectorAll("[data-content]").forEach(el => { const value = data.content[el.dataset.content]; if (value) el.textContent = value; });
  const nav = document.getElementById("main-nav");
  if (nav) nav.innerHTML = (data.content.nav || []).map(item => `<a href="${item.href}">${item.label}</a>`).join("");
  const whatsapp = document.querySelector("[data-whatsapp]");
  if (whatsapp && data.content.whatsapp) whatsapp.href = `https://wa.me/${String(data.content.whatsapp).replace(/\D/g,"")}`;
  const grid = document.getElementById("services-grid");
  if (grid) grid.innerHTML = data.services.map(service => `<article class="service-card"><div class="service-icon">${(service.icon || "S").charAt(0)}</div><h3>${escapeHtml(service.name)}</h3><p>${escapeHtml(service.description)}</p>${service.price ? `<strong>${escapeHtml(service.price)}</strong>` : ""}</article>`).join("");
  const slug = location.pathname.replace(/^\/(?:page\/)?/,"").replace(/^\/+|\/+$/g,"");
  if (slug) {
    const page = data.pages.find(item => item.slug === slug);
    if (page) { document.title = `${page.title} | ${data.content.websiteName}`; document.getElementById("page-content").innerHTML = page.content; }
  }
  const menu = document.querySelector(".menu-toggle");
  if (menu) menu.addEventListener("click", () => nav?.classList.toggle("open"));
  function escapeHtml(value) { const div = document.createElement("div"); div.textContent = value; return div.innerHTML; }
})();
