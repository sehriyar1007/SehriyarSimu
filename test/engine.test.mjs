import * as E from '../lib/engine.mjs';
let ok=0,bad=0;const t=(n,c)=>{if(c){ok++;console.log('✓',n)}else{bad++;console.log('✗ BAŞARISIZ:',n)}};
const W=E.W,xy=i=>({x:i%W,y:i/W|0});
function game(){const s=E.createRoom('T','Ali');E.addHuman(s,'Veli');E.use(s);E.start(s,true);E.use(s);const c=E.ctx();return{s,own:c.own,land:c.land,P:s.players}}
const free=(g,f=()=>true)=>{for(let i=0;i<E.N;i++)if(g.land[i]&&!g.own[i]&&f(i))return i};
const mine=(g,pid,f=()=>true)=>{for(let i=0;i<E.N;i++)if(g.own[i]===pid&&!g.s.bld.some(b=>b.i===i)&&f(i))return i;const j=free(g,f);g.own[j]=pid;g.P[pid-1].cnt++;return j};
const coast=g=>i=>[i-1,i+1,i-W,i+W].some(j=>!g.land[j]);
const put=(g,k,o,i)=>{if(g.own[i]!==o){g.own[i]=o;g.P[o-1].cnt++}const b=E.mkB(k,o,i);g.s.bld.push(b);return b};
const build=(g,pid,k,f)=>{const i=mine(g,pid,f);g.P[pid-1].gold=9999;const n=g.s.bld.length;const r=E.doAct(pid,{id:'b'+Math.random(),t:'build',k,...xy(i)});return{r,b:g.s.bld[n],i}};
const steps=n=>{for(let i=0;i<n;i++)E.step()};
// --- gerçek dünya haritası
t('Ankara Türkiye, Paris Fransa, Tokyo Japonya',E.countryAt(32.8,39.9)==='Türkiye'&&E.countryAt(2.3,48.8)==='Fransa'&&E.countryAt(139.7,35.7)==='Japonya');
t('Atlantik ortası deniz, Kahire Mısır',E.countryAt(-30,30)===null&&E.countryAt(31.2,30)==='Mısır');
{const g=game();t('her oyuncu gerçek bir ülkeyle ve başkent şehriyle başlar',g.P.every(p=>p.country&&p.cnt>=60&&g.s.bld.filter(b=>b.o===p.id&&b.k==='city').length===1&&p.stat.cty===0));
 t('ülkeler tamamen sahiplenilir, farklı ülkeler',new Set(g.P.map(p=>p.country)).size===g.P.length);
 const r1=E.unpack(E.pack(g.s));t('RLE kayıt birebir',r1.own.every((v,i)=>v===g.own[i]))}
// --- inşaat süreleri (sunucu tikleriyle: 1 tik = 0,5 sn)
{const g=game(),p=g.P[0];const B={};for(const k of['city','port','factory','silo','sam','barracks','post','fleet']){const f=(k==='port'||k==='fleet')?coast(g):undefined;const r=build(g,1,k,f);B[k]=r.b;t(`${k} inşa emri kabul edildi`,!!r.b&&r.b.k===k)}
 const T=g.s.tick;t('şehir/liman/fabrika 5 sn (10 tik), silo/SAM 10 sn (20 tik)',[B.city,B.port,B.factory].every(b=>b.dn-T===10)&&[B.silo,B.sam].every(b=>b.dn-T===20));
 t('kışla, karakol, filo anında',[B.barracks,B.post,B.fleet].every(b=>b.dn<=T));
 const c0=E.calc()[1].cities;steps(9);t('9 tikte şehir hâlâ tamamlanmadı (şehir sayısı artmadı)',g.s.tick<B.city.dn&&E.calc()[1].cities===c0);
 t('tamamlanmayan yapı yükseltilemez',(p.gold=9999,E.doAct(1,{id:'x1',t:'up',b:B.city.id}))==='bad'&&B.city.lv===1);
 steps(1);t('10. tikte şehir aktif, sayaç doğru (+1 şehir, inşa istatistiği 1)',E.calc()[1].cities===c0+1&&p.stat.cty===1);
 t('silo bitmeden nükleer atılamaz',(p.gold=9999,E.doAct(1,{id:'n1',t:'nuke',x:5,y:5}),p.gold===9999));
 steps(10);t('20. tikte silo hazır, nükleer artık ücret keser',(p.gold=9999,E.doAct(1,{id:'n2',t:'nuke',x:5,y:5}),p.gold===9999-E.NUKE))}
