'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');

const root = __dirname;
const storePath = path.join(root, 'data', 'rooms.json');
const rooms = new Map();
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.webmanifest':'application/manifest+json' };
fs.mkdirSync(path.dirname(storePath), { recursive: true });
try { for (const r of JSON.parse(fs.readFileSync(storePath, 'utf8'))) rooms.set(r.key, { ...r, clients:new Set(), members:new Map(), requests:[], md:null, chord:null, history:[], level:r.level || 'medium' }); } catch (e) { if (e.code !== 'ENOENT') console.error('Could not read room store:', e.message); }
function persist() { const rows=[...rooms.values()].map(({key,name,salt,passwordHash,level})=>({key,name,salt,passwordHash,level})); const temp=storePath+'.tmp'; fs.writeFileSync(temp, JSON.stringify(rows, null, 2)); fs.renameSync(temp, storePath); }
function passwordRecord(password) { const salt=crypto.randomBytes(16).toString('hex'); return {salt,passwordHash:crypto.scryptSync(password,salt,64).toString('hex')}; }
function passwordMatches(password, room) { const candidate=crypto.scryptSync(password,room.salt,64), stored=Buffer.from(room.passwordHash,'hex'); return candidate.length===stored.length && crypto.timingSafeEqual(candidate,stored); }
const server = http.createServer((req,res) => {
  let pathname; try { pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname); } catch { res.writeHead(400).end(); return; }
  if (req.method === 'GET' && pathname === '/healthz') { res.writeHead(200, {'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}).end('ok'); return; }
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if (!file.startsWith(root+path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file,(err,data)=>{ if(err){res.writeHead(404).end('Not found');return;} res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});res.end(data); });
});
const wss=new WebSocketServer({server,maxPayload:16*1024});
function send(ws,data){if(ws.readyState===1)ws.send(JSON.stringify(data));}
function publicRoom(r){return {name:r.name,md:r.md,members:[...r.members.values()].map(m=>({username:m.username,isMD:m.username===r.md})),requests:[...r.requests],chord:r.chord,history:r.history.slice(-12),level:r.level};}
function broadcast(r,data){for(const c of r.clients)send(c,data);}
function state(r){broadcast(r,{type:'state',room:publicRoom(r)});}
function clean(r){r.clients.delete(r);if(![...r.clients].some(c=>c.username===r.username))r.room.members.delete(r.username);if(r.room.md===r.username&&!r.room.members.has(r.username))r.room.md=r.room.members.keys().next().value||null;r.room.requests=r.room.requests.filter(n=>r.room.members.has(n));if(!r.room.members.size){r.room.chord=null;r.room.history=[];}state(r.room);}
wss.on('connection',ws=>{
  ws.on('message',raw=>{
    let m;try{m=JSON.parse(raw);}catch{return send(ws,{type:'error',message:'Could not read that message.'});}
    if(m.type==='create'||m.type==='join'){
      const name=String(m.room||'').trim(),key=name.toLocaleLowerCase(),username=String(m.username||'').trim(),password=String(m.password||'');
      if(name.length<2||name.length>32||!/^[\p{L}\p{N} _-]+$/u.test(name))return send(ws,{type:'error',message:'Use 2–32 letters, numbers, spaces, dashes, or underscores for the room name.'});
      if(username.length<1||username.length>24)return send(ws,{type:'error',message:'Your name must be 1–24 characters.'});
      if(password.length<4||password.length>128)return send(ws,{type:'error',message:'Choose a room password with at least 4 characters.'});
      let room=rooms.get(key);
      if(m.type==='create'){
        if(room)return send(ws,{type:'error',message:'That room already exists. Choose Join room and enter its password.'});
        const record=passwordRecord(password);room={key,name,salt:record.salt,passwordHash:record.passwordHash,level:'medium',clients:new Set(),members:new Map(),requests:[],md:null,chord:null,history:[]};rooms.set(key,room);persist();
      }else if(!room||!passwordMatches(password,room))return send(ws,{type:'error',message:'Room not found or the password is incorrect.'});
      if(ws.room)clean(ws);
      const occupied=[...room.clients].find(c=>c.username.toLocaleLowerCase()===username.toLocaleLowerCase());
      if(occupied)return send(ws,{type:'error',message:'That name is already in use in this room.'});
      ws.room=room;ws.username=username;room.clients.add(ws);room.members.set(username,{username});if(!room.md)room.md=username;
      send(ws,{type:'joined',room:publicRoom(room),username});state(room);return;
    }
    const room=ws.room;if(!room)return;
    if(m.type==='terminate'&&ws.username===room.md){broadcast(room,{type:'terminated',roomName:room.name});rooms.delete(room.key);persist();for(const client of room.clients)if(client.readyState===1)client.close(1000,'Room terminated');room.clients.clear();room.members.clear();room.requests=[];}
    else if(m.type==='chord'&&ws.username===room.md){const name=String(m.name||'').slice(0,24),notes=Array.isArray(m.notes)?m.notes.slice(0,12).map(String):[],confidence=Math.max(0,Math.min(100,Number(m.confidence)||0));if(!name)return;room.chord={name,notes,confidence,at:Date.now()};room.history.push(room.chord);room.history=room.history.slice(-12);broadcast(room,{type:'chord',chord:room.chord});}
    else if(m.type==='level'&&ws.username===room.md&&['low','medium','high'].includes(m.level)){room.level=m.level;state(room);}
    else if(m.type==='request'&&ws.username!==room.md&&!room.requests.includes(ws.username)){room.requests.push(ws.username);state(room);}
    else if(m.type==='transfer'&&ws.username===room.md&&room.requests.includes(m.username)&&room.members.has(m.username)){room.md=m.username;room.requests=room.requests.filter(n=>n!==m.username);state(room);}
  });
  ws.on('close',()=>{if(ws.room)clean(ws);});
  ws.on('error',()=>{if(ws.room)clean(ws);});
});
const port=Number(process.env.PORT||3000);server.listen(port,()=>console.log(`Band Chord is ready at http://localhost:${port}`));
process.on('SIGINT',()=>{persist();server.close(()=>process.exit(0));});process.on('SIGTERM',()=>{persist();server.close(()=>process.exit(0));});
