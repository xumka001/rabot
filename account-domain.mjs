// Poland-specific checks. A checksum validates format, not ownership or registration.
export function normalizeNip(raw){
 const s=String(raw??'').replace(/[ -]/g,'');
 if(!/^\d{10}$/.test(s)||s[0]==='0'||/^(\d)\1{9}$/.test(s))throw Error('nip');
 if([6,5,7,2,3,4,5,6,7].reduce((n,w,i)=>n+w*Number(s[i]),0)%11!==Number(s[9]))throw Error('nip');
 return s;
}
export function normalizePolishIban(raw){
 const compact=String(raw??'').replace(/\s/g,'').toUpperCase();
 const s=/^\d{26}$/.test(compact)?'PL'+compact:compact;
 if(!/^PL\d{26}$/.test(s))throw Error('iban');
 const moved=s.slice(4)+s.slice(0,4);let remainder=0;
 for(const x of moved){const digits=/[A-Z]/.test(x)?String(x.charCodeAt(0)-55):x;for(const digit of digits)remainder=(remainder*10+Number(digit))%97;}
 if(remainder!==1)throw Error('iban');return s;
}
export function normalizeDetails(input,role){
 if(!['employer','recruiter'].includes(role))throw Error('role');
 const name=String(input.name??'').trim();
 if([...name].length<2||[...name].length>120)throw Error('name');
 const phone=String(input.phone??'').trim().replace(/[ ()-]/g,'');
 if(phone&&!/^\+?[0-9]{7,15}$/.test(phone))throw Error('phone');
 const raw=String(input.nip??'').trim();
 return {contact_name:name,phone:phone||null,recruiter_nip:role==='recruiter'&&raw?normalizeNip(raw):null};
}
export function latestStatus(details,reviews){
 if(!details)return 'none';
 const match=reviews.find(r=>r.details_updated_at===details.updated_at);
 return ['pending','verified','rejected'].includes(match?.status)?match.status:'none';
}
export const isAccountRole=r=>r==='employer'||r==='recruiter';
export const isUuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
