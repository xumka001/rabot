import { canRegister, signUpAccount, roleIntent } from './auth-flow.mjs?v=1';
const copy = {
en: ['Employer account','Sign in to the same account on your phone and computer.','Email','Password','Sign in','Create an account','Sign out','Back to sign in','Use at least 8 characters.','Check your inbox, confirm your email and then sign in.','Check your email and password. If you just registered, confirm your email first.','Employer sign-in is not enabled on this version. Demo access is still available on the home page.','Could not connect. Please try again.','You’re signed in. Listings and payments are not connected to this account yet.','Working…'],
ru: ['Аккаунт работодателя','Входи в один аккаунт с телефона и компьютера.','Электронная почта','Пароль','Войти','Создать аккаунт','Выйти','Вернуться ко входу','Используй не менее 8 символов.','Проверь почту, подтверди адрес и затем войди.','Проверь почту и пароль. Если только зарегистрировался, сначала подтверди адрес.','Вход работодателя пока не подключён. Демо доступно на главной.','Не удалось подключиться. Попробуй ещё раз.','Ты вошёл. Вакансии и оплата пока не подключены к этому аккаунту.','Подожди…'],
pl: ['Konto pracodawcy','Loguj się na to samo konto z telefonu i komputera.','Adres e-mail','Hasło','Zaloguj się','Utwórz konto','Wyloguj się','Wróć do logowania','Użyj co najmniej 8 znaków.','Sprawdź pocztę, potwierdź adres, a potem się zaloguj.','Sprawdź adres i hasło. Po rejestracji najpierw potwierdź adres e-mail.','Logowanie pracodawców nie jest jeszcze włączone. Demo jest dostępne na stronie głównej.','Nie udało się połączyć. Spróbuj ponownie.','Zalogowano. Oferty i płatności nie są jeszcze połączone z tym kontem.','Chwileczkę…'],
uk: ['Обліковий запис роботодавця','Входь у той самий обліковий запис з телефона й комп’ютера.','Електронна пошта','Пароль','Увійти','Створити обліковий запис','Вийти','Повернутися до входу','Використай щонайменше 8 символів.','Перевір пошту, підтвердь адресу й увійди.','Перевір адресу й пароль. Після реєстрації спершу підтвердь адресу.','Вхід роботодавця поки не підключено. Демо доступне на головній.','Не вдалося підключитися. Спробуй ще раз.','Вхід виконано. Вакансії та платежі ще не підключено до цього запису.','Зачекай…'],
ro: ['Cont de angajator','Intră în același cont de pe telefon și computer.','Adresă de e-mail','Parolă','Conectează-te','Creează un cont','Deconectare','Înapoi la conectare','Folosește cel puțin 8 caractere.','Verifică e-mailul, confirmă adresa și apoi conectează-te.','Verifică adresa și parola. După înregistrare, confirmă mai întâi adresa.','Conectarea angajatorilor nu este încă activă. Demo-ul este disponibil pe pagina principală.','Conectarea a eșuat. Încearcă din nou.','Ești conectat. Ofertele și plățile nu sunt încă legate de acest cont.','Așteaptă…']
};
const chosen = new URLSearchParams(location.search).get('lang');
const fromBrowser = navigator.language.split('-')[0];
const lang = Object.hasOwn(copy, chosen) ? chosen : Object.hasOwn(copy, fromBrowser) ? fromBrowser : 'en';
const msg = copy[lang].slice();
const roles={
 ru:['Кто ты в RecruitHub?','Работодатель','Рекрутер','Публикую вакансии','Предлагаю кандидатов','Выбери роль и войди.','Демо рекрутера','Выбор сохранится для нового кабинета.'],
 pl:['Kim jesteś w RecruitHub?','Pracodawca','Rekruter','Publikuję oferty','Polecam kandydatów','Wybierz rolę i zaloguj się.','Demo rekrutera','Wybór zostanie zapisany dla nowego panelu.'],
 en:['How do you use RecruitHub?','Employer','Recruiter','I post vacancies','I refer candidates','Choose your role and sign in.','Recruiter demo','Your selection carries over to the new workspace.'],
 uk:['Хто ти в RecruitHub?','Роботодавець','Рекрутер','Публікую вакансії','Пропоную кандидатів','Обери роль та увійди.','Демо рекрутера','Вибір збережеться для нового кабінету.'],
 ro:['Cum folosești RecruitHub?','Angajator','Recrutor','Public oferte','Recomand candidați','Alege rolul și conectează-te.','Demo recrutor','Alegerea se păstrează pentru noul panou.']
}[lang];
const knownRole=v=>['employer','recruiter'].includes(v)?v:'';
const entryRole=knownRole(new URLSearchParams(location.search).get('role'));
const intentKey='recruithub-role-intent';
function rememberRole(role){
 try{localStorage.setItem(intentKey,JSON.stringify({role,expires:Date.now()+86400000}));}catch{}
}
function rememberedRole(){
 try{const item=JSON.parse(localStorage.getItem(intentKey));return item?.expires>Date.now()?knownRole(item.role):'';}catch{return '';}
}
function clearIntent(){try{localStorage.removeItem(intentKey);}catch{}}
const recoveryLabels={ru:'Забыли пароль?',pl:'Nie pamiętasz hasła?',en:'Forgot your password?',uk:'Забули пароль?',ro:'Ai uitat parola?'};
const titles = {ru:'Аккаунт RecruitHub',pl:'Konto RecruitHub',en:'RecruitHub account',uk:'Обліковий запис RecruitHub',ro:'Cont RecruitHub'};
const workspaceLabels = {ru:'Открыть кабинет',pl:'Otwórz panel',en:'Open workspace',uk:'Відкрити кабінет',ro:'Deschide panoul'};
msg[0]=titles[lang];msg[1]={"ru":"Кабинет по приглашению. Публичная регистрация пока закрыта.","pl":"Panel dostępny na zaproszenie. Rejestracja publiczna jest zamknięta.","en":"Invitation-only workspace. Public registration is closed.","uk":"Кабінет за запрошенням. Публічна реєстрація закрита.","ro":"Cont disponibil prin invitație. Înregistrarea publică este închisă."}[lang];
const $ = id => document.getElementById(id);
const form = $('account-form'), account = $('account'), email = $('email'), password = $('password');
const submit = $('submit'), toggle = $('switch'), signout = $('signout');
let client, registration = false, busy = false, publicRegistration = false, recoveryEnabled = false, launchDetails = false;
const invitedDescription=msg[1];
const publicDescription={ru:'Создай аккаунт работодателя или рекрутера. Подтверди электронную почту перед входом.',pl:'Utwórz konto pracodawcy lub rekrutera. Potwierdź adres e-mail przed zalogowaniem.',en:'Create an employer or recruiter account. Confirm your email before signing in.',uk:'Створи обліковий запис роботодавця або рекрутера. Підтвердь електронну пошту перед входом.',ro:'Creează un cont de angajator sau recrutor. Confirmă adresa de e-mail înainte de conectare.'}[lang];
msg[8]={ru:'Используй пароль от 12 до 128 символов.',pl:'Użyj hasła od 12 do 128 znaków.',en:'Use a password of 12 to 128 characters.',uk:'Використай пароль від 12 до 128 символів.',ro:'Folosește o parolă între 12 și 128 de caractere.'}[lang];
const retry=$('retry');toggle.hidden=true;
const roleInputs=[$('role-employer'),$('role-recruiter')];
['role-legend','role-employer-title','role-recruiter-title','role-employer-hint','role-recruiter-hint'].forEach((id,i)=>{$(id).textContent=roles[i];});
const initialRole=entryRole||rememberedRole();
if(initialRole)$('role-'+initialRole).checked=true;
retry.textContent=({ru:'Повторить подключение',pl:'Połącz ponownie',en:'Retry connection',uk:'Повторити підключення',ro:'Reîncearcă conectarea'})[lang];
const callbackWords=({ru:'Ссылка из письма устарела или уже использована. Если адрес подтверждён, войди с паролем.',pl:'Link z e-maila wygasł lub został już użyty. Jeśli adres jest potwierdzony, zaloguj się hasłem.',en:'The email link has expired or was already used. If your email is confirmed, sign in with your password.',uk:'Посилання з листа застаріло або вже було використане. Якщо адресу підтверджено, увійди з паролем.',ro:'Linkul din e-mail a expirat sau a fost deja folosit. Dacă adresa e confirmată, intră cu parola.'})[lang];

