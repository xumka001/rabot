(() => {
 const header=document.querySelector('header'),menu=document.getElementById('mobilepanel'),logo=document.querySelector('.logo'),locale=document.getElementById('home-language');
 const buttons=[...document.querySelectorAll('[data-menu]')];
 const setMenu=open=>{menu.hidden=!open;menu.classList.toggle('open',open);for(const b of buttons){b.classList.toggle('active',open);b.setAttribute('aria-expanded',String(open));}};
 const sync=()=>document.documentElement.style.setProperty('--fixed-header-height',Math.ceil(header.getBoundingClientRect().height)+'px');
 sync();window.addEventListener('resize',sync,{passive:true});if(window.ResizeObserver)new ResizeObserver(sync).observe(header);
 for(const button of buttons)button.addEventListener('click',()=>setMenu(menu.hidden));
 for(const action of document.querySelectorAll('[data-dest]'))action.addEventListener('click',()=>{setMenu(false);location.assign(action.dataset.dest);});
 const goHome=()=>window.scrollTo({top:0,behavior:'smooth'});
 logo.addEventListener('click',goHome);logo.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();goHome();}});
 locale.addEventListener('change',()=>{const v=locale.value;if(!['ru','pl','en','uk','ro'].includes(v))return;location.assign((v==='ru'?'./':'./home-'+v+'.html')+location.hash);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){setMenu(false);buttons.find(b=>b.offsetWidth)?.focus();}});
})();
