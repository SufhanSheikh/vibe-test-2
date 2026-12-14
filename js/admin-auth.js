async function api(path, options={}) {
  const session = await fetch("/api/admin/session").then(r=>r.json()).catch(()=>({authenticated:false}));
  const csrfToken = session.csrfToken;
  const headers = { ...(options.headers || {}) };
  if (options.body && typeof options.body !== "string") { headers["Content-Type"]="application/json"; options.body=JSON.stringify(options.body); }
  if (csrfToken) headers["X-CSRF-Token"]=csrfToken;
  const response = await fetch(path,{...options,headers});
  if (response.status===401 && location.pathname!=="/admin/login") { location.href="/admin/login"; throw new Error("Unauthorized"); }
  return response;
}

window.api = api;
const loginForm=document.getElementById("login-form");
if(loginForm){
  loginForm.addEventListener("submit",async(e)=>{
    e.preventDefault();
    const form=new FormData(loginForm);
    const r=await fetch("/api/admin/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:form.get("username"),password:form.get("password")})});
    const data=await r.json();
    if(r.ok) location.href="/admin/dashboard";
    else document.getElementById("login-error").textContent=data.error||"Login failed";
  });
}
const logout=document.getElementById("logout");
if(logout) logout.addEventListener("click",async()=>{await api("/api/admin/logout",{method:"POST",body:{}});location.href="/admin/login";});
