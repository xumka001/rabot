const strings={
 ru:['Восстановление пароля','Введи email аккаунта. На почту придёт ссылка, а не код.','Email','Отправить ссылку','Новый пароль','Повтори пароль','Сохранить пароль','Назад ко входу','Если аккаунт существует, проверь входящие и спам.','Пароль изменён. Войди с новым паролем.','Ссылка недействительна или устарела. Запроси новую.','В тестовой версии письма восстановления пока выключены.','Не удалось выполнить действие. Попробуй позже.','Пароли не совпадают.','Используй не менее 12 символов.','Придумай новый пароль для RecruitHub.','Загрузка…'],
 pl:['Odzyskiwanie hasła','Podaj e-mail konta. Otrzymasz link, nie kod.','E-mail','Wyślij link','Nowe hasło','Powtórz hasło','Zapisz hasło','Wróć do logowania','Jeśli konto istnieje, sprawdź skrzynkę i spam.','Hasło zmienione. Zaloguj się ponownie.','Link jest nieprawidłowy lub wygasł. Poproś o nowy.','Wysyłanie linków jest wyłączone w wersji testowej.','Operacja nie powiodła się. Spróbuj później.','Hasła się różnią.','Użyj co najmniej 12 znaków.','Ustaw nowe hasło do RecruitHub.','Ładowanie…'],
 en:['Password recovery','Enter the account email. We’ll send a link, not a code.','Email','Send link','New password','Repeat password','Save password','Back to sign in','If the account exists, check the inbox and spam folder.','Password changed. Sign in with the new password.','This link is invalid or expired. Request a new one.','Recovery emails are not enabled in the test version.','Could not complete the action. Try later.','Passwords do not match.','Use at least 12 characters.','Choose a new password for RecruitHub.','Loading…'],
 uk:['Відновлення пароля','Введи адресу облікового запису. На пошту надійде посилання, а не код.','Email','Надіслати посилання','Новий пароль','Повтори пароль','Зберегти пароль','Назад до входу','Якщо запис існує, перевір пошту та спам.','Пароль змінено. Увійди з новим паролем.','Посилання недійсне або застаріле. Запроси нове.','У тестовій версії листи відновлення поки вимкнено.','Не вдалося виконати дію. Спробуй пізніше.','Паролі не збігаються.','Використай щонайменше 12 символів.','Створи новий пароль для RecruitHub.','Завантаження…'],
 ro:['Recuperarea parolei','Introdu adresa contului. Vei primi un link, nu un cod.','E-mail','Trimite linkul','Parolă nouă','Repetă parola','Salvează parola','Înapoi la conectare','Dacă există contul, verifică mesajele primite și spamul.','Parola a fost schimbată. Conectează-te din nou.','Linkul este invalid sau a expirat. Solicită unul nou.','E-mailurile de recuperare sunt dezactivate în versiunea de test.','Operațiunea nu a reușit. Încearcă mai târziu.','Parolele nu coincid.','Folosește cel puțin 12 caractere.','Alege o parolă nouă pentru RecruitHub.','Se încarcă…']
};
const preferred=new URLSearchParams(location.search).get('lang')||navigator.language.split('-')[0];
const lang=Object.hasOwn(strings,preferred)?preferred:'en';
const msg=strings[lang],$=id=>document.getElementById(id);
document.documentElement.lang=lang;
document.title='RecruitHub · '+msg[0];
['heading','description','email-label','send','pass-label','again-label','save','signin'].forEach((id,i)=>{$(id).textContent=msg[i];});
$('signin').href=$('back').href='./employer-account.html?lang='+encodeURIComponent(lang);
function tell(i,err=false){$('status').textContent=i==null?'':msg[i];$('status').dataset.error=String(err);}
let client,enabled=false,recoveryUserId=null,busy=false;
const fragment=new URLSearchParams(location.hash.slice(1));
const cameFromRecovery=fragment.get('type')==='recovery';
const failedCallback=fragment.has('error')||fragment.has('error_code');
const callbackUrl=new URL(location.href);
const queryFailedCallback=['error','error_code','error_description'].some(k=>callbackUrl.searchParams.has(k));
const clearCallback=()=>{
 const url=new URL(location.href);
 for(const key of ['error','error_code','error_description'])url.searchParams.delete(key);
 url.hash='';
 if(url.href!==location.href)history.replaceState(null,'',url.pathname+url.search);
};
const retry=$('retry');
retry.textContent=({ru:'Повторить подключение',pl:'Połącz ponownie',en:'Retry connection',uk:'Повторити підключення',ro:'Reîncearcă conectarea'})[lang];
function loadSdk(){
 return new Promise((ok,fail)=>{
   const s=document.createElement('script');
   s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
   s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
   s.crossOrigin='anonymous';const timer=setTimeout(()=>{s.remove();fail(Error('SDK timeout'));},12000);
   s.onload=()=>{clearTimeout(timer);ok(window.supabase);};s.onerror=()=>{clearTimeout(timer);fail(Error('SDK failed'));};
   document.head.append(s);
 });
}
async function fetchAuthConfig(){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch('./employer-auth-config.json',{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('Auth configuration unavailable');
  return await response.json();
 }finally{clearTimeout(timer);}
}
retry.addEventListener('click',initialize);
async function initialize(){
 if(busy)return;
 retry.hidden=true;busy=true;tell(16);
 try{
  const config=await fetchAuthConfig();enabled=config.recoveryEnabled===true&&config.accountOrigin===location.origin&&location.protocol==='https:'&&!location.hostname.endsWith('.github.io');
  if(!enabled){clearCallback();tell(11);return;}
  const local=location.hostname==='127.0.0.1'&&location.protocol==='http:'&&config.supabaseUrl===location.origin;
  if((!local&&!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.supabaseUrl||''))||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey||''))throw Error('invalid config');
  const sdk=await loadSdk();
  // Never reuse or persist the application's signed-in session for recovery.
  client=sdk.createClient(config.supabaseUrl,config.publishableKey,{auth:{storageKey:'recruithub-password-recovery',persistSession:false,autoRefreshToken:false,detectSessionInUrl:true,flowType:'implicit'}});
  const session=await client.auth.getSession();
  clearCallback();
  if(cameFromRecovery&&!failedCallback&&!queryFailedCallback&&!session.error&&session.data.session){
    const checked=await client.auth.getUser();
    if(!checked.error&&checked.data.user){recoveryUserId=checked.data.user.id;$('description').textContent=msg[15];$('change').hidden=false;tell(null);return;}
  }
  $('request').hidden=false;
  const invalid=cameFromRecovery||failedCallback||queryFailedCallback;
  tell(invalid?10:null,invalid);
 }catch{
  // Preserve the callback during a transient config/SDK load failure so Retry can use it.
  retry.hidden=false;tell(12,true);
 }finally{busy=false;}
}
$('request').addEventListener('submit',async e=>{
 e.preventDefault();if(!client||!enabled||busy)return;
 busy=true;$('send').disabled=true;tell(16);
 try{
   const target=new URL('./reset-password.html',location.href);
   target.searchParams.set('lang',lang);
   const {error}=await client.auth.resetPasswordForEmail($('email').value.trim(),{redirectTo:target.href});
   // Keep unknown or unavailable accounts indistinguishable from normal requests.
   if(error&&(error.status===0||error.status===429||error.status>=500))throw error;
   tell(8);
 }catch{tell(12,true);}finally{busy=false;$('send').disabled=false;}
});
$('change').addEventListener('submit',async e=>{
 e.preventDefault();if(!client||!recoveryUserId||busy)return;
 if([...$('pass').value].length<12){tell(14,true);$('pass').focus();return;}
 if($('pass').value!==$('again').value){tell(13,true);$('again').focus();return;}
 busy=true;$('save').disabled=true;tell(16);
 try{
   const checked=await client.auth.getUser();
   if(checked.error||checked.data.user?.id!==recoveryUserId){recoveryUserId=null;$('change').hidden=true;$('request').hidden=false;tell(10,true);return;}
   const {error}=await client.auth.updateUser({password:$('pass').value});if(error)throw error;
   recoveryUserId=null;$('change').hidden=true;tell(9);
   try{await client.auth.signOut({scope:'global'});}catch{}
 }catch{tell(12,true);}finally{busy=false;$('save').disabled=false;$('pass').value='';$('again').value='';}
});
initialize();
