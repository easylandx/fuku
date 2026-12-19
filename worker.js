// Fuku worker for Cloudflare Workers. Routes: GET /preview?url=...  and  POST /chat (proxy to Pollinations)
const CORS={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'content-type':'application/json'}});
export default{async fetch(req){
  const u=new URL(req.url);
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(u.pathname==='/preview'){
    try{
      const t=new URL(u.searchParams.get('url'));
      if(!/^https?:$/.test(t.protocol)||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(t.hostname))throw 0;
      const r=await fetch(t,{headers:{'user-agent':'Mozilla/5.0 FukuBot'},redirect:'follow'});
      const h=(await r.text()).slice(0,200000);
      const m=re=>{const x=h.match(re);return x?x[1].replace(/&amp;/g,'&').replace(/&#39;/g,"'").trim():''};
      return J({title:m(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)||m(/<title[^>]*>([^<]+)/i),
        description:m(/<meta[^>]+(?:property=["']og:description["']|name=["']description["'])[^>]+content=["']([^"']+)/i)});
    }catch(e){return J({},400)}
  }
  if(u.pathname==='/chat'&&req.method==='POST'){
    const r=await fetch('https://text.pollinations.ai/openai',{method:'POST',headers:{'content-type':'application/json'},body:await req.text()});
    return new Response(r.body,{status:r.status,headers:{...CORS,'content-type':'application/json'}});
  }
  return new Response('Fuku worker ready',{headers:CORS});
}}