document.documentElement.lang = lang;
document.title = 'RecruitHub · ' + msg[0];
['heading','description','email-label','password-label'].forEach((id, i) => { $(id).textContent = msg[i]; });
signout.textContent = msg[6];
$('recover').textContent=recoveryLabels[lang];
$('recover').href='./reset-password.html?lang='+encodeURIComponent(lang);
const market='./market.html?lang='+encodeURIComponent(lang);
const workspaceLink=$('workspace-link'), accountNote=$('account-note');
const ownerModes=$('owner-modes');
const settingsLink=$('settings-link'),operationsLink=$('operations-link');
settingsLink.href='./account-settings.html?lang='+encodeURIComponent(lang);
settingsLink.textContent={ru:'Настройки аккаунта',pl:'Ustawienia konta',en:'Account settings',uk:'Налаштування акаунта',ro:'Setări cont'}[lang];
operationsLink.textContent={ru:'Управление RecruitHub',pl:'Zarządzanie RecruitHub',en:'RecruitHub operations',uk:'Керування RecruitHub',ro:'Administrare RecruitHub'}[lang];
const ownerModeEnabled=true;
const modeText={"ru":["Выбери рабочий режим","Администратор"],"pl":["Wybierz tryb pracy","Administrator"],"en":["Choose your workspace","Administrator"],"uk":["Обери робочий режим","Адміністратор"],"ro":["Alege modul de lucru","Administrator"]}[lang];
const modeLinks=Array.from(ownerModes.querySelectorAll('a'));
$('owner-modes-title').textContent=modeText[0];
modeLinks[0].textContent=roles[1];modeLinks[1].textContent=roles[2];modeLinks[2].textContent=modeText[1];
const marketFor=role=>market+(knownRole(role)?'&role='+role:'');
workspaceLink.textContent=workspaceLabels[lang];
workspaceLink.href=market;
for(let i=0;i<2;i++)modeLinks[i].href=marketFor(['employer','recruiter'][i]);
$('recruiter-entry').hidden=true;
$('recruiter-entry').href=market+'&role=recruiter&demo=1';
function tell(index, error = false) {
  $('status').textContent = index === null ? '' : msg[index];
  $('status').dataset.error = String(error);
}
function setMode(value) {
  registration = Boolean(value && publicRegistration);
  value=registration;
  const picker=form.querySelector('.role-picker');picker.hidden=!value;
  for(const control of roleInputs)control.required=value;
  submit.textContent = msg[value ? 5 : 4];
  toggle.textContent = msg[value ? 7 : 5];
  toggle.hidden=!publicRegistration;
  $('recover').hidden=value||!recoveryEnabled;
  $('description').textContent=publicRegistration?publicDescription:invitedDescription;
  password.autocomplete = value ? 'new-password' : 'current-password';
  password.value = '';
}
function setBusy(value) {
  busy = value;
  for (const control of [email, password, submit, toggle, signout,...roleInputs]) control.disabled = value;
  form.setAttribute('aria-busy', String(value));
}
let adminAccessVersion=0;
async function show(user, selected='', go=false) {
  const version=++adminAccessVersion;
  ownerModes.hidden=true;workspaceLink.hidden=false;settingsLink.hidden=true;operationsLink.hidden=true;
  workspaceLink.href=market;
  accountNote.textContent='';
  account.hidden=!user;
  form.hidden=Boolean(user);
  $('description').hidden=Boolean(user);
  $('identity').textContent=user?.email||'';
  if(!user||!client)return;
  try {
    let own=false;
    if(ownerModeEnabled){
      try{const permissions=await client.rpc('rh_owner_access');own=!permissions.error&&permissions.data===true;}catch{}
    }
    if(version!==adminAccessVersion)return;
    if(launchDetails){
      try{const permissions=await client.rpc('rh_launch_admin_access');if(version===adminAccessVersion)operationsLink.hidden=permissions.error||permissions.data!==true;}catch{}
      if(version!==adminAccessVersion)return;
      settingsLink.hidden=false;
    }
    if(own){ownerModes.hidden=false;workspaceLink.hidden=true;return;}
    const {data,error}=await client.from('rh_profiles').select('role').eq('id',user.id).maybeSingle();
    if(version!==adminAccessVersion)return;
    if(error)throw error;
    const actual=knownRole(data?.role);
    const requested=actual||roleIntent(user?.user_metadata?.rh_role_intent)||rememberedRole();
    if(actual)clearIntent();
    accountNote.textContent=!actual&&requested?roles[7]:'';
    const destination=marketFor(actual||requested);
    workspaceLink.href=destination;
    if(go&&operationsLink.hidden)location.assign(destination);
  } catch {
    accountNote.textContent=msg[12];
  }
}
function loadSdk() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
    script.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
    script.crossOrigin = 'anonymous';
    const timer = setTimeout(() => { script.remove(); reject(new Error('SDK timeout')); }, 12000);
    script.onload = () => { clearTimeout(timer); resolve(window.supabase); };
    script.onerror = () => { clearTimeout(timer); reject(new Error('SDK unavailable')); };
    document.head.append(script);
  });
}


