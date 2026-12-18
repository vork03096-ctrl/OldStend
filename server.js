const express=require('express'),http=require('http'),{Server}=require('socket.io'),store=require('./store'),crypto=require('crypto'),SKINS=require('./public/skins.js');
const MAP=require('./public/map.js');
const app=express();app.use(express.static('public',{setHeaders:r=>r.setHeader('Cache-Control','no-cache')}));
app.get('/',(req,res)=>{const fs=require('fs'),path=require('path'),pub=path.join(__dirname,'public');
 const n=f=>+((f.match(/\((\d+)\)/)||[])[1]||0),find=d=>fs.existsSync(d)?fs.readdirSync(d).filter(f=>/^index.*\.html$/i.test(f)).sort((x,y)=>n(y)-n(x)).map(f=>path.join(d,f))[0]:null;
 const h=find(pub)||find(__dirname);if(h)return res.sendFile(h);
 const ls=d=>fs.existsSync(d)?fs.readdirSync(d).join(', '):'папки нет';
 res.status(404).send('index.html не найден.<br>Корень репозитория: '+ls(__dirname)+'<br>Папка public: '+ls(pub))});
const srv=http.createServer(app),io=new Server(srv);
const PORT=process.env.PORT||3000,MIN=+process.env.MIN_PLAYERS||2,MAXP=10,WIN=7;
const W={pistol:{dmg:25,rate:300,price:0},rifle:{dmg:30,rate:100,price:2700},sniper:{dmg:100,rate:1200,price:4750},knife:{dmg:50,rate:550,price:0,melee:1}};
const mkWB=ws=>ws.map(w=>({mn:[w.x-w.w/2,0,w.z-w.d/2],mx:[w.x+w.w/2,w.h,w.z+w.d/2]}));let WB=mkWB(MAP.walls);
const rooms=[],online={};let nid=1;
const clean=s=>String(s||'').trim(),pub=a=>({name:a.name,gold:a.gold,elo:a.elo,skins:a.skins,equip:a.equip,admin:!!a.admin});
const hash=(pw,salt)=>crypto.scryptSync(pw,salt,32).toString('hex');
const pwOk=(a,pw)=>{const x=Buffer.from(hash(pw,a.salt),'hex'),y=Buffer.from(a.hash,'hex');return x.length===y.length&&crypto.timingSafeEqual(x,y)};
function save(a){store.put(a).catch(console.error);const o=online[a.login];if(o)o.sock.emit('acc',pub(a))}
const all=r=>Object.values(r.players),now=()=>Date.now(),cnt=(r,t)=>all(r).filter(p=>p.team===t).length;
function rayBox(o,d,mn,mx){let t0=0,t1=1e9;for(let i=0;i<3;i++){if(Math.abs(d[i])<1e-9){if(o[i]<mn[i]||o[i]>mx[i])return null}else{let a=(mn[i]-o[i])/d[i],b=(mx[i]-o[i])/d[i];if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return null}}return t0}
const msg=(r,t)=>io.to(r.n).emit('msg',t);
function segD(a,b,s){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L2=d[0]*d[0]+d[1]*d[1]+d[2]*d[2]||1;let u=((s.x-a[0])*d[0]+(s.y-a[1])*d[1]+(s.z-a[2])*d[2])/L2;u=Math.max(0,Math.min(1,u));return Math.hypot(a[0]+d[0]*u-s.x,a[1]+d[1]*u-s.y,a[2]+d[2]*u-s.z)}
function seen(r,v,q){if(v===q||v.team===q.team)return true;if(v.acc.admin&&v.cheat&&v.cheat.wh&&r.mode!=='ranked')return true;
 const o=[v.x,v.y+(v.cr?1.1:1.6),v.z];for(const h of[1,1.7]){const t=[q.x,q.y+h,q.z],d=[t[0]-o[0],t[1]-o[1],t[2]-o[2]],L=Math.hypot(...d)||1,u=d.map(c=>c/L);let b=false;for(const w of WB){const k=rayBox(o,u,w.mn,w.mx);if(k!==null&&k<L){b=true;break}}for(const sm of r.smokes||[])if(segD(o,t,sm)<sm.r){b=true;break}if(!b)return true}return false}
