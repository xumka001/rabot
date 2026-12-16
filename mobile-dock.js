(() => {
 const vv=window.visualViewport, root=document.documentElement;
 const dock=document.getElementById('rhbottom');
 if(!vv || !dock)return;
 const mobile=matchMedia('(max-width: 850px)');
 // A fixed zero-height element gives the native bottom edge even when a
 // browser pins fixed elements differently from the reported layout height.
 const edge=document.createElement('span');
 edge.setAttribute('aria-hidden','true');
 edge.style.cssText='all:initial!important;position:fixed!important;inset:auto 0 0 0!important;height:0!important;visibility:hidden!important;pointer-events:none!important;';
 document.body.append(edge);
 let frame=0, previous=null;
 const sync=()=>{
   frame=0;
   const scale=vv.scale;
   let inset=0;
   if(mobile.matches&&Math.abs(scale-1)<0.02&&vv.height>0){
     const visibleBottom=vv.offsetTop+vv.height;
     inset=Math.round(edge.getBoundingClientRect().bottom-visibleBottom);
   }
   if(inset!==previous){
     previous=inset;
     root.style.setProperty('--rh-dock-inset',inset+'px');
   }
 };
 const queue=()=>{if(!frame)frame=requestAnimationFrame(sync);};
 for(const event of ['scroll','resize'])vv.addEventListener(event,queue,{passive:true});
 for(const event of ['scroll','resize','orientationchange','pageshow'])window.addEventListener(event,queue,{passive:true});
 mobile.addEventListener?.('change',queue);
 sync();queue();
})();