form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!client || busy) return;
  if (registration && ([...password.value].length < 12 || [...password.value].length > 128)) { tell(8, true); password.focus(); return; }
  const selected=registration?knownRole(new FormData(form).get('role')):'';
  if(registration&&!selected){roleInputs[0].focus();return;}
  const credentials = { email: email.value.trim(), password: password.value };
  setBusy(true); tell(14);
  let focusAfter = null;
  try {
    if(registration){
      if(!publicRegistration)return;
      const redirect=new URL('./employer-account.html?lang='+encodeURIComponent(lang),location.href).href;
      const {error}=await signUpAccount(client,credentials,selected,redirect);
      if(error){tell(12,true);focusAfter=email;return;}
      rememberRole(selected);setMode(false);tell(9);focusAfter=email;return;
    }
    const { data,error }=await client.auth.signInWithPassword(credentials);
    if (error) {
      tell(error.status === 0 || error.status >= 500 ? 12 : 10, true);
      focusAfter = password;
    } else if (data.session?.user) {
      tell(null); await show(data.session.user,selected,true); focusAfter = signout;
    } else {
      tell(12, true);
    }
  } catch {
    tell(12, true);
  } finally {
    password.value = '';
    setBusy(false);
    focusAfter?.focus();
  }
});
toggle.addEventListener('click',()=>{if(!busy&&publicRegistration){setMode(!registration);tell(null);email.focus();}});
window.addEventListener('hashchange',()=>{if(!busy&&!account.hidden)return;if(!busy&&publicRegistration&&location.hash==='#registration'){setMode(true);tell(null);}});
signout.addEventListener('click', async () => {
  if (!client || busy) return;
  setBusy(true); tell(14);
  let signedOut = false;
  try {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
    clearIntent(); setMode(false); await show(null); tell(null); signedOut = true;
  } catch {
    tell(12, true);
  } finally {
    setBusy(false);
    if (signedOut) email.focus();
  }
});

