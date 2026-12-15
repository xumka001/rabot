// Builds a production-only RecruitHub cabinet from the tested workspace.
// Run from any directory: node scripts/build-production-workspace.mjs < PUBLIC-CONFIG.json
import {readFile,mkdir,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const output=join(root,'build/recruithub-production');
const files=['employer-account.html','employer-account.js','employer-account.css','market.html','market.js','market.css','reset-password.html','password-recovery.js'];
const testRefs=new Set(['vlnrtuaivmenasjtvbht','aqzcoaopzmyuztdxoyss']);
const raw=[];
for await(const chunk of process.stdin)raw.push(chunk);
const input=JSON.parse(Buffer.concat(raw).toString('utf8'));
const ref=input?.projectRef,key=input?.publishableKey;
if(input?.environment!=='production'||typeof ref!=='string'||!/^[a-z0-9]{20}$/.test(ref)||testRefs.has(ref)||
   typeof key!=='string'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))
 throw Error('A separate production project and a publishable key are required.');
if(Object.keys(input).some(k=>!['environment','projectRef','publishableKey','recoveryEnabled'].includes(k)))
 throw Error('Unexpected config key. Do not pass server keys or credentials.');
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Source changed; review the production transformation before publishing.');return s.replace(a,b);};
const ownProjectCheck=(d)=>"if("+d+".mode!=='production'||"+d+".supabaseUrl!=='https://"+ref+".supabase.co')throw Error('Production config unavailable');";
const accountCopy={
 ru:'Кабинет по приглашению. Публичная регистрация пока закрыта.',
 pl:'Panel dostępny na zaproszenie. Rejestracja publiczna jest zamknięta.',
 en:'Invitation-only workspace. Public registration is closed.',
 uk:'Кабінет за запрошенням. Публічна реєстрація закрита.',
 ro:'Cont disponibil prin invitație. Înregistrarea publică este închisă.'
};
const workspaceCopy={
 ru:'Рабочий кабинет · публикация вакансий и выплаты пока недоступны',
 pl:'Panel roboczy · publikowanie ofert i płatności są jeszcze niedostępne',
 en:'Workspace · vacancy publication and payments are not available yet',
 uk:'Робочий кабінет · публікація вакансій та виплати поки недоступні',
 ro:'Panou de lucru · publicarea ofertelor și plățile nu sunt disponibile încă'
};
function account(s){
 s=replace(s,"msg[0]=titles[lang];msg[1]=roles[5];","msg[0]=titles[lang];msg[1]="+JSON.stringify(accountCopy)+"[lang];");
 s=replace(s,"const retry=$('retry');","const retry=$('retry');toggle.hidden=true;$('account-admin').removeAttribute('href');");
 s=replace(s,"$('recruiter-entry').textContent=roles[6];","$('recruiter-entry').hidden=true;");
 s=replace(s,"    const config = await fetchAuthConfig();","    const config = await fetchAuthConfig();\n    "+ownProjectCheck('config')+"\n    $('recover').hidden=!config.recoveryEnabled;");
 s=replace(s,"  $('recover').hidden=value;","  if(value)$('recover').hidden=true;");
 s=replace(s,"toggle.addEventListener('click', () => { setMode(!registration); tell(null); email.focus(); });","");
 const a=s.indexOf('    const redirect = new URL('),b=s.indexOf('    if (error) {',a);
 if(a<0||b<0)throw Error('Account sign-in code changed.');
 s=s.slice(0,a)+"    const { data,error }=await client.auth.signInWithPassword(credentials);\n"+s.slice(b);
 const c=s.indexOf("  void client.rpc('rh_admin_access')"),d=s.indexOf('  try {',c);
 if(c<0||d<0)throw Error('Admin link handling changed.');
 return s.slice(0,c)+s.slice(d);
}
function market(s){
 s=replace(s,"const isDemo=recruiterEntry&&params.get('demo')==='1';","const isDemo=false;");
 s=replace(s,"$('environment').textContent=T.environment;","$('environment').textContent="+JSON.stringify(workspaceCopy)+"[lang];");
 s=replace(s,"if(!r.ok)throw Error('config unavailable');c=await r.json();","if(!r.ok)throw Error('config unavailable');c=await r.json();"+ownProjectCheck('c'));
 s=replace(s,"if(recruiterEntry&&profile?.role==='employer'){location.replace(recruiterDemoUrl);return;}","");
 s=replace(s,"(recruiter?'<div class=\"recruiter-hero\">'+heading+recruiterBalance(balance)+'</div>':heading)","heading");
 s=replace(s,"recruiter?loadRecruiterBalance():null","null");
 const a=s.indexOf("makeLink(authUrl,T.signIn)+makeLink("),b=s.indexOf("+'</div></section>';",a);
 if(a<0||b<0)throw Error('Workspace sign-in links changed.');
 s=s.slice(0,a)+"makeLink(authUrl,T.signIn)"+s.slice(b);
 // Frontend controls are read-only until backend release gates have been lifted separately.
 s=replace(s," const options=tab==='jobs'?"," const options=false&&tab==='jobs'?");
 s=replace(s,"const actions=isDemo?","const actions=false?(isDemo?");
 s=replace(s,"'aria-pressed=\"'+saved+'\"','favorites');","'aria-pressed=\"'+saved+'\"','favorites')):'';");
 s=replace(s,"(recruiter?button(T.propose,'choose-vacancy','','primary','','plus'):button(T.add,'add','','primary','','plus'))","''");
 s=replace(s,"(isDemo?'':steps(r).map","(true?'':steps(r).map");
 s=replace(s,"if(!profile){roleScreen();return;}","if(!profile){$('app').innerHTML='<section class=\"panel onboard\"><h1>'+esc(T.auth)+'</h1></section>';return;}");
 return s;
}
function recovery(s){
 return replace(s,"const config=await fetchAuthConfig();","const config=await fetchAuthConfig();\n  "+ownProjectCheck('config')+"\n  if(config.recoveryEnabled!==true)throw Error('Recovery is disabled');");
}
const transforms={
 'employer-account.html':s=>s.replace('id="switch"','id="switch" hidden').replace('id="recover"','id="recover" hidden').replace('id="recruiter-entry"','id="recruiter-entry" hidden'),
 'employer-account.js':account,'market.js':market,'password-recovery.js':recovery
};
await mkdir(dirname(output),{recursive:true});
const tmp=await mkdtemp(join(dirname(output),'.rh-production-'));
try{
 for(const file of files){
  let s=await readFile(join(root,file),'utf8');
  s=transforms[file]?transforms[file](s):s;
  await writeFile(join(tmp,file),s,{encoding:'utf8',flag:'wx'});
  if(file.endsWith('.js')){
   const check=spawnSync(process.execPath,['--check',join(tmp,file)],{encoding:'utf8'});
   if(check.status!==0)throw Error(check.stderr||'Syntax check failed');
  }
 }
 await writeFile(join(tmp,'employer-auth-config.json'),JSON.stringify({
  mode:'production',supabaseUrl:'https://'+ref+'.supabase.co',publishableKey:key,recoveryEnabled:input.recoveryEnabled===true
 },null,2)+'\n');
 // Refuse to overwrite an existing output; move it out of the way if a new build is intended.
 await rename(tmp,output);
 console.log('Prepared the invitation-only production workspace. Nothing was deployed.');
}catch(e){await rm(tmp,{recursive:true,force:true});throw e;}
