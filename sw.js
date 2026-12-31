// Oddiy xizmat ishchisi: o'rnatish imkonini beradi. Har doim yangi sahifani internetdan oladi,
// internet bo'lmasa oxirgi saqlangan nusxani ko'rsatadi. Google Apps Script so'rovlariga tegmaydi.
const C = "tp-v3";
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)).catch(() => {}); return res; })
    .catch(() => caches.match(r).then(m => m || caches.match("./"))));
});

// Akt yuborish: sahifa yopilsa ham fonda davom etadi (ma'lumot IndexedDB da turadi)
/*AKJOB*/
let akj_c=null;
const akj_open=()=>akj_c||(akj_c=new Promise((res,rej)=>{const r=indexedDB.open("ish_akj",1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("jobs",{keyPath:"id"});d.createObjectStore("chunks")};r.onsuccess=()=>res(r.result);r.onerror=()=>{akj_c=null;rej(r.error)}}));
const akj_tx=(db,s,m,f)=>new Promise((res,rej)=>{const t=db.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)});
const akj_get=(db,s,k)=>akj_tx(db,s,"readonly",o=>o.get(k));
const akj_put=(db,s,v,k)=>akj_tx(db,s,"readwrite",o=>k===undefined?o.put(v):o.put(v,k));
const akj_all=db=>akj_tx(db,"jobs","readonly",o=>o.getAll());
const akj_clr=(db,id)=>akj_tx(db,"chunks","readwrite",o=>o.delete(IDBKeyRange.bound(id+":",id+":\uffff")));
const akj_del=(db,id)=>akj_tx(db,"jobs","readwrite",o=>o.delete(id)).then(()=>akj_clr(db,id));
const akj_claim=(db,id)=>new Promise((res,rej)=>{const t=db.transaction("jobs","readwrite"),o=t.objectStore("jobs");let out=null;const g=o.get(id);g.onsuccess=()=>{const j=g.result;if(j&&j.st!=="ok"&&!(j.st==="run"&&Date.now()-j.hb<12000)){j.st="run";j.err="";j.hb=Date.now();o.put(j);out=j}};t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error)});
async function akj_post(url,body,ms){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{method:"POST",body:JSON.stringify(body),signal:c.signal});clearTimeout(t);return await r.json()}catch(e){clearTimeout(t);return{ok:false,err:"Aloqa xatosi"}}}
async function akj_run(id){
 const db=await akj_open();let j=await akj_claim(db,id);if(!j)return;
 const reset=()=>{j.files.forEach(f=>f.ok=f.ok.map(()=>false));j.done=0;j.created=Date.now()};
 if(Date.now()-j.created>20*60e3&&!j.addTried)reset();
 await akj_put(db,"jobs",j);
 const hb=setInterval(()=>{j.hb=Date.now();akj_put(db,"jobs",j).catch(()=>{})},3000);
 const fin=async(st,err)=>{clearInterval(hb);j.st=st;j.err=err||"";j.hb=Date.now();await akj_put(db,"jobs",j).catch(()=>{})};
 const add=async()=>{j.addTried=1;await akj_put(db,"jobs",j).catch(()=>{});return akj_post(j.api,{action:"aktAdd",pin:j.pin,jid:j.id,mijoz:j.mijoz,shartnoma:j.shartnoma,tv:j.tv,re:j.re,fl:j.files.map(f=>({fname:f.fname,mime:f.mime,up:f.up,n:f.n}))},90000)};
 const ok=async()=>{j.done=j.total;await fin("ok");await akj_clr(db,id).catch(()=>{})};
 try{
  if(j.addTried){const q=await add();if(q&&q.ok){await ok();return}if(q&&q.err&&/uzildi/.test(q.err))reset();else{await fin("err",(q&&q.err)||"Aloqa xatosi");return}}
  const todo=[];j.files.forEach((f,k)=>f.ok.forEach((o,i)=>{if(!o)todo.push([k,i])}));let bad="";
  const worker=async()=>{while(!bad&&todo.length){const [k,i]=todo.shift(),f=j.files[k],d=await akj_get(db,"chunks",id+":"+k+":"+i);let g=false;
   for(let t=0;t<3&&!g;t++){const r=await akj_post(j.api,{action:"aktChunk",up:f.up,i,d},25000);g=!!(r&&r.ok);if(!g)await new Promise(z=>setTimeout(z,800*(t+1)))}
   if(!g){bad="Aloqa uzildi";return}f.ok[i]=true;j.done++;j.hb=Date.now();await akj_put(db,"jobs",j).catch(()=>{})}};
  await Promise.all([worker(),worker(),worker()]);
  if(bad){await fin("err",bad);return}
  const q=await add();
  if(q&&q.ok)await ok();else await fin("err",(q&&q.err)||"Aloqa xatosi");
 }catch(e){await fin("err",String(e&&e.message||e))}
}
/*AKJOB_END*/

self.addEventListener("message", e => { const d = e.data; if (d && d.t === "akrun") e.waitUntil(akj_run(d.id).catch(() => {})); });

// Push bildirishnomalar (Firebase). Ma'lumot-xabar keladi: {title, body, url}
self.addEventListener("push", e => {
  let d = {};
  try { const j = e.data && e.data.json(); d = (j && j.data) || j || {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || "Tushlik puli", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(L => {
    for (const c of L) if ("focus" in c) return c.focus();
    return self.clients.openWindow(u);
  }));
});