async function fetchAuthConfig(){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch('./employer-auth-config.json',{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('Auth configuration unavailable');
  return await response.json();
 }finally{clearTimeout(timer);}
}
function consumeCallbackError(){
 const url=new URL(location.href), params=new URLSearchParams(url.hash.slice(1));
 const failed=['error','error_code','error_description'].some(k=>url.searchParams.has(k)||params.has(k));
 if(failed){
  for(const key of ['error','error_code','error_description']) url.searchParams.delete(key);
  url.hash='';history.replaceState(null,'',url.pathname+url.search);
 }
 return failed;
}
retry.addEventListener('click',start);
async function start() {
  if(busy)return;
  retry.hidden=true;
  const callbackFailed=consumeCallbackError();
  tell(14); setMode(false);setBusy(true);
  try {
    const config = await fetchAuthConfig();
    if(config.mode!=='production'||config.supabaseUrl!=='https://osmfsofvjifkqnpjzehw.supabase.co')throw Error('Production config unavailable');
    publicRegistration=canRegister(config);recoveryEnabled=config.recoveryEnabled===true;launchDetails=config.launchAccountDetailsEnabled===true;
    setMode(publicRegistration&&location.hash==='#registration');
    const loopback = location.hostname === '127.0.0.1' && location.protocol === 'http:' && config.supabaseUrl === location.origin;
    if ((!loopback && !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.supabaseUrl || '')) ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey || '')) {
      tell(11); return;
    }
    const sdk = await loadSdk();
    client = sdk.createClient(config.supabaseUrl, config.publishableKey, {
      auth: { storageKey: 'recruithub-employer-auth', flowType: 'implicit' }
    });
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (data.session) {
      const result = await client.auth.getUser();
      if (result.error) {
        if (result.error.status !== 401 && result.error.status !== 403) throw result.error;
        await client.auth.signOut({ scope: 'local' });
        show(null);
      } else {
        await show(result.data.user);
      }
    } else {
      show(null);
    }
    client.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT' && !form.hidden) return;
      if (event === 'SIGNED_OUT') { setMode(false); show(null); }
    });
    tell(null);
    if(callbackFailed&&!data.session){$('status').textContent=callbackWords;$('status').dataset.error='true';}
  } catch {
    client=null;show(null);retry.hidden=false;tell(12,true);
  } finally {setBusy(false);if(!client)submit.disabled=true;}
}
start();