function hurt(r,a,q,amt,w,h){if(a!==q)a.sock.emit('hit',!!h);q.sock.emit('dmg');q.hp-=amt;if(q.hp<=0){q.hp=0;q.alive=false;if(a!==q)a.money=Math.min(16000,a.money+300);io.to(r.n).emit('kill',{k:a.name,v:q.name,w,h})}}
const setPh=(r,ph,ms)=>{r.ph=ph;r.end=now()+ms};
function newRoom(mode,mapId){const r={n:'r'+nid++,mode,mapId,map:MAP.maps[mapId],WB:mkWB(MAP.maps[mapId].walls),players:{},sc:{T:0,CT:0},round:0,bomb:null,nades:[],smokes:[]};setPh(r,'wait',3000);rooms.push(r);return r}
function startRound(r){r.round++;r.bomb=null;r.nades=[];r.smokes=[];for(const p of all(r)){if(!p.alive){p.weapon='pistol';p.weapons={pistol:1,knife:1}}p.gren=1;p.smk=1;p.y=0;p.alive=true;p.hp=100;p.use=false;p.useT=0;p.x=(Math.random()-.5)*24;p.z=MAP.spawn[p.team].z;p.ls=now()}setPh(r,'freeze',5000);msg(r,'Раунд '+r.round+'. Закупка')}
function endRound(r,win,why){r.sc[win]++;for(const p of all(r))p.money=Math.min(16000,p.money+(p.team===win?3000:1900));setPh(r,'end',4000);msg(r,why+'. Раунд за '+win)}
function nearSite(p){for(const k in MAP.sites){const s=MAP.sites[k];if(Math.hypot(p.x-s.x,p.z-s.z)<s.r)return k}return null}
function tick(r){const t=now();WB=r.WB;r.smokes=r.smokes.filter(q=>q.end>t);
 if(r.ph!=='wait'&&(!cnt(r,'T')||!cnt(r,'CT'))){r.sc={T:0,CT:0};r.round=0;setPh(r,'wait',3000)}
 if(r.ph==='wait'){if(t>=r.end&&all(r).length>=MIN&&cnt(r,'T')&&cnt(r,'CT')){for(const p of all(r)){p.money=800;p.weapon='pistol';p.weapons={pistol:1,knife:1}}startRound(r)}}
 else if(r.ph==='freeze'){if(t>=r.end)setPh(r,'live',90000)}
 else if(r.ph==='live'){
  for(const p of all(r)){
   if(!p.alive||!p.use){p.useT=0;continue}
   if(p.team==='T'&&!r.bomb){if(nearSite(p)){p.useT=p.useT||t;if(t-p.useT>=3000){r.bomb={x:p.x,z:p.z,at:t+35000};p.useT=0;msg(r,'Бомба установлена на '+nearSite(p))}}else p.useT=0}
   else if(p.team==='CT'&&r.bomb&&Math.hypot(p.x-r.bomb.x,p.z-r.bomb.z)<3){p.useT=p.useT||t;if(t-p.useT>=5000){endRound(r,'CT','Бомба обезврежена');break}}
   else p.useT=0}
  if(r.ph==='live'){
   const a=x=>all(r).filter(p=>p.team===x&&p.alive).length;
   if(r.bomb&&t>=r.bomb.at)endRound(r,'T','Бомба взорвалась');
   else if(!a('CT'))endRound(r,'T','CT уничтожены');
   else if(!a('T')&&!r.bomb)endRound(r,'CT','T уничтожены');
   else if(t>=r.end&&!r.bomb)endRound(r,'CT','Время вышло')}}
 else if(r.ph==='end'&&t>=r.end){
  if(r.sc.T>=WIN||r.sc.CT>=WIN){const win=r.sc.T>=WIN?'T':'CT';
   if(r.mode==='ranked')for(const p of all(r)){const a=p.acc;a.elo=Math.max(0,a.elo+(p.team===win?25:-20));if(p.team===win)a.gold+=10;save(a)}
   io.to(r.n).emit('over',{win});r.sc={T:0,CT:0};r.round=0;for(const p of all(r)){p.alive=false;p.weapon='pistol';p.weapons={pistol:1,knife:1}}setPh(r,'wait',8000)}
  else startRound(r)}
 if(r.ph==='live'){r.nades=r.nades.filter(n=>{const dn=.05;n.vy-=18*dn;let nx=n.x+n.vx*dn,ny=n.y+n.vy*dn,nz=n.z+n.vz*dn;
  if(ny<.15){ny=.15;n.vy*=-.4;n.vx*=.7;n.vz*=.7}
  for(const b of WB)if(ny<b.mx[1]&&nx>b.mn[0]-.1&&nx<b.mx[0]+.1&&nz>b.mn[2]-.1&&nz<b.mx[2]+.1){if(n.x<=b.mn[0]-.1||n.x>=b.mx[0]+.1)n.vx*=-.5;else n.vz*=-.5;nx=n.x;nz=n.z}
  n.x=nx;n.y=ny;n.z=nz;if(t<n.at)return true;
  if(n.sm){r.smokes.push({x:n.x,y:1.5,z:n.z,r:4.2,end:t+14000});io.to(r.n).emit('smk',{x:n.x,y:n.y,z:n.z});return false}io.to(r.n).emit('boom',{x:n.x,y:n.y,z:n.z});
  for(const q of all(r)){if(!q.alive||(q.team===n.o.team&&q!==n.o))continue;const d=Math.hypot(q.x-n.x,q.z-n.z);if(d>6)continue;
   const o=[n.x,Math.max(n.y,.3),n.z],v=[q.x-n.x,1-o[1],q.z-n.z],L=Math.hypot(...v)||1,u=v.map(c=>c/L);let blk=false;
   for(const b of WB){const k=rayBox(o,u,b.mn,b.mx);if(k!==null&&k<L)blk=true}
   if(!blk)hurt(r,n.o,q,Math.round(110*(1-d/6)),'gren',false)}
  return false})}
 const base={ph:r.ph,left:Math.max(0,(r.bomb&&r.ph==='live'?r.bomb.at:r.end)-t),sc:r.sc,round:r.round,nades:r.nades.map(n=>[n.x,n.y,n.z]),smokes:r.smokes.map(q=>[q.x,q.y,q.z,q.r]),bomb:r.bomb&&{x:r.bomb.x,z:r.bomb.z},
  };for(const v of all(r))v.sock.emit('snap',{...base,pl:all(r).filter(q=>seen(r,v,q)).map(q=>({id:q.id,name:q.name,team:q.team,x:q.x,y:q.y,z:q.z,yaw:q.yaw,pitch:q.pitch,cr:q.cr,alive:q.alive}))});
 for(const p of all(r))p.sock.emit('me',{hp:p.hp,money:p.money,weapon:p.weapon,own:Object.keys(p.weapons),gren:p.gren,smk:p.smk,alive:p.alive,team:p.team,prog:p.useT?Math.min(1,(t-p.useT)/(p.team==='T'?3000:5000)):0})}
