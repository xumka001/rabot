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
async function start(){
 try{
  const c=await connect();if(!c.enabled){status('Новые инструменты управления пока недоступны.');return}if(!c.user){status('Войдите в аккаунт.');return}api=c.api;user=c.user;
  onSignOut(api,()=>location.replace('./employer-account.html?lang=ru'));
  const allowed=must(await api.rpc('rh_launch_admin_access'));if(allowed!==true){status('Доступ запрещён.',true);return}
  owner=must(await api.rpc('rh_owner_access'))===true;$('heading').textContent=owner?'Кабинет владельца RecruitHub':'Кабинет администратора';$('owner').hidden=!owner;$('legacyAdmin').hidden=!owner;
  await loadQueue();await loadAdmins();$('ops').hidden=false;
 }catch{status('Не удалось подключиться к панели управления.',true)}
}
start();
