// Release flags are presentation controls, not security boundaries. Enforce signup
// and role permissions on the Supabase server before enabling either flow.
export const canRegister=config=>config?.publicRegistrationEnabled===true;
export const roleIntent=value=>value==='employer'||value==='recruiter'?value:'';
export const validPassword=value=>typeof value==='string'&&[...value].length>=12&&[...value].length<=128;
export const validToken=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{20,128}$/.test(value);
export async function signUpAccount(client,credentials,role,redirect){
  if(!roleIntent(role)||!validPassword(credentials.password))throw new Error('Invalid registration');
  const result=await client.auth.signUp({email:credentials.email,password:credentials.password,
    options:{emailRedirectTo:redirect,data:{rh_role_intent:role}}});
  // Role intent is user-editable metadata. It must NEVER grant privileges.
  // The actual role always comes from rh_profiles and server-side policies.
  if(result.data?.session){
    // Email confirmation must be enabled server-side. Do not retain an
    // unexpected session returned by a misconfigured auth project.
    await client.auth.signOut({scope:'local'});
    return {error:new Error('Email confirmation not enforced')};
  }
  return result;
}
export async function requestRecovery(client,email,redirect){
  return client.auth.resetPasswordForEmail(email,{redirectTo:redirect});
}
export async function verifyRecovery(client,token){
  if(!validToken(token))throw new Error('Invalid recovery link');
  return client.auth.verifyOtp({token_hash:token,type:'recovery'});
}