setInterval(()=>rooms.forEach(tick),50);
io.on('connection',socket=>{let room=null,p=null,acc=null,tries=0;
 const H=(ev,f)=>socket.on(ev,async(d,cb)=>{cb=typeof cb==='function'?cb:()=>{};try{cb((await f(d))||{ok:true})}catch(e){console.error(e);cb({err:'Ошибка сервера'})}});
 const enter=async a=>{const o=online[a.login];if(o){a=o.acc;if(o.sock!==socket){o.sock.emit('msg','Вход с другого устройства');o.sock.disconnect()}}
  online[a.login]={sock:socket,acc:a};acc=a;a.token=a.token||crypto.randomBytes(24).toString('hex');await store.put(a);return{ok:true,token:a.token,acc:pub(a)}};
 H('register',async d=>{d=d||{};const login=clean(d.login),pw=String(d.pw||'');
  if(!/^[A-Za-z0-9_]{3,16}$/.test(login))return{err:'Логин: 3–16 символов, латиница, цифры, _'};
  if(pw.length<6)return{err:'Пароль не короче 6 символов'};
  if(await store.get(login.toLowerCase()))return{err:'Логин занят'};
  const salt=crypto.randomBytes(16).toString('hex');
  return enter({login:login.toLowerCase(),name:login,salt,hash:hash(pw,salt),gold:0,elo:1000,skins:[],equip:{},admin:false})});
 H('login',async d=>{if(++tries>10)return{err:'Слишком много попыток'};d=d||{};const a=await store.get(clean(d.login).toLowerCase());
  if(!a||!pwOk(a,String(d.pw||'')))return{err:'Неверный логин или пароль'};return enter(a)});
 H('resume',async d=>{const a=d&&d.token&&await store.byToken(String(d.token));return a?enter(a):{err:'Сессия истекла'}});
 H('lb',async()=>({ok:true,rows:await store.top()}));
 H('buySkin',async id=>{const s=SKINS[id];if(!acc||!s)return{err:'Нет такого скина'};if(acc.skins.includes(id))return{err:'Уже куплено'};if(acc.gold<s.price)return{err:'Не хватает голды'};acc.gold-=s.price;acc.skins.push(id);save(acc)});
 H('equip',async d=>{if(!acc||!d||!W[d.w])return{err:'Ошибка'};if(d.id&&(!SKINS[d.id]||SKINS[d.id].w!==d.w||!acc.skins.includes(d.id)))return{err:'Скин недоступен'};if(d.id)acc.equip[d.w]=d.id;else delete acc.equip[d.w];save(acc)});
 H('admin',async d=>{if(!acc||!acc.admin||!d)return{err:'Нет доступа'};const login=clean(d.login).toLowerCase(),o=online[login],a=(o&&o.acc)||await store.get(login);if(!a)return{err:'Игрок не найден'};
  if(d.act==='gold'){const n=Math.trunc(+d.amount);if(!isFinite(n))return{err:'Неверная сумма'};a.gold=Math.max(0,a.gold+n)}
  else if(d.act==='skin'&&SKINS[d.skin]){const i=a.skins.indexOf(d.skin),w=SKINS[d.skin].w;if(d.take){if(i>=0)a.skins.splice(i,1);if(a.equip[w]===d.skin)delete a.equip[w]}else if(i<0)a.skins.push(d.skin)}
  else return{err:'Неверная команда'};save(a)});
 
 socket.on('queue',d=>{if(room)return;if(!acc)return;const name=acc.name,mode=d&&d.mode==='ranked'?'ranked':'quick',elo=acc.elo,side0=d&&(d.side==='T'||d.side==='CT')?d.side:null;const mapId=d&&MAP.maps[d.map]?d.map:'yard';
  const avg=r=>all(r).reduce((s,q)=>s+q.acc.elo,0)/(all(r).length||1);
  room=rooms.find(r=>r.mode===mode&&r.mapId===mapId&&all(r).length<MAXP&&(mode==='quick'||Math.abs(avg(r)-elo)<400)&&(!side0||cnt(r,side0)<5))||newRoom(mode,mapId);
  const team=side0&&cnt(room,side0)<5?side0:(cnt(room,'T')<=cnt(room,'CT')?'T':'CT');
  p=room.players[socket.id]={id:socket.id,sock:socket,acc,name,team,x:0,z:MAP.spawn[team].z,yaw:0,pitch:0,hp:100,alive:false,money:800,weapon:'pistol',weapons:{pistol:1,knife:1},gren:1,smk:1,y:0,cr:0,last:0,use:false,useT:0,ls:now()};
  socket.join(room.n);socket.emit('joined',{id:socket.id,mode,elo,map:mapId})});
 socket.on('state',s=>{if(!p||!s)return;p.yaw=+s.yaw||0;p.pitch=+s.pitch||0;p.cr=s.cr?1:0;if(!p.alive||room.ph!=='live')return;
  const t=now(),dt=Math.min((t-p.ls)/1000,.5);p.ls=t;const x=+s.x,z=+s.z;
  if(!isFinite(x)||!isFinite(z)||Math.abs(x)>MAP.size||Math.abs(z)>MAP.size||Math.hypot(x-p.x,z-p.z)>8*dt+.5)return;
  const y=Math.max(0,Math.min(3,+s.y||0));if(room.map.walls.some(w=>y<w.h-.25&&Math.abs(x-w.x)<w.w/2+.3&&Math.abs(z-w.z)<w.d/2+.3))return;p.x=x;p.z=z;p.y=y});
 socket.on('use',v=>{if(p)p.use=!!v});
 const leave=()=>{if(room){delete room.players[socket.id];socket.leave(room.n);if(!all(room).length)rooms.splice(rooms.indexOf(room),1);room=null;p=null}};
 socket.on('leave',leave);
 socket.on('cheat',c=>{if(p&&acc&&acc.admin&&c)p.cheat={aim:!!c.aim,wh:!!c.wh}});
 socket.on('smoke',d=>{if(!p||!p.alive||room.ph!=='live'||!(p.smk>0)||!d||!Array.isArray(d.dir))return;p.smk--;const l=Math.hypot(...d.dir)||1,v=d.dir.map(x=>(+x||0)/l*14);room.nades.push({x:p.x,y:p.y+(p.cr?1.1:1.6),z:p.z,vx:v[0],vy:v[1]+3,vz:v[2],at:now()+1400,o:p,sm:1})});
 socket.on('sw',w=>{if(p&&p.alive&&p.weapons[w])p.weapon=w});
 socket.on('nade',d=>{if(!p||!p.alive||room.ph!=='live'||p.gren<1||!d||!Array.isArray(d.dir))return;p.gren--;const l=Math.hypot(...d.dir)||1,v=d.dir.map(x=>(+x||0)/l*14);room.nades.push({x:p.x,y:p.y+(p.cr?1.1:1.6),z:p.z,vx:v[0],vy:v[1]+3,vz:v[2],at:now()+2000,o:p})});
 socket.on('buy',w=>{if(p&&p.alive&&room.ph==='freeze'&&W[w]&&(p.weapons[w]||p.money>=W[w].price)){if(!p.weapons[w])p.money-=W[w].price;p.weapons[w]=1;p.weapon=w}});
 socket.on('shoot',d=>{if(!p||!p.alive||room.ph!=='live'||!d||!Array.isArray(d.dir))return;WB=room.WB;const wp=W[p.weapon],t=now();if(t-p.last<wp.rate*.9)return;p.last=t;
  const l=Math.hypot(...d.dir)||1;let dir=d.dir.map(v=>(+v||0)/l);const o=[p.x,p.y+(p.cr?1.1:1.6),p.z];
  if(p.cheat&&p.cheat.aim&&p.acc.admin&&room.mode!=='ranked'){let bd=null,ba=.45;for(const q of all(room)){if(q.team===p.team||!q.alive)continue;const tp=[q.x,q.y+(q.cr?1.1:1.5)+.2,q.z],v=[tp[0]-o[0],tp[1]-o[1],tp[2]-o[2]],L=Math.hypot(...v)||1,u=v.map(c=>c/L),ang=Math.acos(Math.min(1,u[0]*dir[0]+u[1]*dir[1]+u[2]*dir[2]));
   if(ang<ba){let blk=false;for(const b of WB){const k=rayBox(o,u,b.mn,b.mx);if(k!==null&&k<L){blk=true;break}}if(!blk){ba=ang;bd=u}}}if(bd)dir=bd}
  let best=wp.melee?2.4:60,hit=null,head=false;
  for(const b of WB){const k=rayBox(o,dir,b.mn,b.mx);if(k!==null&&k<best)best=k}
  for(const q of all(room)){if(q.team===p.team||!q.alive)continue;
   const hh=q.cr?1.1:1.5,th=rayBox(o,dir,[q.x-.2,q.y+hh,q.z-.2],[q.x+.2,q.y+hh+.4,q.z+.2]),tb=rayBox(o,dir,[q.x-.4,q.y,q.z-.4],[q.x+.4,q.y+hh,q.z+.4]),k=th!==null?th:tb;
   if(k!==null&&k<best){best=k;hit=q;head=th!==null}}
  if(!wp.melee)io.to(room.n).emit('tracer',{o,d:dir,t:best});
  if(hit)hurt(room,p,hit,Math.round(wp.dmg*(head&&!wp.melee?2.5:1)),p.weapon,head)});
 socket.on('disconnect',()=>{if(acc&&online[acc.login]&&online[acc.login].sock===socket)delete online[acc.login];leave()})});
process.on('SIGTERM',()=>{io.emit('msg','Сервер обновляется, подождите…');setTimeout(()=>process.exit(0),1500)});
(async()=>{await store.init();const L=(process.env.ADMIN_LOGIN||'').toLowerCase(),PW=process.env.ADMIN_PASSWORD;
 if(L&&PW){const a=(await store.get(L))||{login:L,name:process.env.ADMIN_LOGIN,gold:0,elo:1000,skins:[],equip:{}};a.salt=crypto.randomBytes(16).toString('hex');a.hash=hash(PW,a.salt);a.admin=true;await store.put(a);console.log('Админ:',L)}
 srv.listen(PORT,()=>console.log('Arena on :'+PORT))})();
