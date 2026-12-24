import {sdk} from './launch-client.mjs';
const w={
ru:['Задайте общий вопрос о подборе персонала или составлении вакансии. Не вставляйте резюме и личные данные кандидатов.','Вопрос','Я понимаю, что текст вопроса передаётся внешнему AI-провайдеру.','Отправить','Войдите в аккаунт, чтобы открыть AI-чат.','Готовим ответ…','Не удалось получить ответ.','Лимит на сегодня исчерпан.','Уберите персональные данные из вопроса.'],
pl:['Zadaj ogólne pytanie o rekrutację lub treść oferty. Nie wpisuj CV ani danych kandydatów.','Pytanie','Rozumiem, że tekst pytania zostanie przesłany do zewnętrznego dostawcy AI.','Wyślij','Zaloguj się, aby otworzyć czat AI.','Przygotowujemy odpowiedź…','Nie udało się uzyskać odpowiedzi.','Dzisiejszy limit został wyczerpany.','Usuń dane osobowe z pytania.'],
en:['Ask a general recruiting or job-writing question. Do not paste CVs or candidate personal information.','Question','I understand that the question is sent to an external AI provider.','Send','Sign in to open AI chat.','Preparing an answer…','Could not get an answer.','Daily limit reached.','Remove personal information from the question.'],
uk:['Поставте загальне запитання про рекрутинг або вакансію. Не вставляйте резюме та особисті дані кандидатів.','Запитання','Розумію, що текст передається зовнішньому AI-провайдеру.','Надіслати','Увійдіть, щоб відкрити AI-чат.','Готуємо відповідь…','Не вдалося отримати відповідь.','Денний ліміт вичерпано.','Приберіть персональні дані.'],
ro:['Pune o întrebare generală despre recrutare sau anunțuri. Nu introduce CV-uri sau date personale ale candidaților.','Întrebare','Înțeleg că întrebarea este transmisă furnizorului AI extern.','Trimite','Conectează-te pentru a deschide chatul AI.','Pregătim răspunsul…','Răspunsul nu a putut fi obținut.','Limita zilnică a fost atinsă.','Elimină datele personale din întrebare.']};
const inputLang=new URLSearchParams(location.search).get('lang')||document.documentElement.lang,lang=Object.hasOwn(w,inputLang)?inputLang:'ru',t=w[lang],$=id=>document.getElementById(id);
let api,busy=false;
const status=i=>{$('ai-live-status').textContent=i==null?'':t[i]};
function add(text,user=false){const p=document.createElement('p');p.textContent=text;p.dataset.user=String(user);const log=$('ai-live-log');log.append(p);while(log.children.length>16)log.firstElementChild.remove();log.scrollTop=log.scrollHeight}
async function start(){
 try{
  const r=await fetch('./employer-auth-config.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)return;const c=await r.json();if(c.liveAiEnabled!==true||c.mode!=='production'||c.supabaseUrl!=='https://osmfsofvjifkqnpjzehw.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(c.publishableKey))return;
  $('ai-live').hidden=false;$('ai-live-note').textContent=t[0];$('ai-question-label').textContent=t[1];$('ai-consent-label').textContent=t[2];$('ai-send').textContent=t[3];
  api=(await sdk()).createClient(c.supabaseUrl,c.publishableKey,{auth:{storageKey:'recruithub-employer-auth',flowType:'implicit',detectSessionInUrl:false}});
  const s=await api.auth.getSession();if(s.error||!s.data.session){status(4);return}
  const u=await api.auth.getUser();if(u.error||!u.data.user){status(4);return}
  $('ai-live-form').hidden=false;api.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){$('ai-live-form').hidden=true;$('ai-live-log').replaceChildren();$('ai-question').value='';status(4)}});
 }catch{status(6)}
}
$('ai-live-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!api||busy||!$('ai-consent').checked)return;
 const q=$('ai-question').value.trim();if(!q||[...q].length>1200)return;
 busy=true;$('ai-send').disabled=true;status(5);
 try{
 const result=await api.functions.invoke('recruithub-ai',{body:{question:q,language:lang,consent:true}});
 if(result.error){const code=result.error.context?.status;status(code===429?7:code===422?8:6);return}
 if(typeof result.data?.answer!=='string'||!result.data.answer.trim()){status(6);return}
 if($('ai-live-form').hidden)return;add(q,true);add(result.data.answer);$('ai-question').value='';status(null);
 }catch{status(6)}finally{busy=false;$('ai-send').disabled=false}
});
start();
