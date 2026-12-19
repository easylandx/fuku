// Fuku worker (merged). Routes:
//   GET  /preview?url=...   (alias /unfurl)  link title, description, image
//   POST /chat              (alias /ask)     proxy to Pollinations with your secret key
//   PUT|GET /backup                          zip snapshot in KV (needs TOKEN + KV binding BACKUP)
//   POST /session                            PIN check (needs PIN)
// Secrets: POLLINATIONS_KEY (chat), TOKEN (backup), PIN (optional)
// Text vars (optional): POLLINATIONS_MODEL, ALLOW_ORIGIN (comma-separated list)
const DEFAULT_ORIGIN='https://easylandx.github.io',DEFAULT_MODEL='openai/gpt-5.4-nano';
const origins=env=>(env.ALLOW_ORIGIN||DEFAULT_ORIGIN).split(',').map(s=>s.trim());
const cors=(req,env)=>{const o=req.headers.get('origin')||'',a=origins(env);
  return{'access-control-allow-origin':a.includes(o)?o:a[0],'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PUT,OPTIONS','vary':'origin'}};
const J=(req,env,o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors(req,env),'content-type':'application/json'}});
const privateHost=h=>/^(localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1|\[?f[cd])/i.test(h)||h.endsWith('.local')||h.endsWith('.internal');
const meta=(html,k)=>{const m=html.match(new RegExp('<meta[^>]+(?:property|name)=["\']'+k+'["\'][^>]*content=["\']([^"\']*)["\']','i'))||html.match(new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']'+k+'["\']','i'));return m&&m[1].replace(/&amp;/g,'&').replace(/&#39;/g,"'").trim()};
const authed=(r,env)=>!!env.TOKEN&&r.headers.get('authorization')==='Bearer '+env.TOKEN;

async function preview(req,env,u){
  let t;try{t=new URL(u.searchParams.get('url'))}catch{return J(req,env,{error:'bad url'},400)}
  try{
    for(let hop=0;hop<4;hop++){
      if(!/^https?:$/.test(t.protocol)||privateHost(t.hostname)||(t.port&&!['80','443'].includes(t.port)))return J(req,env,{error:'blocked'},400);
      const x=await fetch(t,{redirect:'manual',headers:{'user-agent':'Mozilla/5.0 FukuBot/2'},signal:AbortSignal.timeout(6000)});
      if(x.status>=300&&x.status<400&&x.headers.get('location')){t=new URL(x.headers.get('location'),t);continue}
      const h=(await x.text()).slice(0,200000),ti=h.match(/<title[^>]*>([^<]*)/i);
      return J(req,env,{title:meta(h,'og:title')||(ti&&ti[1].trim())||t.hostname,description:meta(h,'og:description')||meta(h,'description')||'',image:meta(h,'og:image')||''});
    }
    return J(req,env,{error:'too many redirects'},400);
  }catch{return J(req,env,{error:'fetch failed'},502)}
}

async function chat(req,env){
  if(!env.POLLINATIONS_KEY)return J(req,env,{error:'POLLINATIONS_KEY secret is not set'},500);
  let b;try{b=await req.json()}catch{return J(req,env,{error:'bad json'},400)}
  const messages=(Array.isArray(b.messages)?b.messages:[]).slice(-12).map(m=>({role:m.role==='assistant'||m.role==='system'?m.role:'user',content:String(m.content||'').slice(0,12000)}));
  if(!messages.length)return J(req,env,{error:'no messages'},400);
  const r=await fetch('https://gen.pollinations.ai/v1/chat/completions',{method:'POST',
    headers:{'content-type':'application/json','authorization':'Bearer '+env.POLLINATIONS_KEY},
    body:JSON.stringify({model:env.POLLINATIONS_MODEL||DEFAULT_MODEL,messages,max_tokens:900})});
  return new Response(r.body,{status:r.status,headers:{...cors(req,env),'content-type':'application/json'}});
}

export default{async fetch(req,env){
  const u=new URL(req.url),origin=req.headers.get('origin'),p=u.pathname;
  if(req.method==='OPTIONS')return new Response(null,{headers:cors(req,env)});
  if(p==='/')return new Response('Fuku worker ready',{headers:cors(req,env)});
  if(!origin||!origins(env).includes(origin))return J(req,env,{error:'origin not allowed'},403);
  if((p==='/preview'||p==='/unfurl')&&req.method==='GET')return preview(req,env,u);
  if((p==='/chat'||p==='/ask')&&req.method==='POST')return chat(req,env);
  if(p==='/session'&&req.method==='POST'){const b=await req.json().catch(()=>({}));return J(req,env,{ok:!!env.PIN&&b.pin===env.PIN})}
  if(p==='/backup'){
    if(!env.BACKUP)return J(req,env,{error:'KV binding BACKUP is not set'},501);
    if(!authed(req,env))return J(req,env,{error:'unauthorized'},401);
    if(req.method==='PUT'){const b=await req.arrayBuffer();if(b.byteLength>24e6)return J(req,env,{error:'too large (KV limit 25 MB)'},413);
      await env.BACKUP.put('snapshot',b);await env.BACKUP.put('at',String(Date.now()));return J(req,env,{ok:true})}
    if(req.method==='GET'){const b=await env.BACKUP.get('snapshot','arrayBuffer');
      return b?new Response(b,{headers:{...cors(req,env),'content-type':'application/octet-stream'}}):J(req,env,{error:'none'},404)}
  }
  return J(req,env,{error:'not found'},404);
}}
