import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {preview} from './web/rules.mjs';
const routes = new Map([['/',['index.html','text/html; charset=utf-8']],['/rules.mjs',['rules.mjs','text/javascript; charset=utf-8']],['/app.mjs',['app.mjs','text/javascript; charset=utf-8']],['/style.css',['style.css','text/css; charset=utf-8']]]);
export function makeServer(){
  return http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'");
    function send(code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj));}
    try {
      const url=new URL(req.url,'http://localhost');
      if(req.method==='GET' && url.pathname==='/api/health') return send(200,{status:'ok',mode:'local_preview',genlayerConnected:false,writesEnabled:false});
      if(req.method==='POST' && url.pathname==='/api/agent-guard/preview'){
        if(!String(req.headers['content-type']).startsWith('application/json'))return send(415,{error:'JSON required'});
        let buf=[], n=0;
        for await(const chunk of req){n+=chunk.length;if(n>24000){send(413,{error:'Payload too large'});return;}buf.push(chunk);}
        let obj; try{obj=JSON.parse(Buffer.concat(buf).toString('utf8'));return send(200,preview(obj.policy,obj.observation));}catch(err){return send(400,{error:'Invalid policy or observation'});}
      }
      if(req.method==='GET' && routes.has(url.pathname)){
        const [file,type]=routes.get(url.pathname);const body=await readFile(new URL('./web/'+file,import.meta.url));
        res.writeHead(200,{'Content-Type':type});return res.end(body);
      }
      return send(404,{error:'Not found'});
    }catch{return send(500,{error:'Internal error'});}
  });
}
if(process.argv[1] && import.meta.url===new URL('file://'+process.argv[1]).href){
  const port=Number(process.env.PORT||8787);makeServer().listen(port,'127.0.0.1',()=>console.log('Agent Guard local preview: http://127.0.0.1:'+port));
}