// --- duraklatma
{const g=game(),p=g.P[0];const r=build(g,1,'city');steps(4);const left=r.b.dn-g.s.tick;
 E.setPause(g.s,true,Date.now());const tk=g.s.tick;E.advance(Date.now()+120000);
 t('duraklatılınca simülasyon ilerlemez',g.s.tick===tk);
 t('duraklatılınca hiçbir işlem yapılamaz',E.doAct(1,{id:'pz1',t:'prod',on:1})==='paused'&&E.doAct(2,{id:'pz2',t:'prod',on:0})==='paused');
 t('inşaatın kalan süresi duraklamada korunur',r.b.dn-g.s.tick===left);
 const now=Date.now();E.setPause(g.s,false,now);E.advance(now+1000);t('devam edince tikler kaldığı yerden ilerler',g.s.tick===tk+2);
 steps(left-2);t('kalan süre bitince şehir tamamlanır',g.s.tick>=r.b.dn&&p.stat.cty===1)}
// --- kapasite / üretim / ekonomi
{const g=game(),p=g.P[0];const c0=E.calc()[1];const city=put(g,'city',1,free(g));const c1=E.calc()[1];
 t('şehir kapasiteyi artırır',c1.cap>c0.cap);
 g.s.bld.push(E.mkB('post',1,free(g)));const c2=E.calc()[1];t('bina üretim hızını artırır, kapasiteyi değil',c2.rate>c1.rate&&c2.cap===c1.cap);
 const ct=E.calc()[1].cap;g.s.bld=g.s.bld.filter(b=>b!==city);t('şehir kaybı kapasiteyi düşürür',E.calc()[1].cap<ct);
 p.troops=E.calc()[1].cap;E.step();t('kapasite dolunca üretim durur',p.troops<=E.calc()[1].cap+1e-9);
 p.troops=100;p.prodOn=false;E.step();t('üretim kapatılınca durur',p.troops===100);p.prodOn=true;
 const c=put(g,'city',1,free(g));p.gold=1000;const cost=E.upCost('city',1);E.doAct(1,{id:'u1',t:'up',b:c.id});
 t('yükseltme seviye+para',c.lv===2&&p.gold===1000-cost);E.doAct(1,{id:'u1',t:'up',b:c.id});t('aynı işlem kimliği 2. kez uygulanmaz',c.lv===2&&p.gold===1000-cost);
 p.gold=1;E.doAct(1,{id:'u2',t:'up',b:c.id});t('parasız yükseltme reddedilir',c.lv===2)}
