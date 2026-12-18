// API uçtan uca testi: Netlify Blobs yerine bellek içi sahte depo kullanır (gerçek Netlify'da çalıştırılmaz).
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sh-'));
fs.mkdirSync(tmp+'/lib');fs.mkdirSync(tmp+'/netlify/functions',{recursive:true});
for(const f of['engine.mjs','world.mjs'])fs.copyFileSync(path.join(root,'lib',f),tmp+'/lib/'+f);
fs.writeFileSync(tmp+'/mock.mjs',`const m=new Map();let v=0;export const getStore=()=>({
 async setJSON(k,x,o={}){const c=m.get(k);if(o.onlyIfNew&&c)return{modified:false};if(o.onlyIfMatch&&(!c||c.etag!==o.onlyIfMatch))return{modified:false};const etag='e'+(++v);m.set(k,{data:JSON.stringify(x),etag});return{modified:true,etag}},
 async getWithMetadata(k){const c=m.get(k);return c?{data:JSON.parse(c.data),etag:c.etag}:null}});`);
fs.writeFileSync(tmp+'/netlify/functions/api.mjs',fs.readFileSync(path.join(root,'netlify/functions/api.mjs'),'utf8').replace("'@netlify/blobs'","'../../mock.mjs'"));
const h=(await import(pathToFileURL(tmp+'/netlify/functions/api.mjs'))).default;
const call=async(op,b)=>{const r=await h(new Request('http://x/api?op='+op,{method:'POST',body:JSON.stringify(b)}));return{s:r.status,...(await r.json())}};
let ok=0,bad=0;const t=(n,c)=>{c?ok++:bad++;console.log(c?'✓':'✗ BAŞARISIZ:',n)};
const a=await call('create',{name:'Ali'});t('oda oluşturuldu (4 harf kod, token)',a.code?.length===4&&!!a.tok&&a.view.host===true);
const b=await call('join',{name:'Veli',code:a.code.toLowerCase()});t('ikinci cihaz kodla katıldı, host değil',b.view?.players.length===2&&b.view.host===false);
t('sahte token reddedilir',(await call('state',{code:a.code,tok:'sahte'})).s===401);
t('host olmayan başlatamaz',(await call('start',{code:a.code,tok:b.tok})).s===403);
const c=await call('join',{name:'Can',code:a.code});
// lobiden çıkış + sahiplik devri
const lv=await call('leave',{code:a.code,tok:a.tok});t('lobiden çıkış başarılı',lv.ok===1);
t('çıkan oyuncunun belirteci geçersiz',(await call('state',{code:a.code,tok:a.tok})).s===401);
const l2=await call('state',{code:a.code,tok:b.tok,ev:0});t('diğer oyuncular lobide kalır, sahiplik Veli’ye geçti',l2.view.players.length===2&&l2.view.host===true&&l2.view.me===1);
const st=await call('start',{code:a.code,tok:b.tok,bots:true});t('yeni sahip oyunu başlattı: 8 oyuncu, gerçek ülkeler',st.view.status==='play'&&st.view.players.length===8&&st.view.players.every(p=>!!p.country));
const T=b.tok,Cc=c.tok;
// yetkili duraklatma
t('host olmayan duraklatamaz (sunucu 403)',(await call('pause',{code:a.code,tok:Cc,on:true})).s===403);
const tk0=(await call('state',{code:a.code,tok:T})).view.tick;
const p1=await call('pause',{code:a.code,tok:T,on:true});t('host duraklattı, herkes durumu görür',p1.view.paused===true&&(await call('state',{code:a.code,tok:Cc})).view.paused===true);
await new Promise(r=>setTimeout(r,1600));
const mid=(await call('state',{code:a.code,tok:Cc})).view;t('duraklatılmışken tik ilerlemez',mid.tick===p1.view.tick);
const own1=[];{const v=p1.view;let p=0;for(let i=0;i<v.own.length;i+=2){if(v.own[i]===1)own1.push(p);p+=v.own[i+1]}}
const used=new Set(p1.view.bld.map(q=>q.i)),tile=own1.find(i=>!used.has(i)),W=p1.view.W,pa=await call('act',{code:a.code,tok:T,a:{id:'x1',t:'build',k:'city',x:tile%W,y:Math.floor(tile/W)}});
t('duraklatılmışken işlem reddedilir',pa.r==='paused');
const rs=await call('pause',{code:a.code,tok:T,on:false});t('host devam ettirdi',rs.view.paused===false);
// inşaat + idempotent
const g0=rs.view.gold,act=()=>call('act',{code:a.code,tok:T,a:{id:'b1',t:'build',k:'city',x:tile%W,y:Math.floor(tile/W)},ev:0});
const r1=await act(),r2=await act();const nb=r1.view.bld.find(q=>q.i===tile);
t('inşaat başladı: 5 sn geri sayım, para bir kez düştü',!!nb&&nb.left>=4&&nb.left<=5&&r1.view.gold<g0);
t('aynı işlem kimliği tekrar gelince ikinci kez uygulanmadı',r2.r==='dup'&&r2.view.bld.filter(q=>q.i===tile).length===1);
// elenme / seyirci
t('hayattaki oyuncu seyirci olamaz',(await call('spectate',{code:a.code,tok:T})).view.spec===false);
const lv2=await call('leave',{code:a.code,tok:Cc});t('oyunda çıkış kaydedildi',lv2.ok===1);
t('çıkan oyuncu geri dönemez',(await call('state',{code:a.code,tok:Cc})).s===401);
const j3=await call('state',{code:a.code,tok:T,ev:0});t('oyun diğer oyuncu için devam ediyor, çıkan oyuncu bot oldu',j3.view.players[1].human===0||j3.view.players[2].human===0);
const rc=await call('join',{code:a.code,tok:T});t('token ile yeniden bağlanma aynı oyuncu',rc.view.me===1);
const [r3,r4]=await Promise.all([call('act',{code:a.code,tok:T,a:{id:'p1',t:'atk',x:0,y:0}}),call('act',{code:a.code,tok:T,a:{id:'p2',t:'prod',on:0}})]);
t('eşzamanlı iki işlem kaybolmadan işlendi',r3.s===200&&r4.s===200&&(await call('state',{code:a.code,tok:T})).view.st.prod===false);
t('olmayan oda 404',(await call('state',{code:'ZZZZ',tok:'x'})).s===404);
console.log(`\n${ok} başarılı, ${bad} başarısız`);process.exit(bad?1:0)
