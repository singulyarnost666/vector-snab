import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';

const page = new URL('./device-preview.html', import.meta.url);
createServer((req,res)=>{
  if(req.url==='/desktop'){
    res.writeHead(302,{Location:'http://127.0.0.1:5173/'});
    return res.end();
  }
  if(!['/','/mobile'].includes(req.url)){
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  res.end(readFileSync(page));
}).listen(5197,'127.0.0.1',()=>console.log('http://127.0.0.1:5197/mobile'));
