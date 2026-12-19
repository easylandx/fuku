// Fuku worker for Cloudflare Workers
// Routes: GET /preview?url=...   POST /chat  (proxy to Pollinations with a secret key)
// Settings > Variables and Secrets:  POLLINATIONS_KEY (Secret, required for /chat)
//                                    POLLINATIONS_MODEL (Text, optional, default below)
const ALLOWED=['https://easylandx.github.io'];
const DEFAULT_MODEL='openai/gpt-5.4-nano';

const cors=req=>{const o=req.headers.get('origin')||'';
  return{'access-control-allow-origin':ALLOWED.includes(o)?o:ALLOWED[0],'access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS','vary':'origin'}};
const J=(req,o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors(req),'content-type':'application/json'}});

export default{async fetch(req,env){
  const u=new URL(req.url),origin=req.headers.get('origin');
  if(req.method==='OPTIONS')return new Response(null,{headers:cors(req)});
  if(origin&&!ALLOWED.includes(origin))return J(req,{error:'origin not allowed'},403);

  if(u.pathname==='/preview'){
    try{
      const t=new URL(u.searchParams.get('url'));
      if(!/^https?:$/.test(t.protocol)||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(t.hostname))throw 0;
      const r=await fetch(t,{headers:{'user-agent':'Mozilla/5.0 FukuBot'},redirect:'follow'});
      const h=(await r.text()).slice(0,200000);
      const m=re=>{const x=h.match(re);return x?x[1].replace(/&amp;/g,'&').replace(/&#39;/g,"'").trim():''};
      return J(req,{title:m(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)||m(/<title[^>]*>([^<]+)/i),
        description:m(/<meta[^>]+(?:property=["']og:description["']|name=["']description["'])[^>]+content=["']([^"']+)/i)});
    }catch(e){return J(req,{},400)}
  }

  if(u.pathname==='/chat'&&req.method==='POST'){
    if(!env.POLLINATIONS_KEY)return J(req,{error:'POLLINATIONS_KEY secret is not set'},500);
    let b;try{b=await req.json()}catch{return J(req,{error:'bad json'},400)}
    const messages=(Array.isArray(b.messages)?b.messages:[]).slice(-12).map(m=>({role:m.role==='assistant'||m.role==='system'?m.role:'user',content:String(m.content||'').slice(0,12000)}));
    if(!messages.length)return J(req,{error:'no messages'},400);
    const r=await fetch('https://gen.pollinations.ai/v1/chat/completions',{method:'POST',
      headers:{'content-type':'application/json','authorization':'Bearer '+env.POLLINATIONS_KEY},
      body:JSON.stringify({model:env.POLLINATIONS_MODEL||DEFAULT_MODEL,messages,max_tokens:900})});
    return new Response(r.body,{status:r.status,headers:{...cors(req),'content-type':'application/json'}});
  }
  return new Response('Fuku worker ready',{headers:cors(req)});
}}
