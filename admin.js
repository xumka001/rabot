const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={accounts:'Компании и аккаунты',requests:'Операции',audit:'Журнал',verified:'Проверена',rejected:'Отклонено',pending:'На проверке',approved:'Подтверждена',employer:'Работодатель',recruiter:'Рекрутер',credit:'Начисление',debit:'Списание',withdrawn:'Отменено'};
const stamp=new Intl.DateTimeFormat('ru',{dateStyle:'short',timeStyle:'short'});
const count=new Intl.NumberFormat('ru');
const LIMIT=24;
let client,user,tab='accounts',page=0,busy=false,rows=[],callback=null,invoker=null;
function tell(message='',err=false,el=$('status')){el.textContent=message;el.dataset.error=String(err);}
function fmtTime(value){const d=new Date(value);return value&&Number.isFinite(d.getTime())?stamp.format(d):'—';}
function number(value){return count.format(Number(value)||0);}
function button(label,act,payload='',kind='secondary',more=''){
 return '<button type="button" class="'+kind+'" data-act="'+act+'" data-id="'+esc(payload)+'" '+more+'>'+esc(label)+'</button>';
}
function badge(status,fallback='—'){return '<span class="badge admin-status '+esc(status||'')+'">'+esc(labels[status]||fallback)+'</span>';}
function must(r){if(r.error)throw r.error;return r.data;}
function explain(e){
 const s=String(e?.message||'');
 if(s==='RH_COMPANY_SUBMISSION_CHANGED')return 'Работодатель обновил данные компании. Открой запись заново и проверь новую версию.';
 if(/INSUFFICIENT|BALANCE/i.test(s))return 'Недостаточно тестовых баллов для списания. Баланс не изменился.';
 if(/ALREADY|PENDING|NOT_PENDING/i.test(s))return 'Проверь текущее состояние операции: она уже могла пройти проверку.';
 if(/COMPANY|EMPLOYER/i.test(s))return 'Сначала работодатель должен отправить данные компании на проверку.';
 return 'Не удалось выполнить действие. Проверь данные и попробуй снова.';
}
function deny(isSignedIn){
 if($('dialog').open)$('dialog').close();
 rows=[];
 $('app').innerHTML='<section class="panel onboard"><h1>'+esc(isSignedIn?'Нет доступа к админке':'Вход администратора')+'</h1><p>'+esc(isSignedIn?'Этот аккаунт не назначен администратором тестового проекта.':'Сначала войди в аккаунт, которому выдан доступ к админке.')+'</p><div class="actions" style="margin-top:12px"><a class="link" href="'+(isSignedIn?'./market.html':'./employer-account.html?lang=ru')+'">'+(isSignedIn?'В кабинет':'Войти')+'</a></div></section>';
}
function sdk(){
 return new Promise((ok,fail)=>{
   const s=document.createElement('script');
   s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
   s.integrity='sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
   s.crossOrigin='anonymous';const timer=setTimeout(()=>{s.remove();fail(Error('SDK timeout'));},12000);
   s.onload=()=>{clearTimeout(timer);ok(window.supabase);};s.onerror=()=>{clearTimeout(timer);fail(Error('SDK unavailable'));};
   document.head.append(s);
 });
}
async function loadClient(){
 const res=await fetch('./employer-auth-config.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('config unavailable');const c=await res.json();
 const local=location.hostname==='127.0.0.1'&&location.protocol==='http:'&&c.supabaseUrl===location.origin;
 if((!local&&!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(c.supabaseUrl||''))||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(c.publishableKey||''))throw Error('invalid config');
 const lib=await sdk();return lib.createClient(c.supabaseUrl,c.publishableKey,{auth:{storageKey:'recruithub-employer-auth',flowType:'implicit'}});
}
const api=(name,params)=>client.rpc(name,params).then(must);
function account(r){
 const employer=r.role==='employer';const hasCompany=Boolean(r.company_name&&r.company_nip);
 return '<article class="card admin-card"><div class="meta">'+badge(r.role)+(employer?(hasCompany?badge(r.verification_status,'На проверке'):badge('unverified','Не проверена')):'')+'</div>'+
 '<h3>'+esc(r.display_name)+'</h3>'+
 (employer&&hasCompany?'<p>'+esc(r.company_name)+' · NIP '+esc(r.company_nip)+'</p>':'')+
 (r.verification_note?'<p class="hint">'+esc(r.verification_note)+'</p>':'')+
 '<p class="admin-value">'+number(r.demo_balance)+' тест. баллов</p><div class="actions">'+
 (employer&&hasCompany?button('Проверить компанию','verify',r.account_id):'')+
 button('Создать операцию','request',r.account_id,'primary')+'</div></article>';
}
function request(r){
 const pending=r.status==='pending',credit=r.operation==='credit',other=r.display_name||r.account_name||r.account_id;
 return '<article class="card admin-card">'+badge(r.status)+'<h3>'+esc(labels[r.operation]||'Операция')+' · '+esc(other)+'</h3><div class="admin-value '+(credit?'admin-positive':'admin-negative')+'">'+(credit?'+':'−')+number(r.amount)+' баллов</div>'+
 '<p>'+esc(r.reason)+'</p><small>'+esc(fmtTime(r.requested_at))+'</small>'+
 (r.review_reason?'<p class="hint">Проверка: '+esc(r.review_reason)+'</p>':'')+
 (pending?'<div class="actions">'+button('Подтвердить','review',r.id,'primary','data-next="approve"')+button('Отклонить','review',r.id,'secondary','data-next="reject"')+'</div>':'')+'</article>';
}
const eventNames={company_submitted:'Компания отправлена на проверку',employer_verification:'Проверка компании',demo_requested:'Операция создана',demo_approved:'Операция подтверждена',demo_rejected:'Операция отклонена'};
function audit(e){
 return '<article class="card admin-card"><h3>'+esc(eventNames[e.event_type]||e.event_type)+'</h3><p>'+esc(e.reason||'')+'</p>'+
 '<small>'+esc(fmtTime(e.created_at))+'</small><small>Кто: <code>'+esc(e.actor_id)+'</code></small>'+
 (e.request_id?'<small>Операция: <code>'+esc(e.request_id)+'</code></small>':'')+
 (e.details&&Object.keys(e.details).length?'<details><summary>Детали</summary><pre class="admin-details">'+esc(JSON.stringify(e.details,null,2))+'</pre></details>':'')+'</article>';
}
async function render(){
 tell('Загрузка…');
 const names={accounts:'rh_admin_accounts',requests:'rh_admin_demo_requests',audit:'rh_admin_audit'};
 const data=await api(names[tab],{p_limit:LIMIT+1,p_offset:page*LIMIT});const list=Array.isArray(data)?data:[];rows=list.slice(0,LIMIT);
 const title='<section class="panel admin-head"><h1>Админка RecruitHub</h1><p>Проверяй компании и подтверждай только тестовые операции. Реальные балансы и счета здесь не используются.</p></section>';
 const tabs='<nav class="tabs" aria-label="Разделы админки">'+['accounts','requests','audit'].map(k=>button(labels[k],'tab',k,'secondary','aria-current="'+(tab===k?'page':'false')+'"')).join('')+'</nav>';
 const pager=(page||list.length>LIMIT)?'<div class="pager">'+(page?button('Назад','prev'):'')+'<span>'+String(page+1)+'</span>'+(list.length>LIMIT?button('Дальше','next'):'')+'</div>':'';
 $('app').innerHTML=title+tabs+(rows.length?'<div class="grid">'+rows.map({accounts:account,requests:request,audit}[tab]).join('')+'</div>':'<p class="empty panel">Пока нет записей.</p>')+pager;
 tell('');
}
const reason='<label class="wide">Причина<textarea name="reason" required minlength="4" maxlength="500" rows="3"></textarea></label>';
function keys(data){return Object.fromEntries(new FormData(data));}
function open(title,fields,submit,fn){
 $('dialog-title').textContent=title;
 $('dialog-body').innerHTML='<form class="dialog-form"><div class="dialog-scroll"><div class="form-status" role="status" aria-live="polite"></div><fieldset class="form-grid">'+fields+'</fieldset></div><div class="dialog-footer">'+button('Отмена','close')+'<button class="primary" type="submit">'+esc(submit)+'</button></div></form>';
 callback=fn;invoker=document.activeElement;$('dialog').showModal();
}
async function handle(b){
 const {act,id,next}=b.dataset;
 if(act==='close'){if(!busy)$('dialog').close();return;}
 if(busy||!user)return;
 busy=true;b.disabled=true;
 try{
  if(act==='tab'&&['accounts','requests','audit'].includes(id)){tab=id;page=0;await render();}
  if(act==='next'||act==='prev'){page+=act==='next'?1:-1;await render();}
  if(act==='verify'){
    const a=rows.find(x=>x.account_id===id);if(!a?.company_nip||!a.company_submission_id)return;
    const desc='<p class="wide">'+esc(a.company_name)+' · NIP '+esc(a.company_nip)+'</p>';
    open('Проверка компании',desc+'<label class="wide">Решение<select name="status"><option value="verified">Подтвердить</option><option value="rejected">Отклонить</option></select></label>'+reason,'Сохранить решение',
    async d=>{await api('rh_admin_set_employer_verification',{p_employer_id:id,p_status:d.status,p_reason:d.reason.trim(),p_expected_submission_id:a.company_submission_id});});
  }
  if(act==='request'){
    const a=rows.find(x=>x.account_id===id);if(!a)return;
    const idem=crypto.randomUUID();
    open('Создать тестовую операцию','<p class="wide">'+esc(a.display_name)+' · '+number(a.demo_balance)+' тест. баллов</p>'+
     '<label>Действие<select name="operation"><option value="credit">Начислить</option><option value="debit">Списать</option></select></label><label>Баллы<input name="amount" type="number" inputmode="numeric" min="1" max="1000000" step="1" required></label>'+reason,'Отправить на проверку',
     async d=>{await api('rh_admin_create_demo_request',{p_account_id:id,p_operation:d.operation,p_amount:Number(d.amount),p_reason:d.reason.trim(),p_idempotency_key:idem});tab='requests';page=0;});
  }
  if(act==='review'&&['approve','reject'].includes(next)){
    const row=rows.find(x=>x.id===id);if(row?.status!=='pending')return;
    open(next==='approve'?'Подтвердить операцию':'Отклонить операцию','<p class="wide">'+esc(labels[row.operation])+' · '+number(row.amount)+' тестовых баллов</p>'+
     '<p class="wide hint">Запрос: '+esc(row.reason)+'</p>'+reason,next==='approve'?'Подтвердить':'Отклонить',
     async d=>{await api('rh_admin_review_demo_request',{p_request_id:id,p_decision:next,p_reason:d.reason.trim()});});
  }
 }catch(e){tell(explain(e),true);}finally{busy=false;b.disabled=false;}
}
$('app').addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b)handle(b);});
$('dialog').addEventListener('click',e=>{const b=e.target.closest('button[data-act=close]');if(b)handle(b);});
$('close').addEventListener('click',()=>{if(!busy)$('dialog').close();});
$('dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
$('dialog').addEventListener('close',()=>{callback=null;if(invoker?.isConnected)invoker.focus();});
$('dialog').addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!callback)return;const data=keys(e.target), fields=e.target.querySelector('fieldset'), b=e.target.querySelector('[type=submit]'), err=e.target.querySelector('.form-status');
 busy=true;fields.disabled=true;b.disabled=true;tell('Проверяю…',false,err);
 try{await callback(data);$('dialog').close();await render();tell('Сохранено в тестовом проекте.');}
 catch(error){tell(explain(error),true,$('dialog').open?err:$('status'));}
 finally{busy=false;fields.disabled=false;b.disabled=false;}
});
if(window.visualViewport){const update=()=>document.documentElement.style.setProperty('--visible-h',Math.floor(visualViewport.height)+'px');update();visualViewport.addEventListener('resize',update,{passive:true});}
async function start(){
 tell('Проверяю доступ…');
 try{
  client=await loadClient();const ses=must(await client.auth.getSession()).session;
  if(!ses){deny(false);tell('');return;}
  user=must(await client.auth.getUser()).user;
  if(!user||await api('rh_admin_access')!==true){deny(Boolean(user));tell('');return;}
  client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){user=null;deny(false);tell('');}});
  await render();
 }catch(e){deny(Boolean(user));tell(explain(e),true);}
}
start();
