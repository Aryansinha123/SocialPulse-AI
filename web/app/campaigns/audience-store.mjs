// One atomic record per browser account and campaign. Reject stale tab writes.
function browserStore(scope, campaign, action = "read", version, data) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("adintel.audiences", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("datasets");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("datasets", action === "read" ? "readonly" : "readwrite");
      const store = tx.objectStore("datasets");
      const key = [scope, campaign];
      const current = store.get(key);
      let result;
      current.onsuccess = () => {
        result = current.result;
        if (action === "read") return;
        if (version !== result?.version) { tx.abort(); return; }
        if (action === "delete") {
          store.delete(key);
          result = undefined;
        } else {
          result = { ...data, version: crypto.randomUUID(), savedAt: new Date().toISOString() };
          store.put(result, key);
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || Error("Stale version"));
      db.close();
    };
  });
}

async function remote(campaign, method="GET", input) {
  const response=await fetch("/api/audience/"+encodeURIComponent(campaign),{method,cache:"no-store",credentials:"same-origin",...(input ? {headers:{"Content-Type":"application/json"},body:JSON.stringify(input)}:{})});
  const result=await response.json();
  if(!response.ok){const error=new Error(result.error||"Audience service unavailable.");error.status=response.status;throw error;}
  return result;
}
export async function audienceStore(scope,campaign,action="read",version,data) {
  // Unconfigured guest demo stays local; authenticated workspace uses MongoDB exclusively.
  if(scope==="guest")return browserStore(scope,campaign,action,version,data);
  if(action==="read") {
    const result=await remote(campaign);
    if(result.data||result.deleted)return result.data;
    // Migrate this account's previous browser record only if Mongo has no record.
    const previous=await browserStore(scope,campaign).catch(()=>null);
    if(!previous)return null;
    try {
      const saved=await remote(campaign,"PUT",{records:previous.records,version:null});
      await browserStore(scope,campaign,"delete",previous.version).catch(()=>{});
      return saved.data;
    }catch(error){
      if(error.status===409)return (await remote(campaign)).data;
      throw error;
    }
  }
  if(action==="delete")return (await remote(campaign,"DELETE",{version})).data;
  return (await remote(campaign,"PUT",{version:version??null,records:data.records})).data;
}
