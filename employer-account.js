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
const recruiterEntry=new URLSearchParams(location.search).get('role')==='recruiter';
const roleWords=({
ru:['Кабинет рекрутера','Демо рекрутера','Открыть кабинет рекрутера','Войди с аккаунтом рекрутера. Если ты новый пользователь, создай отдельный аккаунт.'],
pl:['Panel rekrutera','Demo rekrutera','Otwórz panel rekrutera','Zaloguj się jako rekruter lub utwórz osobne konto.'],
en:['Recruiter workspace','Recruiter demo','Open recruiter workspace','Sign in as a recruiter or create a separate account.'],
uk:['Кабінет рекрутера','Демо рекрутера','Відкрити кабінет рекрутера','Увійди як рекрутер або створи окремий обліковий запис.'],
ro:['Panoul recrutorului','Demo recrutor','Deschide panoul recrutorului','Intră cu un cont de recrutor sau creează un cont separat.']
})[lang];
const recoveryLabels={ru:'Забыли пароль?',pl:'Nie pamiętasz hasła?',en:'Forgot your password?',uk:'Забули пароль?',ro:'Ai uitat parola?'};
const titles = {ru:'Аккаунт RecruitHub',pl:'Konto RecruitHub',en:'RecruitHub account',uk:'Обліковий запис RecruitHub',ro:'Cont RecruitHub'};
const workspaceLabels = {ru:'Открыть кабинет',pl:'Otwórz panel',en:'Open workspace',uk:'Відкрити кабінет',ro:'Deschide panoul'};
msg[0]=recruiterEntry?roleWords[0]:titles[lang];
if(recruiterEntry)msg[1]=roleWords[3];
const $ = id => document.getElementById(id);
const form = $('account-form'), account = $('account'), email = $('email'), password = $('password');
const submit = $('submit'), toggle = $('switch'), signout = $('signout');
let client, registration = false, busy = false;
const retry=$('retry');
retry.textContent=({ru:'Повторить подключение',pl:'Połącz ponownie',en:'Retry connection',uk:'Повторити підключення',ro:'Reîncearcă conectarea'})[lang];
const callbackWords=({ru:'Ссылка из письма устарела или уже использована. Если адрес подтверждён, войди с паролем.',pl:'Link z e-maila wygasł lub został już użyty. Jeśli adres jest potwierdzony, zaloguj się hasłem.',en:'The email link has expired or was already used. If your email is confirmed, sign in with your password.',uk:'Посилання з листа застаріло або вже було використане. Якщо адресу підтверджено, увійди з паролем.',ro:'Linkul din e-mail a expirat sau a fost deja folosit. Dacă adresa e confirmată, intră cu parola.'})[lang];

document.documentElement.lang = lang;
document.title = 'RecruitHub · ' + msg[0];
['heading','description','email-label','password-label'].forEach((id, i) => { $(id).textContent = msg[i]; });
signout.textContent = msg[6];
$('recover').textContent=recoveryLabels[lang];
$('recover').href='./reset-password.html?lang='+encodeURIComponent(lang);
const market='./market.html?lang='+encodeURIComponent(lang);
$('workspace-link').textContent=recruiterEntry?roleWords[2]:workspaceLabels[lang];
$('workspace-link').href=market+(recruiterEntry?'&role=recruiter':'');
$('recruiter-entry').textContent=roleWords[recruiterEntry?1:0];
$('recruiter-entry').href=market+'&role=recruiter'+(recruiterEntry?'&demo=1':'');
$('account-note').textContent = ({ru:'Открой кабинет, чтобы выбрать роль и работать с тестовой базой.',pl:'Otwórz panel, wybierz rolę i korzystaj z bazy testowej.',en:'Open the workspace to choose a role and use the test database.',uk:'Відкрий кабінет, обери роль і користуйся тестовою базою.',ro:'Deschide panoul, alege un rol și folosește baza de test.'})[lang];
function tell(index, error = false) {
  $('status').textContent = index === null ? '' : msg[index];
  $('status').dataset.error = String(error);
}
function setMode(value) {
  registration = value;
  submit.textContent = msg[value ? 5 : 4];
  toggle.textContent = msg[value ? 7 : 5];
  $('recover').hidden=value;
  password.autocomplete = value ? 'new-password' : 'current-password';
  password.value = '';
}
function setBusy(value) {
  busy = value;
  for (const control of [email, password, submit, toggle, signout]) control.disabled = value;
  form.setAttribute('aria-busy', String(value));
}
let adminAccessVersion=0;
function show(user) {
  const adminLink=$('account-admin');
  const version=++adminAccessVersion;
  adminLink.hidden=true;
  if(user&&client){
    adminLink.textContent=({ru:'Админ-панель',pl:'Panel administratora',en:'Admin panel',uk:'Панель адміністратора',ro:'Panou administrator'})[lang];
    void client.rpc('rh_admin_access').then(({data,error})=>{
      if(version===adminAccessVersion&&!error&&data===true)adminLink.hidden=false;
    }).catch(()=>{});
  }
  account.hidden = !user;
  form.hidden = Boolean(user);
  $('identity').textContent = user?.email || '';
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

toggle.addEventListener('click', () => { setMode(!registration); tell(null); email.focus(); });
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!client || busy) return;
  if (registration && [...password.value].length < 8) { tell(8, true); password.focus(); return; }
  const credentials = { email: email.value.trim(), password: password.value };
  setBusy(true); tell(14);
  let focusAfter = null;
  try {
    const redirect = new URL('employer-account.html', location.href);
    redirect.searchParams.set('lang', lang);
    const { data, error } = registration
      ? await client.auth.signUp({ ...credentials, options: { emailRedirectTo: redirect.href } })
      : await client.auth.signInWithPassword(credentials);
    if (error) {
      tell(error.status === 0 || error.status >= 500 ? 12 : 10, true);
      focusAfter = password;
    } else if (data.session?.user) {
      tell(null); show(data.session.user); focusAfter = signout;
    } else if (registration) {
      setMode(false); tell(9); focusAfter = email;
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
signout.addEventListener('click', async () => {
  if (!client || busy) return;
  setBusy(true); tell(14);
  let signedOut = false;
  try {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
    setMode(false); show(null); tell(null); signedOut = true;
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
        show(result.data.user);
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
