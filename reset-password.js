import {validPassword,validToken,requestRecovery,verifyRecovery} from './auth-flow.mjs?v=1';
const words={
ru:['Восстановление пароля','Введи адрес электронной почты аккаунта.','Электронная почта','Отправить ссылку','Новый пароль','Повтори пароль','Сохранить пароль','Вернуться ко входу','Восстановление пока недоступно.','Обрабатываем запрос…','Если аккаунт существует, письмо с инструкцией будет отправлено. Проверь почту.','Не удалось обработать запрос. Попробуй позже.','Ссылка недействительна или устарела. Запроси новую.','Используй пароль от 12 до 128 символов.','Пароли не совпадают.','Пароль сохранён. Войди с новым паролем.','Задай новый пароль.'],
pl:['Odzyskiwanie hasła','Podaj adres e-mail konta.','Adres e-mail','Wyślij link','Nowe hasło','Powtórz hasło','Zapisz hasło','Wróć do logowania','Odzyskiwanie jest jeszcze niedostępne.','Przetwarzanie…','Jeśli konto istnieje, otrzymasz e-mail z instrukcją.','Nie udało się przetworzyć żądania. Spróbuj później.','Link jest nieważny lub wygasł. Poproś o nowy.','Użyj hasła od 12 do 128 znaków.','Hasła nie są jednakowe.','Hasło zapisane. Zaloguj się nowym hasłem.','Ustaw nowe hasło.'],
en:['Reset password','Enter your account email address.','Email address','Send reset link','New password','Confirm password','Save password','Back to sign in','Password recovery is not available yet.','Working…','If the account exists, an email with instructions will be sent. Check your inbox.','Could not process the request. Try again later.','This link is invalid or expired. Request a new one.','Use a password of 12 to 128 characters.','Passwords do not match.','Password saved. Sign in with your new password.','Set a new password.'],
uk:['Відновлення пароля','Введи електронну адресу облікового запису.','Електронна пошта','Надіслати посилання','Новий пароль','Повтори пароль','Зберегти пароль','Повернутися до входу','Відновлення поки недоступне.','Обробляємо запит…','Якщо запис існує, буде надіслано лист з інструкціями.','Не вдалося обробити запит. Спробуй пізніше.','Посилання недійсне або застаріло. Запроси нове.','Використай пароль від 12 до 128 символів.','Паролі не збігаються.','Пароль збережено. Увійди з новим паролем.','Задай новий пароль.'],
ro:['Resetarea parolei','Introdu adresa de e-mail a contului.','Adresă de e-mail','Trimite linkul','Parolă nouă','Confirmă parola','Salvează parola','Înapoi la conectare','Recuperarea nu este încă disponibilă.','Se procesează…','Dacă există contul, vei primi un e-mail cu instrucțiuni.','Cererea nu a putut fi procesată. Încearcă mai târziu.','Linkul este invalid sau a expirat. Cere unul nou.','Folosește o parolă între 12 și 128 de caractere.','Parolele nu coincid.','Parola a fost salvată. Conectează-te cu parola nouă.','Alege o parolă nouă.']};
const url=new URL(location.href), candidate=url.searchParams.get('lang');
const lang=Object.hasOwn(words,candidate)?candidate:'ru', w=words[lang];
const token=url.searchParams.get('token_hash');
const badCallback=url.searchParams.has('error')||url.searchParams.has('error_code')||Boolean(url.hash);
const backUrl='./employer-account.html?lang='+encodeURIComponent(lang);
history.replaceState(null,'',url.pathname+'?lang='+encodeURIComponent(lang));
const $=id=>document.getElementById(id);
document.documentElement.lang=lang;document.title='RecruitHub · '+w[0];$('back').href=backUrl;
['heading','description','email-label','send','pass-label','confirm-label','save','back'].forEach((id,i)=>{$(id).textContent=w[i]});
const status=(i,error=false)=>{$('status').textContent=w[i]||'';$('status').dataset.error=String(error)};
const request=$('request'),change=$('change'),send=$('send'),save=$('save');
let client,busy=false,verifiedId=null;
function sdk(){return new Promise((ok,fail)=>{
 const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
 s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';s.crossOrigin='anonymous';
 const timer=setTimeout(()=>{s.remove();fail(Error('SDK timeout'))},12000);
 s.onload=()=>{clearTimeout(timer);ok(window.supabase)};s.onerror=()=>{clearTimeout(timer);fail(Error('SDK failed'))};document.head.append(s);
})}
async function start(){
 try{
  const response=await fetch('./employer-auth-config.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('config');
  const config=await response.json();
  if(config.recoveryEnabled!==true){status(8);return}
  if(config.mode!=='production'||config.supabaseUrl!=='https://osmfsofvjifkqnpjzehw.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey))throw Error('config');
  // Isolate recovery from ordinary login; do not persist a recovery session.
  client=(await sdk()).createClient(config.supabaseUrl,config.publishableKey,{auth:{storageKey:'recruithub-recovery',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,flowType:'implicit'}});
  if(validToken(token)&&!badCallback){$('description').textContent=w[16];change.hidden=false}
  else {request.hidden=false;if(token!==null||badCallback)status(12,true)}
 }catch{status(11,true)}
}
request.addEventListener('submit',async e=>{
 e.preventDefault();if(!client||busy)return;busy=true;send.disabled=true;status(9);
 try{
  const redirect=new URL('./reset-password.html?lang='+encodeURIComponent(lang),location.href).href;
  const {error}=await requestRecovery(client,$('email').value.trim(),redirect);
  if(error)status(11,true);else status(10);
 }catch{status(11,true)}finally{busy=false;send.disabled=false}
});
change.addEventListener('submit',async e=>{
 e.preventDefault();if(!client||busy)return;
 const pass=$('pass'),confirm=$('confirm');
 if(!validPassword(pass.value)){status(13,true);pass.focus();return}
 if(pass.value!==confirm.value){status(14,true);confirm.focus();return}
 busy=true;save.disabled=true;status(9);
 try{
  if(!verifiedId){
   const {data,error}=await verifyRecovery(client,token);
   if(error||!data?.session||!data?.user){change.hidden=true;request.hidden=false;$('description').textContent=w[1];status(12,true);return}
   verifiedId=data.user.id;
  }
  const who=await client.auth.getUser();
  if(who.error||who.data?.user?.id!==verifiedId)throw Error('session');
  const {error}=await client.auth.updateUser({password:pass.value});
  if(error){status(11,true);return}
  change.hidden=true;status(15);
  try{await client.auth.signOut({scope:'global'})}catch{}
 }catch{status(11,true)}finally{pass.value='';confirm.value='';busy=false;save.disabled=false}
});
start();