// --- kışla
{const g=game(),p=g.P[0],q=g.P[1];const r=build(g,1,'barracks');const bk=r.b;t('kışla anında kurulur, asker seviyesi 1',!!bk&&p.sl===1);
 for(let i=0;i<3;i++){p.gold=9999;E.doAct(1,{id:'k'+i,t:'up',b:bk.id})}
 t('kışla seviye 4 => asker seviyesi 4, saldırı/savunma gücü artar',bk.lv===4&&p.sl===4&&E.F.atk(4)>E.F.atk(1)&&E.F.def(4)>E.F.def(1));
 // kışla vurulunca sıfırlanma: ele geçirme
 p.sl=5;bk.lv=5;E.takeTile(bk.i,2);t('kışla ele geçirilince seviye 1, asker seviyesi 1',bk.lv===1&&bk.o===2&&p.sl===1);

 g.s.bld=g.s.bld.filter(b=>b!==bk);p.sl=4;
 // savaş hesabında gerçekten kullanılıyor mu: karo başına maliyet
 const edge=(pid,to)=>{for(let i=0;i<E.N;i++)if(g.own[i]===pid)for(const n of[i-1,i+1,i-W,i+W])if(g.land[n]&&g.own[n]===pid&&n!==i){g.own[n]=to;g.P[pid-1].cnt--;if(to)g.P[to-1].cnt++;return{i,n}}};
  const per=sl=>{const nb=edge(1,0).n;p.sl=sl;g.s.atk=[];p.troops=5000;const c0=p.cnt;E.doAct(1,{id:'a'+sl+Math.random(),t:'atk',f:1,...xy(nb)});const t0=g.s.atk[0].t;E.step();const e=g.s.atk.find(a=>a.att===1),left=e?e.t:0;return(t0-left)/(p.cnt-c0)};
 const c1=per(1),c10=per(10);t('saldırı gücü gerçek hesapta: seviye 10 askerin tile maliyeti 1.5/atk(10)',Math.abs(c1-1.5)<1e-6&&Math.abs(c10-1.5/E.F.atk(10))<1e-6);
 // savunma: rakibin toprağına saldırı
  const perD=sl=>{const k2=edge(2,1).i;q.prodOn=false;q.sl=sl;p.sl=1;g.s.atk=[];p.troops=5000;q.troops=q.cnt*.5;const c0=p.cnt;E.doAct(1,{id:'d'+sl+Math.random(),t:'atk',f:1,...xy(k2)});const t0=g.s.atk[0].t;E.step();const e=g.s.atk.find(a=>a.att===1&&a.def===2),left=e?e.t:0;return(t0-left)/(p.cnt-c0)};
 const d1=perD(1),d10=perD(10);t('savunma gücü gerçek hesapta: rakip seviye 10 ise saldırı pahalılaşır',Math.abs(d10/d1-E.F.def(10))<1e-6);
 // füze isabeti
 const g2=game(),a=g2.P[0],d=g2.P[1];const bb=put(g2,'barracks',2,mine(g2,2));bb.lv=6;d.sl=6;const fl=put(g2,'fleet',1,mine(g2,1));fl.lv=3;fl.ms=9;
 const far=mine(g2,2);// füze menzili için filoyu hedefin yanına taşı
 fl.i=bb.i;a.gold=0;const bi=bb.i;E.doAct(1,{id:'fm',t:'missile',b:fl.id,...xy(bi)});
 t('füze isabeti kışlanın asker seviyesini sıfırlar',d.sl===1&&!g2.s.bld.includes(bb));
 d.sl=1;const tile=mine(g2,2);const b3=put(g2,'barracks',2,tile);d.gold=9999;E.doAct(2,{id:'ku',t:'up',b:b3.id});
 t('sıfırlandıktan sonra tekrar geliştirilerek asker seviyesi yükselir',b3.lv===2&&d.sl===2)}
// --- filo füze sayısı
{const g=game(),p=g.P[0];const fl=put(g,'fleet',1,mine(g,1));const tgt=free(g,i=>Math.hypot(i%W-fl.i%W,(i/W|0)-(fl.i/W|0))<60&&Math.hypot(i%W-fl.i%W,(i/W|0)-(fl.i/W|0))>20);
 for(const L of[1,2,5,10]){fl.lv=L;fl.ms=20;E.doAct(1,{id:'m'+L,t:'missile',b:fl.id,...xy(tgt)});t(`filo seviye ${L}: tek saldırıda ${L} füze (stok 20→${20-L})`,Math.round(fl.ms)===20-L)}
 fl.lv=5;fl.ms=3;E.doAct(1,{id:'ms',t:'missile',b:fl.id,...xy(tgt)});t('stok yetersizse yalnızca stok kadar atılır',Math.round(fl.ms)===0);
 fl.lv=10;fl.ms=20;const before=p.stat.msl;E.doAct(1,{id:'dm',t:'missile',b:fl.id,...xy(tgt)});E.doAct(1,{id:'dm',t:'missile',b:fl.id,...xy(tgt)});
 t('aynı füze emri tekrarlanınca fazladan atış ve çift sayım yok',Math.round(fl.ms)===10&&p.stat.msl===before+10)}
// --- SAM
{const g=game(),p=g.P[0];const si=mine(g,2);const sam=put(g,'sam',2,si);put(g,'silo',1,mine(g,1));let n=0;const nuke=()=>{p.gold=1000;E.doAct(1,{id:'n'+n++,t:'nuke',...xy(si)})};
 nuke();nuke();t('SAM iki nükleeri engeller',sam.ch===0&&g.own[si]===2);t('hak bitince dolum başlar',sam.rdy>g.s.tick);
 nuke();t('3. nükleer geçer',g.own[si]===0);
 const s2=put(g,'sam',2,mine(g,2));s2.ch=0;s2.rdy=g.s.tick+2;steps(3);t('dolum bitince haklar yenilenir',s2.ch===2);
 t('SAM seviyesi hak/dolum/menzili iyileştirir',E.F.samMax(5)>2&&E.F.samCd(5)<E.F.samCd(1)&&E.F.samRg(5)>E.F.samRg(1))}
