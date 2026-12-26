const configUrl='./employer-auth-config.json';
const origin='https://osmfsofvjifkqnpjzehw.supabase.co';
export function sdk(){
 return new Promise((ok,fail)=>{
  const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';
  const timer=setTimeout(()=>{s.remove();fail(Error('sdk'))},12000);
  s.onload=()=>{clearTimeout(timer);ok(window.supabase)};s.onerror=()=>{clearTimeout(timer);fail(Error('sdk'))};document.head.append(s);
 });
}
export async function connect(){
 const r=await fetch(configUrl,{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('config');
 const c=await r.json();if(c.mode!=='production'||c.supabaseUrl!==origin||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(c.publishableKey))throw Error('config');
 if(c.launchAccountDetailsEnabled!==true)return {enabled:false};
 const lib=await sdk(), api=lib.createClient(c.supabaseUrl,c.publishableKey,{auth:{storageKey:'recruithub-employer-auth',flowType:'implicit',detectSessionInUrl:false}});
 const session=must(await api.auth.getSession()).session;
 if(!session)return {enabled:true,api,user:null};
 const user=must(await api.auth.getUser()).user;
 return {enabled:true,api,user};
}
export function must(result){if(result.error)throw result.error;return result.data}
export function onSignOut(api,callback){api.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')callback()})}
