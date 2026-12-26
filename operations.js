import {connect,must,onSignOut} from './launch-client.mjs';
import {isUuid} from './account-domain.mjs';
const $=id=>document.getElementById(id);let api,user,owner=false,busy=false;
function status(message='',error=false){$('status').textContent=message;$('status').dataset.error=String(error)}
function el(tag,text,cls){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node}
function button(label,callback,danger=false){const b=el('button',label,'secondary'+(danger?' danger':''));b.type='button';b.addEventListener('click',callback);return b}
async function loadQueue(){
 const rows=must(await api.from('rh_launch_account_reviews').select('user_id,details_updated_at,requested_at,status').eq('status','pending').order('requested_at').limit(50));
 const queue=$('queue');queue.replaceChildren();
 if(!rows.length){queue.append(el('p','Ожидающих заявок нет.'));return}
 const ids=[...new Set(rows.map(r=>r.user_id))];
 const details=must(await api.from('rh_launch_account_details').select('user_id,contact_name,phone,recruiter_nip,updated_at').in('user_id',ids));
 for(const r of rows){
  const d=details.find(x=>x.user_id===r.user_id&&x.updated_at===r.details_updated_at);
  const card=el('article','','review');card.append(el('h3',d?.contact_name||'Профиль изменён или недоступен'),el('p',r.user_id,'muted'));
  if(d){if(d.phone)card.append(el('p','Телефон: '+d.phone));if(d.recruiter_nip)card.append(el('p','NIP: '+d.recruiter_nip))}
  const actions=el('div','','actions');
  if(r.user_id===user.id)actions.append(el('p','Собственную заявку проверить нельзя.'));
  else {if(d)actions.append(button('Подтвердить данные',()=>review(r,'verified')));
   actions.append(button('Отклонить',()=>review(r,'rejected'),true))}
  card.append(actions);queue.append(card);
 }
}
async function review(row,next){
 if(busy||row.user_id===user.id)return;
 if(!window.confirm(next==='verified'?'Подтвердить именно эту версию данных?':'Отклонить эту заявку?'))return;
 busy=true;status('');try{
 must(await api.from('rh_launch_account_reviews').update({status:next}).eq('user_id',row.user_id).eq('details_updated_at',row.details_updated_at).eq('status','pending').select('status').single());
 await loadQueue();status('Решение сохранено.');
 }catch{status('Не удалось сохранить решение. Обновите список.',true)}finally{busy=false}
}
async function loadAdmins(){
 if(!owner)return;const rows=must(await api.from('rh_launch_admin_roles').select('user_id,granted_at').order('granted_at').limit(100));
 const list=$('adminList');list.replaceChildren();
 if(!rows.length){list.append(el('li','Дополнительных администраторов нет.'));return}
 for(const r of rows){const li=el('li',r.user_id+' ');li.append(button('Отозвать доступ',()=>revoke(r.user_id),true));list.append(li)}
}
async function revoke(id){
 if(!owner||busy||!window.confirm('Отозвать доступ этого администратора?'))return;busy=true;
 try{must(await api.from('rh_launch_admin_roles').delete().eq('user_id',id).select('user_id').single());await loadAdmins();status('Доступ отозван.')}
 catch{status('Не удалось отозвать доступ.',true)}finally{busy=false}
}
$('grantForm').addEventListener('submit',async e=>{
 e.preventDefault();const id=$('uid').value.trim();if(!owner||busy||!isUuid(id))return;
 if(id===user.id||!window.confirm('Предоставить аккаунту '+id+' доступ к очереди проверки профилей?'))return;
 busy=true;try{must(await api.from('rh_launch_admin_roles').insert({user_id:id}).select('user_id').single());$('uid').value='';await loadAdmins();status('Администратор назначен.')}
 catch{status('Не удалось назначить администратора. Проверьте UUID.',true)}finally{busy=false}
});
$('refresh').addEventListener('click',async()=>{if(busy)return;busy=true;try{await loadQueue();await loadAdmins();status('')}catch{status('Не удалось обновить список.',true)}finally{busy=false}});
let companyOffset=0;
async function loadCompanies(){
 if(!owner)return;
 const rows=must(await api.rpc('rh_admin_accounts',{p_limit:50,p_offset:companyOffset}));
 if(!Array.isArray(rows))throw Error('accounts');
 const target=$('companyQueue');target.replaceChildren();
 const submitted=rows.filter(r=>r.company_submission_id&&r.company_nip);
 if(!submitted.length)target.append(el('p','На этой странице нет поданных данных компании.'));
 for(const r of submitted){
  const card=el('article','','review');card.append(el('h3',r.company_name||r.display_name),el('p','NIP: '+r.company_nip),el('p',({pending:'Ожидает проверки',verified:'Проверена',rejected:'Отклонена'}[r.verification_status]||'Не проверена'),'muted'));
  if(r.verification_note)card.append(el('p','Последнее решение: '+r.verification_note,'muted'));
  if(r.account_id===user.id){card.append(el('p','Собственную компанию проверить здесь нельзя.'));target.append(card);continue}
  if(r.verification_status==='pending'){
   const label=el('label','Основание решения'), reason=document.createElement('textarea');reason.rows=3;reason.maxLength=500;reason.minLength=4;reason.required=true;label.append(reason);card.append(label);
   const actions=el('div','','actions');
   for(const [next,caption] of [['verified','Подтвердить компанию'],['rejected','Отклонить']])actions.append(button(caption,async()=>{
    if(busy||!owner)return;
    const why=reason.value.trim();if(why.length<4||why.length>500){status('Укажите основание решения (4–500 символов).',true);reason.focus();return}
    if(!window.confirm('Сохранить решение по этой версии данных компании?'))return;
    busy=true;try{must(await api.rpc('rh_admin_set_employer_verification',{p_employer_id:r.account_id,p_status:next,p_reason:why,p_expected_submission_id:r.company_submission_id}));await loadCompanies();status('Решение сохранено.')}
    catch{status('Не удалось сохранить решение. Возможно, компания обновила данные.',true)}finally{busy=false}
   },next==='rejected'));
   card.append(actions);
  }
  target.append(card);
 }
 $('companyPrev').disabled=companyOffset===0;$('companyNext').disabled=rows.length<50;
}
async function companyPage(delta){if(busy||!owner)return;const previous=companyOffset;companyOffset=Math.max(0,companyOffset+delta);busy=true;try{await loadCompanies();status('')}catch{companyOffset=previous;status('Не удалось загрузить список компаний.',true)}finally{busy=false}}
$('companyRefresh').addEventListener('click',()=>companyPage(0));$('companyPrev').addEventListener('click',()=>companyPage(-50));$('companyNext').addEventListener('click',()=>companyPage(50));
async function start(){
 try{
  const c=await connect();if(!c.enabled){status('Новые инструменты управления пока недоступны.');return}if(!c.user){status('Войдите в аккаунт.');return}api=c.api;user=c.user;
  onSignOut(api,()=>location.replace('./employer-account.html?lang=ru'));
  const allowed=must(await api.rpc('rh_launch_admin_access'));if(allowed!==true){status('Доступ запрещён.',true);return}
  owner=must(await api.rpc('rh_owner_access'))===true;$('heading').textContent=owner?'Кабинет владельца RecruitHub':'Кабинет администратора';$('owner').hidden=!owner;$('companyPanel').hidden=!owner;$('legacyAdmin').hidden=!owner;
  await loadQueue();await loadAdmins();await loadCompanies();$('ops').hidden=false;
 }catch{status('Не удалось подключиться к панели управления.',true)}
}
start();
