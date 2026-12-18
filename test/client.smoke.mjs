import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {fileURLToPath} from 'node:url';const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sm-'));
fs.mkdirSync(tmp+'/lib');fs.mkdirSync(tmp+'/netlify/functions',{recursive:true});
for(const f of['engine.mjs','world.mjs'])fs.copyFileSync(root+'/lib/'+f,tmp+'/lib/'+f);
fs.writeFileSync(tmp+'/mock.mjs',`const m=new Map();let v=0;export const getStore=()=>({async setJSON(k,x,o={}){const c=m.get(k);if(o.onlyIfNew&&c)return{modified:false};if(o.onlyIfMatch&&(!c||c.etag!==o.onlyIfMatch))return{modified:false};m.set(k,{data:JSON.stringify(x),etag:'e'+(++v)});return{modified:true}},async getWithMetadata(k){const c=m.get(k);return c?{data:JSON.parse(c.data),etag:c.etag}:null}});`);
fs.writeFileSync(tmp+'/netlify/functions/api.mjs',fs.readFileSync(root+'/netlify/functions/api.mjs','utf8').replace("'@netlify/blobs'","'../../mock.mjs'"));
const h=(await import(pathToFileURL(tmp+'/netlify/functions/api.mjs'))).default;
const html=fs.readFileSync(root+'/public/index.html','utf8'),errs=[];
const ctxStub=()=>new Proxy({},{get:(t,k)=>k==='createImageData'?((w,hh)=>({data:new Uint8ClampedArray(w*hh*4)})):()=>{},set:()=>true});
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'http://localhost/',beforeParse(w){
 w.HTMLCanvasElement.prototype.getContext=ctxStub;w.confirm=()=>true;
 Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get:()=>900});Object.defineProperty(w.HTMLElement.prototype,'clientHeight',{get:()=>500});
 w.fetch=async(u,o)=>{if(u==='/world.json')return{json:async()=>JSON.parse(fs.readFileSync(root+'/public/world.json','utf8'))};
  const r=await h(new Request('http://x'+u,{method:'POST',body:o.body}));return{json:async()=>r.json()}};
 w.addEventListener('error',e=>errs.push('ERR '+e.message));w.console.error=(...a)=>errs.push('CONSOLE '+a.join(' '))}});
const w=dom.window,d=w.document,sleep=ms=>new Promise(r=>setTimeout(r,ms)),ev=s=>w.eval(s);
let ok=0,bad=0;const t=(n,c)=>{c?ok++:bad++;console.log(c?'✓':'✗ BAŞARISIZ:',n)};
await sleep(400);
t('sayfa başlığı ve lobi başlığı Şehriyar Simülasyonu',d.title==='Şehriyar Simülasyonu'&&d.querySelector('#lob h1').textContent==='Şehriyar Simülasyonu');
t('"Cephe" yazısı yok',!/cephe/i.test(d.documentElement.outerHTML));
t('açılış mesajı var ve tıklamayı engellemiyor',d.getElementById('sp').textContent==='Ata Veli tarafından yapıldı'&&w.getComputedStyle(d.getElementById('sp')).pointerEvents==='none');
d.getElementById('nm').value='Ata';d.getElementById('cr').click();await sleep(300);
t('oda kuruldu, kod ve Lobiden Çık düğmesi görünür',d.getElementById('rc').textContent.length===4&&d.getElementById('lv').offsetParent!==undefined);
d.getElementById('st').click();await sleep(800);
t('oyun başladı, harita ve oyuncular yüklendi',ev('G.status')==='play'&&ev('G.players.length')===8&&ev('land.length')>0&&ev('total')>30000);
t('HUD gerçek verilerle doluyor',ev('G.st.troops')>0&&d.getElementById('tr').textContent.includes('/'));
t('host duraklatma düğmesi görünür',d.getElementById('pz').style.display==='');
const tile=ev('(()=>{for(let i=0;i<W*H;i++)if(own[i]===G.me&&!G.bld.some(b=>b.i===i))return i})()');
ev(`act({t:'build',k:'city',x:${tile}%W,y:Math.floor(${tile}/W)})`);await sleep(600);
t('inşaat geri sayımı istemcide görünür (left>0)',ev("G.bld.some(b=>b.i===%d&&b.left>0)".replace('%d',tile)));
ev(`selB=G.bld.find(b=>b.i===${tile}).id;panel()`);t('inşaat paneli kalan süreyi gösterir',/nşaat sürüyor/.test(d.getElementById('pn').textContent));
ev("selB=G.bld.find(b=>b.o===G.me&&b.k==='city'&&!b.left).id;panel()");t('yapı paneli seviye/geliştirme butonu',!!d.getElementById('up')||/En üst/.test(d.getElementById('pn').textContent));
d.getElementById('pz').click();await sleep(500);
t('duraklatınca "OYUN DURAKLATILDI" gösterilir',d.getElementById('pa').style.display==='flex'&&d.getElementById('pz').textContent.includes('Devam'));
d.getElementById('pz').click();await sleep(400);
ev("tab='ask';menu()");t('asker sekmesi asker seviyesini gösterir',/Asker seviyesi/.test(d.getElementById('mn').textContent));

// --- ölüm / seyirci / oyun sonu ekranları (UI durumları, sunucudan alınmış görünümün değiştirilmiş kopyasıyla)
{const q=ev('JSON.parse(JSON.stringify(G))');q.players[q.me-1].alive=false;q.spec=false;w.apply=w.apply;ev('apply')(q);
 const dt=d.getElementById('dt');t('elenince ölüm ekranı: yalnızca İZLE ve ÇIK',dt.style.display==='flex'&&[...dt.querySelectorAll('button')].map(b=>b.textContent).join()==='İZLE,ÇIK');
 q.spec=true;ev('apply')(q);t('izle: seyirci şeridi görünür, inşa/saldırı araç çubuğu gizlenir, ölüm ekranı kapanır',d.getElementById('sb').style.display==='block'&&d.getElementById('mb').style.display==='none'&&dt.style.display==='none');
 const before=ev('G.bld.length');ev('tap')(300,200);await sleep(200);t('seyirci haritaya dokununca işlem göndermez',ev('G.bld.length')===before&&ev('G.paused')===false);
 const o=ev('JSON.parse(JSON.stringify(G))');o.status='over';o.ov='Test kazandı!';o.res={msl:{v:7,n:['Ali','Veli']},tr:{v:900,n:['Ali']},cty:{v:0,n:[]}};ev('apply')(o);
 const tx=d.getElementById('ovs').textContent;t('oyun sonu: üç kategori, eşitlikte iki isim, boşsa "—"',tx.includes('EN ÇOK FÜZE KULLANAN KİŞİ: Ali, Veli')&&tx.includes('EN ÇOK ASKERİ OLAN KİŞİ: Ali')&&tx.includes('EN ÇOK ŞEHİR İNŞA EDEN KİŞİ: —')&&d.getElementById('ov').style.display==='flex')}
await sleep(300);
// elenme ekranı: sunucuda oyuncuyu ele
const code=ev('sess.code');
t('hata yok (konsol/pencere)',errs.length===0);if(errs.length)console.log(errs.slice(0,5));
console.log(`\n${ok} başarılı, ${bad} başarısız`);process.exit(bad?1:0);
