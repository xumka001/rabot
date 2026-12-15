const $=id=>document.getElementById(id);
const origin='https://osmfsofvjifkqnpjzehw.supabase.co';
const mode=document.body.dataset.access;
const target=new URL(location.href);
const token=mode==='activate'?target.searchParams.get('token_hash'):null;
if(mode==='activate'&&target.search){
  history.replaceState(null,'',target.pathname);
}
const status=message=>{$('status').textContent=message;};
const link='./employer-account.html?lang=ru';
function sdk(){
 return new Promise((ok,fail)=>{
   const s=document.createElement('script');
   s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
   s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
   s.crossOrigin='anonymous';s.onload=()=>ok(window.supabase);s.onerror=fail;
   document.head.append(s);
 });
}
async function client(auth){
 const r=await fetch('./employer-auth-config.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('config');
 const c=await r.json();
 if(c.mode!=='production'||c.supabaseUrl!==origin||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(c.publishableKey))throw Error('config');
 return (await sdk()).createClient(c.supabaseUrl,c.publishableKey,{auth:{detectSessionInUrl:false,...auth}});
}
async function admin(){
 try{
  const c=await client({storageKey:'recruithub-employer-auth',flowType:'implicit'});
  const s=await c.auth.getSession();
  if(!s.data?.session){status('Войди, чтобы открыть админку.');return;}
  const u=await c.auth.getUser();
  if(u.error||!u.data?.user){status('Войди, чтобы открыть админку.');return;}
  const a=await c.rpc('rh_admin_access');
  if(a.error||a.data!==true){status('Доступ есть только у владельца RecruitHub.');return;}
  const accounts=await c.rpc('rh_admin_accounts');
  if(accounts.error||!Array.isArray(accounts.data))throw Error('accounts');
  for(const entry of accounts.data){
    const row=document.createElement('li');
    const label=entry.role==='recruiter'?'Рекрутер':'Работодатель';
    const states={verified:'Проверена',rejected:'Отклонена',pending:'Ожидает проверки'};
    row.textContent=entry.display_name+' · '+label+(entry.verification_status?' · '+(states[entry.verification_status]||'Не проверена'):'');
    $('accounts').append(row);
  }
  $('count').textContent=accounts.data.length?'Аккаунты · до 50 записей':'Аккаунтов пока нет';
  $('admin-view').hidden=false;status('');
  c.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.replace(link);});
 }catch{status('Не удалось подключиться. Обнови страницу или вернись ко входу.');}
}
function activate(){
 if(!token||!/^[a-zA-Z0-9_-]{20,128}$/.test(token)){status('Открой ссылку из письма-приглашения RecruitHub.');return;}
 status('');
 const f=$('activation'), button=$('accept');
 let c,verifiedId;
 f.hidden=false;
 f.addEventListener('submit',async e=>{
   e.preventDefault();if(button.disabled)return;
   const p=$('pass'), q=$('confirm');
   if([...p.value].length<12){status('Пароль должен содержать не менее 12 символов.');return;}
   if(p.value!==q.value){status('Пароли не совпадают.');q.focus();return;}
   button.disabled=true;status('Активируем доступ…');
   try{
    c??=await client({storageKey:'recruithub-invitation',persistSession:false,autoRefreshToken:false,flowType:'implicit'});
    if(!verifiedId){
      const res=await c.auth.verifyOtp({token_hash:token,type:'invite'});
      if(res.error||!res.data?.session||!res.data?.user){f.hidden=true;status('Приглашение недействительно или истекло. Попроси новое.');return;}
      verifiedId=res.data.user.id;
    }
    const check=await c.auth.getUser();
    if(check.error||check.data?.user?.id!==verifiedId)throw Error('session');
    const result=await c.auth.updateUser({password:p.value});
    if(result.error){status('Не удалось сохранить пароль. Попробуй более длинный пароль и повтори.');return;}
    f.hidden=true;status('Пароль сохранён. Теперь можно войти.');
    try{await c.auth.signOut({scope:'local'});}catch{}
   }catch{status('Не удалось завершить подключение. Попробуй ещё раз.');}
   finally{p.value='';q.value='';button.disabled=false;}
 });
}
if(mode==='admin')admin();
else if(mode==='activate')activate();
