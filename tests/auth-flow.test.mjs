import test from 'node:test';
import assert from 'node:assert/strict';
import {canRegister,roleIntent,validPassword,validToken,signUpAccount,requestRecovery,verifyRecovery} from '../auth-flow.mjs';
test('signup off by default, flags must be actual booleans',()=>{
 assert.equal(canRegister({}),false);assert.equal(canRegister({publicRegistrationEnabled:'true'}),false);assert.equal(canRegister({publicRegistrationEnabled:true}),true);
});
test('role intent cannot select owner or administrator',()=>{
 for(const r of ['admin','owner','administrator',null,undefined,'Employer'])assert.equal(roleIntent(r),'');
 assert.equal(roleIntent('employer'),'employer');assert.equal(roleIntent('recruiter'),'recruiter');
});
test('password and recovery token bounds',()=>{
 assert.equal(validPassword('a'.repeat(11)),false);assert.equal(validPassword('a'.repeat(12)),true);assert.equal(validPassword('a'.repeat(129)),false);
 assert.equal(validToken('a'.repeat(20)),true);assert.equal(validToken('abc&token=x'),false);
});
test('registration invokes signUp with email confirmation redirect and unprivileged intent',async()=>{
 let payload;const client={auth:{signUp:async p=>{payload=p;return {data:{user:{id:'fake'},session:null},error:null}}}};
 await signUpAccount(client,{email:'test@example.invalid',password:'a'.repeat(12)},'recruiter','https://example.invalid/account');
 assert.equal(payload.options.data.rh_role_intent,'recruiter');assert.equal(payload.options.emailRedirectTo,'https://example.invalid/account');
 await assert.rejects(signUpAccount(client,{email:'test@example.invalid',password:'a'.repeat(12)},'admin','https://example.invalid/account'));
});
test('reject and clear unexpected signup session',async()=>{
 let scope;const client={auth:{signUp:async()=>({data:{session:{}},error:null}),signOut:async p=>{scope=p.scope}}};
 const result=await signUpAccount(client,{email:'test@example.invalid',password:'a'.repeat(12)},'employer','https://example.invalid/account');
 assert.ok(result.error);assert.equal(scope,'local');
});
test('password reset only calls the recovery API and verifies recovery token type',async()=>{
 let request,verify;const client={auth:{resetPasswordForEmail:async(...a)=>{request=a;return {error:null}},verifyOtp:async a=>{verify=a;return {error:null}}}};
 await requestRecovery(client,'test@example.invalid','https://example.invalid/reset');
 assert.equal(request[1].redirectTo,'https://example.invalid/reset');
 await verifyRecovery(client,'a'.repeat(20));assert.deepEqual(verify,{token_hash:'a'.repeat(20),type:'recovery'});
 await assert.rejects(verifyRecovery(client,'bad'));
});
