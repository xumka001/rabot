const answers={
 jobs:['Лента показывает только реальные вакансии. Пока опубликованных вакансий нет.','./#catalog','Открыть ленту'],
 access:['Пока регистрация закрыта. Вход доступен только для существующих аккаунтов. У обычного аккаунта один кабинет: работодатель или рекрутер.','./employer-account.html?lang=ru','Перейти ко входу'],
 fee:['Комиссия 10% с награды за найм: из 500 zł удерживается 50 zł, рекрутер получает 450 zł. Реальные выплаты пока не подключены.'],
 premium:['Premium пока нельзя купить. Посмотри, для чего он нужен работодателю.','./premium.html','Открыть Premium']
};
const log=document.getElementById('chat');
const buttons=[...document.querySelectorAll('button[data-topic]')];
for(const button of buttons){
 button.setAttribute('aria-pressed','false');
 button.addEventListener('click',()=>{
  const [message,href,label]=answers[button.dataset.topic];
  for(const item of buttons)item.setAttribute('aria-pressed',String(item===button));
  const q=document.createElement('p'), a=document.createElement('p');
  q.className='bubble you';q.textContent=button.textContent;
  a.className='bubble';a.textContent=message;
  if(href){const link=document.createElement('a');link.href=href;link.textContent=label;a.append(document.createElement('br'),link);}
  log.replaceChildren(q,a);
 });
}
