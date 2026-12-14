const fs=require('fs');let pool=null,mem={};const FILE='data.json';
exports.init=async()=>{
 if(process.env.DATABASE_URL){const{Pool}=require('pg');
  pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.PGSSL==='off'?false:{rejectUnauthorized:false}});
  await pool.query('create table if not exists accounts(login text primary key,data jsonb not null)');console.log('Хранилище: Postgres')}
 else{try{mem=JSON.parse(fs.readFileSync(FILE))}catch{}console.warn('DATABASE_URL не задан: данные в data.json (на Render пропадут при деплое!)')}};
exports.get=async l=>pool?((await pool.query('select data from accounts where login=$1',[l])).rows[0]||{}).data:mem[l];
exports.put=async a=>{if(pool)await pool.query('insert into accounts(login,data) values($1,$2) on conflict(login) do update set data=$2',[a.login,a]);else{mem[a.login]=a;fs.writeFileSync(FILE,JSON.stringify(mem))}};
exports.byToken=async t=>pool?((await pool.query("select data from accounts where data->>'token'=$1",[t])).rows[0]||{}).data:Object.values(mem).find(a=>a.token===t);
exports.top=async()=>pool?(await pool.query("select data->>'name' n,(data->>'elo')::int e from accounts order by e desc limit 10")).rows.map(r=>[r.n,r.e]):Object.values(mem).sort((a,b)=>b.elo-a.elo).slice(0,10).map(a=>[a.name,a.elo]);
