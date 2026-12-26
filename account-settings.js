import {connect,must,onSignOut} from './launch-client.mjs';
import {normalizeDetails,latestStatus,isAccountRole} from './account-domain.mjs';
const copy={
ru:['Настройки аккаунта','Настройки профиля и проверка данных','Мой аккаунт','Профиль','Имя контактного лица','Телефон (необязательно)','NIP рекрутера (необязательно)','Данные компании','Сохранить','Проверка данных','Отправить на проверку','Банковские реквизиты','Работодатель','Рекрутер','Настройки пока недоступны.','Войдите в аккаунт, чтобы открыть настройки.','Не удалось загрузить или сохранить данные.','Данные сохранены.','Заявка на проверку отправлена.','Проверьте имя, телефон и NIP.','Не проверено','На проверке','Проверено','Отклонено','Проверка относится только к сохранённой версии профиля. При изменении данных отправьте новую заявку.','Подключение банковского счёта пока недоступно. Не отправляйте IBAN через поддержку или в чат.','Реквизиты компании и NIP меняются в кабинете работодателя.','Счёт подтверждён провайдером','Подключение на проверке','Счёт ограничен','Завершите настройку роли в кабинете.'],
pl:['Ustawienia konta','Profil i weryfikacja danych','Moje konto','Profil','Imię i nazwisko osoby kontaktowej','Telefon (opcjonalnie)','NIP rekrutera (opcjonalnie)','Dane firmy','Zapisz','Weryfikacja danych','Wyślij do weryfikacji','Dane bankowe','Pracodawca','Rekruter','Ustawienia nie są jeszcze dostępne.','Zaloguj się, aby otworzyć ustawienia.','Nie udało się wczytać lub zapisać danych.','Dane zapisane.','Wniosek wysłany.','Sprawdź imię, telefon i NIP.','Niezweryfikowane','W weryfikacji','Zweryfikowane','Odrzucone','Weryfikacja dotyczy zapisanej wersji profilu. Po zmianie wyślij nowy wniosek.','Podłączenie rachunku nie jest jeszcze dostępne. Nie wysyłaj IBAN przez czat.','Dane firmy i NIP zmienisz w panelu pracodawcy.','Rachunek zweryfikowany przez dostawcę','W trakcie weryfikacji','Rachunek ograniczony','Dokończ wybór roli w panelu.'],
en:['Account settings','Profile and data review','My account','Profile','Contact name','Phone (optional)','Recruiter NIP (optional)','Company details','Save','Data review','Submit for review','Bank details','Employer','Recruiter','Settings are not available yet.','Sign in to open settings.','Could not load or save data.','Details saved.','Review request submitted.','Check your name, phone and NIP.','Not reviewed','In review','Verified','Rejected','Review applies only to the saved profile version. Submit a new request after editing.','Bank account onboarding is not available yet. Do not send an IBAN in chat or to support.','Manage company details and NIP in the employer workspace.','Account verified by provider','Onboarding in review','Account restricted','Complete role setup in your workspace.'],
uk:['Налаштування акаунта','Профіль і перевірка даних','Мій акаунт','Профіль','Контактне ім’я','Телефон (необов’язково)','NIP рекрутера (необов’язково)','Дані компанії','Зберегти','Перевірка даних','Надіслати на перевірку','Банківські реквізити','Роботодавець','Рекрутер','Налаштування ще недоступні.','Увійдіть, щоб відкрити налаштування.','Не вдалося завантажити або зберегти дані.','Дані збережено.','Запит на перевірку надіслано.','Перевірте ім’я, телефон і NIP.','Не перевірено','На перевірці','Перевірено','Відхилено','Перевірка стосується збереженої версії профілю. Після змін надішліть новий запит.','Підключення рахунку ще недоступне. Не надсилайте IBAN у чаті.','Змінюйте дані компанії та NIP у кабінеті роботодавця.','Рахунок підтверджено провайдером','На перевірці','Рахунок обмежено','Завершіть вибір ролі у кабінеті.'],
ro:['Setări cont','Profil și verificarea datelor','Contul meu','Profil','Numele persoanei de contact','Telefon (opțional)','NIP recrutor (opțional)','Date companie','Salvează','Verificarea datelor','Trimite spre verificare','Date bancare','Angajator','Recrutor','Setările nu sunt încă disponibile.','Conectează-te pentru a deschide setările.','Datele nu au putut fi încărcate sau salvate.','Date salvate.','Cerere trimisă.','Verifică numele, telefonul și NIP.','Neverificat','În verificare','Verificat','Respins','Verificarea se referă la versiunea salvată. După modificări trimite o nouă cerere.','Conectarea contului bancar nu este încă disponibilă. Nu trimite IBAN prin chat.','Gestionează datele companiei și NIP în panoul angajatorului.','Cont verificat de furnizor','În verificare','Cont restricționat','Finalizează rolul în panoul tău.']};
const l=new URLSearchParams(location.search).get('lang'),lang=Object.hasOwn(copy,l)?l:'ru',w=copy[lang],$=id=>document.getElementById(id);
document.documentElement.lang=lang;document.title='RecruitHub · '+w[0];['heading','subtitle','back','profileTitle','contactLabel','phoneLabel','nipLabel','companyLink','save','checkTitle','submitReview','payTitle'].forEach((id,i)=>{$(id).textContent=w[i]});
$('back').href='./employer-account.html?lang='+lang;$('companyLink').href='./market.html?role=employer&lang='+lang;$('companyNote').textContent=w[26];$('payNote').textContent=w[25];
const identityCopy={"ru":["Проверка личности","Не начата","На проверке","Личность подтверждена","Нужны дополнительные данные","Не подтверждена","Срок проверки истёк","Проверка документов через защищённого провайдера ещё не подключена. Не отправляйте паспорт или его фото в чат либо по почте."],"pl":["Weryfikacja tożsamości","Nie rozpoczęto","W weryfikacji","Tożsamość potwierdzona","Potrzebne dodatkowe dane","Niepotwierdzona","Weryfikacja wygasła","Weryfikacja dokumentów u bezpiecznego dostawcy nie jest jeszcze dostępna. Nie przesyłaj paszportu ani jego zdjęcia przez czat lub e-mail."],"en":["Identity verification","Not started","In review","Identity verified","More information needed","Not verified","Expired","Secure identity-provider onboarding is not available yet. Do not send your passport or its photo by chat or email."],"uk":["Перевірка особи","Не розпочато","На перевірці","Особу підтверджено","Потрібні додаткові дані","Не підтверджено","Термін перевірки минув","Захищена перевірка документів ще недоступна. Не надсилайте паспорт або його фото в чаті чи поштою."],"ro":["Verificarea identității","Neîncepută","În verificare","Identitate confirmată","Sunt necesare date suplimentare","Neconfirmată","Expirată","Verificarea documentelor printr-un furnizor securizat nu este încă disponibilă. Nu trimite pașaportul sau fotografia acestuia prin chat ori e-mail."]};
const idw=identityCopy[lang];$('identityTitle').textContent=idw[0];$('identityNote').textContent=idw[7];
let api,user,role,details,reviewRows=[],busy=false;
function status(i,error=false){$('status').textContent=i==null?'':w[i];$('status').dataset.error=String(error)}
function controls(){const s=latestStatus(details,reviewRows);$('checkBadge').textContent=w[{none:20,pending:21,verified:22,rejected:23}[s]];$('checkNote').textContent=w[24];$('submitReview').disabled=busy||!details||s!=='none';$('save').disabled=busy}
async function loadReviews(){reviewRows=must(await api.from('rh_launch_account_reviews').select('details_updated_at,status').eq('user_id',user.id).order('requested_at',{ascending:false}).limit(100));controls()}
const fields='user_id,contact_name,phone,recruiter_nip,updated_at';
async function start(){
 try{
  const c=await connect();if(!c.enabled){status(14);return}if(!c.user){status(15);return}
  api=c.api;user=c.user;onSignOut(api,()=>location.replace($('back').href));
  const profile=must(await api.from('rh_profiles').select('role,display_name').eq('id',user.id).maybeSingle());
  role=profile?.role;if(!isAccountRole(role)){status(30);return}
  details=must(await api.from('rh_launch_account_details').select(fields).eq('user_id',user.id).maybeSingle());
  $('contact').value=details?.contact_name||profile.display_name||'';$('phone').value=details?.phone||'';$('nip').value=details?.recruiter_nip||'';
  $('nipArea').hidden=role!=='recruiter';$('companyArea').hidden=role!=='employer';$('role').textContent=w[role==='employer'?12:13];
  await loadReviews();
  const identity=must(await api.from('rh_launch_identity_status').select('state').eq('user_id',user.id).maybeSingle());
  $('identityBadge').textContent=idw[({pending:2,verified:3,needs_input:4,rejected:5,expired:6}[identity?.state]??1)];
  const payout=must(await api.from('rh_launch_payout_status').select('state,iban_last4').eq('user_id',user.id).maybeSingle());
  $('payState').textContent=payout?w[{verified:27,pending:28,restricted:29}[payout.state]]+(payout.iban_last4?' · •••• '+payout.iban_last4:''):'';
  $('workspace').hidden=false;
 }catch{status(16,true)}
}
$('details').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!api||!user||!role)return;let data;
 try{data=normalizeDetails(Object.fromEntries(new FormData(e.target)),role)}catch{status(19,true);return}
 busy=true;controls();try{
  const q=api.from('rh_launch_account_details');
  details=must(await (details?q.update(data).eq('user_id',user.id).eq('updated_at',details.updated_at):q.insert({user_id:user.id,...data})).select(fields).single());
  await loadReviews();status(17);
 }catch{status(16,true)}finally{busy=false;controls()}
});
$('submitReview').addEventListener('click',async()=>{
 if(busy||!details||latestStatus(details,reviewRows)!=='none')return;
 busy=true;controls();try{
  must(await api.from('rh_launch_account_reviews').insert({user_id:user.id,details_updated_at:details.updated_at}).select('user_id').single());
  await loadReviews();status(18);
 }catch{status(16,true)}finally{busy=false;controls()}
});
start();
