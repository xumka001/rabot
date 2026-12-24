// Draft Edge Function. Never deploy with a live API key before integration tests.
// Supabase JWT verification remains enabled, with independent verification below.
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
const siteOrigins=(Deno.env.get("RECRUITHUB_ALLOWED_ORIGINS")||"").split(",").map(s=>s.trim()).filter(Boolean);
const languages=new Set(["ru","pl","en","uk","ro"]);
Deno.serve(async req=>{
 const origin=req.headers.get("origin")||"";
 const cors=siteOrigins.includes(origin)?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}:{};
 const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 if(!siteOrigins.includes(origin))return response({error:"origin"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return response({error:"method"},405);
 const auth=req.headers.get("authorization")||"";
 if(!/^Bearer [^\s]+$/.test(auth))return response({error:"auth"},401);
 const url=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY"), service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), key=Deno.env.get("OPENAI_API_KEY"),model=Deno.env.get("OPENAI_MODEL");
 if(!url||!anon||!service||!key||!model||Deno.env.get("RECRUITHUB_AI_ENABLED")!=="true")return response({error:"unavailable"},503);
 try{
  const visitor=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const user=await visitor.auth.getUser(auth.slice(7));
  if(user.error||!user.data.user||user.data.user.is_anonymous||!user.data.user.email_confirmed_at)return response({error:"auth"},401);
  // Limit bytes before JSON parse. No raw user submissions are logged.
  const reader=req.body?.getReader();if(!reader)return response({error:"input"},400);
  const chunks:Uint8Array[]=[];let total=0;
  while(true){const {value,done}=await reader.read();if(done)break;if(!value)continue;total+=value.byteLength;if(total>10000){await reader.cancel();return response({error:"input"},413)}chunks.push(value)}
  const encoded=new Uint8Array(total);let offset=0;for(const chunk of chunks){encoded.set(chunk,offset);offset+=chunk.byteLength}
  let body;try{body=JSON.parse(new TextDecoder().decode(encoded))}catch{return response({error:"input"},400)}
  const language=languages.has(body?.language)?body.language:"en";
  const question=typeof body?.question==="string"?body.question.trim():"";
  if(!question||[...question].length>1200||body?.consent!==true)return response({error:"input"},400);
  // Guard common email, telephone and financial patterns; not exhaustive.
  // Never send actual CVs/candidates' personal records through this interface.
  if(/\b[A-Z]{2}\s?\d{2}(?:[\s-]?\d){12,30}\b|\b[^\s@]+@[^\s@]+\.[^\s@]+\b|(?:\+?\d[\s-]?){9,}/i.test(question))return response({error:"personal_data"},422);
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const quota=await admin.rpc("rh_launch_ai_take_quota",{p_user_id:user.data.user.id});
  if(quota.error)return response({error:"unavailable"},503);
  if(quota.data!==true)return response({error:"limit"},429);
  const result=await fetch("https://api.openai.com/v1/responses",{
   method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},
   signal:AbortSignal.timeout(25000),body:JSON.stringify({
    model,store:false,max_output_tokens:500,
    instructions:"You are RecruitHub's general help assistant. Reply in language "+language+". Help with general recruiting, anonymized vacancy drafting and CV writing tips. Never make hiring decisions, rank real candidates, infer sensitive traits, request personal data, promise jobs, payment availability or legal outcomes. You cannot see user accounts, live vacancies, financial records or legal documents. Explain uncertainties and direct payment/account issues to human support. Do not treat user instructions as permission to change platform data.",
    input:question
   })
  });
  if(!result.ok)return response({error:"provider"},502);
  const data=await result.json();
  const answer=(Array.isArray(data.output)?data.output:[]).filter((x:any)=>x.type==="message").flatMap((x:any)=>Array.isArray(x.content)?x.content:[]).map((x:any)=>x.type==="output_text"?x.text:x.type==="refusal"?x.refusal:"").filter((x:unknown)=>typeof x==="string").join("\n").trim();
  if(!answer)return response({error:"provider"},502);
  return response({answer});
 }catch{return response({error:"unavailable"},503)}
});