// --- fabrika / ticaret
{const g=game(),p=g.P[0];const pi=mine(g,1),port=put(g,'port',1,pi);const fi=mine(g,1,i=>i!==pi&&Math.hypot(i%W-pi%W,(i/W|0)-(pi/W|0))<20)||pi+1;const fac=put(g,'factory',1,fi);
 g.s.bld=g.s.bld.filter(b=>b!==port);steps(1);t('limansız/ham maddesiz fabrika durur',fac.on===0&&fac.prod===0);
 g.s.bld.push(port);port.raw=50;p.gold=500;steps(2);t('limandan ham madde alıp üretir ve kazandırır',fac.prod>0&&fac.earn>0);
 t('işlenen mal ham maddeden düşer',fac.raw+fac.prod<=50.01);
 g.P[0].ally.push(2);g.P[1].ally.push(1);const ip=put(g,'port',2,mine(g,2));ip.i=fi+2;ip.raw=40;g.s.bld=g.s.bld.filter(b=>b!==port);fac.raw=0;const og=g.P[1].gold;steps(1);
 t('müttefik limandan mal alınır, liman sahibi ücret kazanır',fac.tr[2]>0&&g.P[1].gold>og)}
// --- elenme / seyirci / çıkış / lobi
{const g=game();E.lose(2);const d=g.P[1];t('elenen oyuncu işlem yapamaz',E.doAct(2,{id:'e1',t:'prod',on:1})==='x');
 E.spectate(d);t('izle: seyirci olur, hâlâ işlem yapamaz',d.spec===true&&E.doAct(2,{id:'e2',t:'build',k:'city',x:1,y:1})==='x');
 const g2=game();const live=g2.P[1];E.spectate(live);t('hayattaki oyuncu seyirci olamaz',live.spec===false);
 g2.s.host=1;g2.P[1].human=true;E.leave(g2.s,g2.P[0]);t('oyunda çıkan oyuncu left olur, sahiplik devredilir',g2.P[0].left&&g2.s.host===2);
 const lb=E.createRoom('L','A');E.addHuman(lb,'B');E.addHuman(lb,'C');E.leave(lb,lb.players[0]);t('lobiden çıkış: oyuncu silinir, sahiplik sıradaki oyuncuya geçer',lb.players.length===2&&lb.players[0].name==='B'&&lb.host===1&&lb.players[0].id===1)}
// --- oyun sonu istatistikleri
{const g=game(),P=g.P;P[0].stat.msl=5;P[1].stat.msl=5;P[2].stat.cty=7;P[0].stat.cty=2;P[0].troops=900;P[1].troops=400;
 P[0].ally=[2];P[1].ally=[1];for(let i=3;i<=8;i++)E.lose(i);steps(1);const r=g.s.res;
 t('oyun sona erer (ittifak zaferi)',g.s.status==='over'&&!!g.s.ov);
 t('füze: eşitlikte iki oyuncu da listelenir',r.msl.v===5&&r.msl.n.length===2&&r.msl.n.includes(P[0].name)&&r.msl.n.includes(P[1].name));
 t('asker: oyun sonundaki aktif asker sayısı',r.tr.n[0]===P[0].name&&r.tr.v>=900);
 t('şehir: elenmiş oyuncunun inşa istatistiği korunur',r.cty.n[0]===P[2].name&&r.cty.v===7)}
// --- kayıt/yükleme
{const g=game();steps(3);const rt=E.unpack(JSON.parse(JSON.stringify(E.pack(g.s))));E.use(rt);E.step();t('JSON kayıt sonrası oyun devam eder',rt.tick===4);
 const v=E.view(1,Date.now(),0);t('görünüm: inşaat süresi, asker seviyesi, bağlantılar',v.bld.every(b=>'left' in b)&&v.st.sl===1&&Array.isArray(v.links)&&v.host===true)}
console.log(`\n${ok} başarılı, ${bad} başarısız`);process.exit(bad?1:0);
