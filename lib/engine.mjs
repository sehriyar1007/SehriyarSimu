import world from './world.mjs';
// Şehriyar Simülasyonu sunucu motoru: tüm oyun kuralları ve hesaplamalar burada (sunucuda çalışır).
export const W=world.W,H=world.H,N=W*H,TICK=500,DT=TICK/1000,CAPN=8,R=8,NUKE=300;
export const CT={city:5,port:5,factory:5,silo:10,sam:10}; // inşaat süreleri (sn); listede olmayanlar anında
export const MFIRE=[0,1,2,3,4,5,6,7,8,9,10]; // filo seviyesi -> tek saldırıdaki füze (ayarlanabilir)
export const BASE={city:250,port:200,silo:500,post:150,factory:400,sam:450,fleet:600,barracks:300};
export const upCost=(k,l)=>Math.round(BASE[k]*.8*1.6**(l-1));
export const F={ // merkezi seviye formülleri
 samMax:l=>2+((l-1)>>1),samCd:l=>Math.round(60*.85**(l-1)),samRg:l=>25+5*l,
 pRange:l=>30+6*l,pCap:l=>60*l,pXfer:l=>8*l,pGen:l=>4*l,
 fCap:l=>10*l,fEff:l=>1+.15*(l-1),fMaint:l=>.3*l,
 msCap:l=>3*l+2,msRegen:l=>(1+.1*l)/20,ships:l=>2+l,
 postR:l=>10+(l-1),postX:l=>1+1.5*(1+.15*(l-1)),
 cityCap:l=>1500*(1+.5*(l-1)),cityInc:l=>2.5*(1+.3*(l-1)),bRate:l=>.5+.15*(l-1),gcap:l=>2000*l,atk:l=>1+.12*(l-1),def:l=>1+.12*(l-1)};
const bt=l=>`Asker üretimi +${F.bRate(l).toFixed(2)}/sn`;
export const attrs=(k,l)=>({
 city:[`Asker kapasitesi +${F.cityCap(l)}`,`Gelir +${F.cityInc(l).toFixed(1)}/sn`,bt(l)],
 port:[`Bağlantı menzili ${F.pRange(l)}`,`Ham madde kapasitesi ${F.pCap(l)}`,`Aktarım ${F.pXfer(l)}/sn`,`Ham madde girişi ${F.pGen(l)}/sn`,bt(l)],
 silo:[`Altın depolama +${F.gcap(l)}`,bt(l)],
 post:[`Koruma yarıçapı ${F.postR(l)}`,`Savunma x${F.postX(l).toFixed(2)}`,bt(l)],
 factory:[`Kapasite ${F.fCap(l)}/sn`,`Verim x${F.fEff(l).toFixed(2)}`,`Bakım ${F.fMaint(l).toFixed(1)}/sn`,bt(l)],
 sam:[`Menzil ${F.samRg(l)}`,`Savunma hakkı ${F.samMax(l)}`,`Dolum ${F.samCd(l)} sn`,bt(l)],
 fleet:[`Füze/saldırı ${MFIRE[l]}`,`Füze kapasitesi ${F.msCap(l)}`,`Gemi ${F.ships(l)}`,bt(l)],
 barracks:[`Asker seviyesi ${l}`,`Saldırı gücü x${F.atk(l).toFixed(2)}`,`Savunma gücü x${F.def(l).toFixed(2)}`,bt(l)]}[k]);
const BN=['Selçuk','Bizans','Frank','Viking','Mısır','Pers','Roma','Kartaca'];
export const uid=()=>Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,10);
export const code=()=>Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');
const rand=n=>Math.floor(Math.random()*n);
function hsl(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return[f(0)*255|0,f(8)*255|0,f(4)*255|0]}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// Gerçek dünya haritası (Natural Earth): CID = karo başına ülke numarası (0 = deniz)
const CID=new Uint16Array(N);{let p=0;for(let k=0;k<world.cid.length;k+=2){CID.fill(world.cid[k],p,p+world.cid[k+1]);p+=world.cid[k+1]}}
const LAND=Uint8Array.from(CID,v=>v?1:0),LANDN=LAND.reduce((a,v)=>a+v,0);
export const countryAt=(lon,lat)=>{const x=Math.floor((lon+180)/360*W),y=Math.floor((84-lat)/142*H),c=CID[y*W+x];return c?world.names[c-1]:null};
export const LANDCOUNT=LANDN;
let s,own,land;
export const ctx=()=>({s,own,land});
export const use=st=>{s=st;own=s.own;land=LAND};
const pl=id=>s.players[id-1];
const ok=b=>s.tick>=b.dn; // inşaatı tamamlanmış mı
const nb4=i=>{const x=i%W,y=i/W|0,r=[];if(x>0)r.push(i-1);if(x<W-1)r.push(i+1);if(y>0)r.push(i-W);if(y<H-1)r.push(i+W);return r};
const dist=(a,b)=>Math.hypot(a%W-b%W,(a/W|0)-(b/W|0));
const isAlly=(a,b)=>pl(a).ally.includes(b);
const say=(to,m,req)=>s.ev.push({n:++s.evn,to,m,req});
const fxe=(k,x,y)=>s.ev.push({n:++s.evn,k,x,y});
const mkP=(id,name,h)=>({id,name,tok:h?uid():'',col:hsl((id*47)%360,65,52),human:h,seen:Date.now(),cnt:0,troops:600,gold:300,alive:true,ally:[],prodOn:true,ids:[],sl:1,stat:{msl:0,cty:0},left:false,spec:false});
export const mkB=(k,o,i,by=0,dn=0)=>{const b={id:++s.bid,k,o,i,lv:1,by,dn,cn:by?0:1};if(k==='port')b.raw=0;if(k==='factory')Object.assign(b,{raw:0,prod:0,earn:0,tr:{},on:0});if(k==='sam')Object.assign(b,{ch:F.samMax(1),rdy:0});if(k==='fleet')b.ms=2;return b};
export const createRoom=(c,name)=>({code:c,status:'lobby',host:1,paused:false,res:null,seed:0,tick:0,t:0,bid:0,evn:0,ev:[],bld:[],ships:[],atk:[],pend:[],ov:null,own:null,players:[mkP(1,name,1)]});
export const addHuman=(st,name)=>{if(st.status!=='lobby'||st.players.length>=6)return null;const p=mkP(st.players.length+1,name,1);st.players.push(p);return p};
export function leave(st,p){
 if(st.status==='lobby'){st.players.splice(st.players.indexOf(p),1);st.players.forEach((q,i)=>{q.id=i+1;q.col=hsl((q.id*47)%360,65,52)});st.host=1;return}
 p.left=true;p.human=false; // oyundaysa botu devralır, yetkisi kalmaz
 if(st.host===p.id){const n=st.players.find(q=>q.human&&!q.left);if(n)st.host=n.id}}
export const spectate=p=>{if(!p.alive)p.spec=true};
export const setPause=(st,on,now)=>{st.paused=!!on;st.t=now};
export const pack=st=>{const o=st.own,r=[];if(o){let p=0;while(p<N){const v=o[p];let q=p+1;while(q<N&&o[q]===v)q++;r.push(v,q-p);p=q}}return{...st,own:o?r:null}};
export const unpack=j=>{if(j.own){const o=new Uint8Array(N);let p=0;for(let k=0;k<j.own.length;k+=2){o.fill(j.own[k],p,p+j.own[k+1]);p+=j.own[k+1]}j.own=o}return j};
export function lose(o){const p=pl(o);p.alive=false;p.troops=0;s.bld=s.bld.filter(b=>b.o!==o);s.atk=s.atk.filter(a=>a.att!==o&&a.def!==o);say(0,p.name+' elendi')}
export function takeTile(i,a){const o=own[i];if(o)pl(o).cnt--;own[i]=a;pl(a).cnt++;for(const b of s.bld)if(b.i===i){if(b.k==='barracks'){b.lv=1;if(o)pl(o).sl=1}b.o=a}if(o&&pl(o).cnt<=0)lose(o)}
function claim(id,cx,cy,r){for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++){if(x<0||y<0||x>=W||y>=H)continue;const i=y*W+x;if(land[i]&&!own[i]&&(x-cx)**2+(y-cy)**2<=r*r)takeTile(i,id)}}
export function start(st,bots){s=st;const hs=s.players.length;
 if(hs<2||bots)while(s.players.length<CAPN)s.players.push(mkP(s.players.length+1,BN[s.players.length-hs],0));
 land=LAND;own=s.own=new Uint8Array(N);s.status='play';s.paused=false;
 const ar={};for(let i=0;i<N;i++)if(CID[i])ar[CID[i]]=(ar[CID[i]]||0)+1;
 const pool=Object.keys(ar).map(Number).filter(c=>ar[c]>=60&&ar[c]<=2500);
 for(const p of s.players){const c=pool.splice(rand(pool.length),1)[0];p.country=world.names[c-1];
  const ts=[];for(let i=0;i<N;i++)if(CID[i]===c){takeTile(i,p.id);ts.push(i)}
  let best=null;for(const cp of world.cities)if(cp.cap)for(const t of ts){const d=Math.hypot(t%W-cp.x,(t/W|0)-cp.y);if(d<=3&&(!best||d<best.d))best={d,t,n:cp.n}}
  if(!best){let mx=0,my=0;for(const t of ts){mx+=t%W;my+=t/W|0}mx/=ts.length;my/=ts.length;for(const t of ts){const d=Math.hypot(t%W-mx,(t/W|0)-my);if(!best||d<best.d)best={d,t,n:'Başkent'}}}
  p.capital=best.n;s.bld.push(mkB('city',p.id,best.t))}
 s.t=Date.now();s.tick=0}
function route(from,to){const pv=new Int32Array(N).fill(-2),q=[];
 for(const j of nb4(from))if(!land[j]){pv[j]=-1;q.push(j)}
 const g=new Set(nb4(to).filter(j=>!land[j]));
 for(let h=0;h<q.length;h++){const c=q[h];if(g.has(c)){const p=[];for(let k=c;k!==-1;k=pv[k])p.push(k);return p.reverse()}
  for(const j of nb4(c))if(!land[j]&&pv[j]===-2){pv[j]=c;q.push(j)}}
 return null}
function launch(att,def,f){const A=pl(att),t=A.troops*f;if(t<5)return;A.troops-=t;const e=s.atk.find(a=>a.att===att&&a.def===def);if(e)e.t+=t;else s.atk.push({att,def,t})}
function runAttack(a){const A=pl(a.att),D=a.def?pl(a.def):null,c=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;
  if(land[i]&&own[i]===a.def&&((x>0&&own[i-1]===a.att)||(x<W-1&&own[i+1]===a.att)||(y>0&&own[i-W]===a.att)||(y<H-1&&own[i+W]===a.att)))c.push(i)}
 if(!c.length){A.troops+=a.t;a.t=0;return}
 const posts=D?s.bld.filter(b=>b.k==='post'&&b.o===a.def&&ok(b)):[];
 const k=Math.max(1,Math.ceil(c.length*.5));
 for(let j=0;j<k&&c.length;j++){const r=rand(c.length),i=c[r];c[r]=c[c.length-1];c.pop();
  const dens=D?D.troops/Math.max(1,D.cnt):0;let cost=D?2+dens*1.5:1.5,m=1;
  for(const b of posts)if(dist(b.i,i)<F.postR(b.lv))m=Math.max(m,F.postX(b.lv));
  cost*=m*(D?F.def(D.sl):1)/F.atk(A.sl);if(a.t<cost){A.troops+=a.t;a.t=0;return}
  a.t-=cost;if(D)D.troops=Math.max(0,D.troops-dens);takeTile(i,a.att);if(D&&!D.alive)break}}
function landShip(x){const A=pl(x.o),i=x.tg,D=own[i];if(!A.alive)return;
 if(D===x.o||(D&&isAlly(x.o,D))){A.troops+=x.t;return}
 const dens=D?pl(D).troops/Math.max(1,pl(D).cnt):0,cx=i%W,cy=i/W|0;
 for(let y=cy-3;y<=cy+3;y++)for(let xx=cx-3;xx<=cx+3;xx++){if(xx<0||y<0||xx>=W||y>=H||(xx-cx)**2+(y-cy)**2>9)continue;const j=y*W+xx;
  if(land[j]&&own[j]===D){if(D)pl(D).troops=Math.max(0,pl(D).troops-dens);takeTile(j,x.o)}}
 s.atk.push({att:x.o,def:D,t:x.t});say(D||x.o,A.name+' kıyıya asker çıkardı!')}
function makeAlly(a,b){pl(a).ally.push(b);pl(b).ally.push(a);s.atk=s.atk.filter(x=>!((x.att===a&&x.def===b)||(x.att===b&&x.def===a)));say(0,pl(a).name+' ve '+pl(b).name+' ittifak kurdu')}
// Merkezi ekonomi/asker hesabı: her yerde bu fonksiyon kullanılır
export function calc(){const c={};
 for(const p of s.players)c[p.id]={cap:300+p.cnt*8,rate:2+p.cnt*.01,inc:1.5+p.cnt*.01,bn:0,cities:0,gcap:3000};
 for(const b of s.bld){const q=c[b.o];if(!q||!ok(b))continue;q.bn++;q.rate+=F.bRate(b.lv);
  if(b.k==='city'){q.cities++;q.cap+=F.cityCap(b.lv);q.inc+=F.cityInc(b.lv)}
  if(b.k==='silo')q.gcap+=F.gcap(b.lv)}
 for(const id in c)c[id].rate=Math.min(c[id].rate,60);
 return c}
const links=()=>{const L=[];for(const f of s.bld)if(f.k==='factory'&&ok(f))for(const p of s.bld)if(p.k==='port'&&ok(p)&&(p.o===f.o||(pl(f.o).ally.includes(p.o)))&&dist(p.i,f.i)<=F.pRange(p.lv))L.push([f.id,p.id,p.o!==f.o?1:0]);return L};
function industry(){
 for(const p of s.bld)if(p.k==='port'&&ok(p))p.raw=Math.min(F.pCap(p.lv),p.raw+F.pGen(p.lv)*DT);
 const ports=s.bld.filter(b=>b.k==='port'&&ok(b));
 for(const f of s.bld){if(f.k!=='factory'||!ok(f))continue;const o=pl(f.o);if(!o.alive)continue;
  const cap=F.fCap(f.lv)*DT;let need=Math.max(0,cap*3-f.raw);
  for(const p of ports.filter(p=>(p.o===f.o||isAlly(f.o,p.o))&&dist(p.i,f.i)<=F.pRange(p.lv)).sort((a,b)=>dist(a.i,f.i)-dist(b.i,f.i))){
   const x=Math.min(p.raw,need,F.pXfer(p.lv)*DT);if(x<=0)continue;p.raw-=x;f.raw+=x;need-=x;
   if(p.o!==f.o){pl(p.o).gold+=x*.3;f.tr[p.o]=(f.tr[p.o]||0)+x}}
  const u=Math.min(f.raw,cap*F.fEff(f.lv)),mt=F.fMaint(f.lv)*DT;
  if(u>0&&o.gold>=mt){o.gold-=mt;f.raw-=u;f.prod+=u;const g=u*1.2;o.gold+=g;f.earn+=g-mt;f.on=1}else f.on=0}}
function botThink(B){
 if(B.gold>BASE.city+60){for(let n=0;n<40;n++){const i=rand(N);if(own[i]===B.id&&!s.bld.some(b=>b.i===i)){B.gold-=BASE.city;s.bld.push(mkB('city',B.id,i,B.id,s.tick+Math.round(CT.city/DT)));break}}}
 if(B.troops<150||s.atk.filter(a=>a.att===B.id).length>=2)return;
 const nb=new Set();for(let i=0;i<N;i++){if(own[i]!==B.id)continue;for(const j of nb4(i))if(land[j]&&own[j]!==B.id)nb.add(own[j])}
 let def;if(nb.has(0)&&Math.random()<.75)def=0;
 else{const l=[...nb].filter(v=>v&&pl(v).alive&&!isAlly(B.id,v)).sort((a,b)=>pl(a).troops-pl(b).troops);
  if(!l.length)def=0;else if(pl(l[0]).troops<B.troops*.8||Math.random()<.3)def=l[0];else return}
 launch(B.id,def,.3+Math.random()*.3)}
export function step(){s.tick++;const c=calc();
 for(const p of s.players){if(!p.alive)continue;const q=c[p.id];
  if(p.prodOn&&p.troops<q.cap)p.troops=Math.min(q.cap,p.troops+q.rate*DT);
  p.gold=Math.min(p.gold+q.inc*DT,Math.max(p.gold,q.gcap))}
 industry();
 for(const b of s.bld)if(!b.cn&&ok(b)){b.cn=1;if(b.k==='city'&&b.by)pl(b.by).stat.cty++}
 for(const a of s.atk){if(pl(a.att).alive&&(a.def===0||pl(a.def).alive))runAttack(a);else{if(pl(a.att).alive)pl(a.att).troops+=a.t;a.t=0}}
 s.atk=s.atk.filter(a=>a.t>=1);
 for(const x of s.ships){x.k=Math.min(x.k+4,x.p.length-1);if(x.k>=x.p.length-1)x.done=1}
 s.ships.filter(x=>x.done).forEach(landShip);s.ships=s.ships.filter(x=>!x.done);
 for(const b of s.bld){
  if(b.k==='sam'&&b.ch<F.samMax(b.lv)&&b.ch<=0&&s.tick>=b.rdy)b.ch=F.samMax(b.lv);
  if(b.k==='fleet')b.ms=Math.min(F.msCap(b.lv),b.ms+F.msRegen(b.lv)*DT)}
 for(const b of s.players)if(b.alive&&!b.human&&(s.tick+b.id*3)%14===0)botThink(b);
 const al=s.players.filter(p=>p.alive);let ov=null;
 if(al.length<=1)ov=al.length?al[0].name+' kazandı!':'Kimse kalmadı';
 else if(al.every(a=>al.every(b=>a===b||a.ally.includes(b.id))))ov='İttifak zaferi: '+al.map(a=>a.name).join(', ');
 else{const total=LANDN,w=al.find(p=>p.cnt>=total*.7);if(w)ov=w.name+' haritanın %70’ini aldı!'}
 if(ov){s.status='over';s.ov=ov;s.res=results()}
 if(s.ev.length>60)s.ev.splice(0,s.ev.length-60)}
// Sunucu zamanı: çevrimdışıyken de oyun ilerler (tek istekte en fazla 2400 tik = 20 dk)
const results=()=>{const top=f=>{const m=Math.round(Math.max(...s.players.map(f)));return{v:m,n:m>0?s.players.filter(p=>Math.round(f(p))===m).map(p=>p.name):[]}};return{msl:top(p=>p.stat.msl),tr:top(p=>p.alive?p.troops:0),cty:top(p=>p.stat.cty)}};
export function advance(now){if(s.status!=='play')return;if(s.paused){s.t=now;return}let n=0;while(s.t+TICK<=now&&n<2400&&s.status==='play'){step();s.t+=TICK;n++}if(s.t+TICK<=now)s.t=now}
const hitArea=(cx,cy,r,by,lost)=>{for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++){
 if(x<0||y<0||x>=W||y>=H||(x-cx)**2+(y-cy)**2>r*r)continue;const j=y*W+x,o=own[j];
 if(land[j]&&o&&o!==by&&!isAlly(by,o)){lost[o]=(lost[o]||0)+1;pl(o).cnt--;for(const b of s.bld)if(b.i===j&&b.k==='barracks')pl(b.o).sl=1;own[j]=0;s.bld=s.bld.filter(b=>b.i!==j)}}};
const settle=lost=>{for(const o in lost){const p=pl(+o),b=p.cnt+lost[o];p.troops*=p.cnt/b;if(p.cnt<=0&&p.alive)lose(+o)}};
export function doAct(pid,a){const p=pl(pid);if(!p||!p.alive||s.status!=='play')return'x';if(s.paused)return'paused';
 if(!a||typeof a.id!=='string'||a.id.length>40)return'bad';
 if(p.ids.includes(a.id))return'dup';p.ids.push(a.id);if(p.ids.length>40)p.ids.shift();
 const xy=Number.isInteger(a.x)&&Number.isInteger(a.y)&&a.x>=0&&a.y>=0&&a.x<W&&a.y<H,i=xy?a.y*W+a.x:-1,f=Math.min(1,Math.max(.1,+a.f||.4));
 const need=()=>{if(!xy){return false}return true};
 switch(a.t){
 case'atk':{if(!need()||!land[i])return'bad';const d=own[i];if(d===pid)return'bad';if(d&&isAlly(pid,d)){say(pid,'Müttefike saldıramazsın');return'no'}launch(pid,d,f);return'ok'}
 case'build':{const c=BASE[a.k];if(!need()||!c||own[i]!==pid||!land[i]||s.bld.some(b=>b.i===i)){say(pid,'Buraya kurulamaz');return'no'}
  if(p.gold<c){say(pid,'Yetersiz altın: '+c);return'no'}
  if((a.k==='port'||a.k==='fleet')&&!nb4(i).some(j=>!land[j])){say(pid,'Kıyıda olmalı');return'no'}
  p.gold-=c;s.bld.push(mkB(a.k,pid,i,pid,s.tick+Math.round((CT[a.k]||0)/DT)));return'ok'}
 case'up':{const b=s.bld.find(b=>b.id===a.b&&b.o===pid);if(!b||b.lv>=10||!ok(b))return'bad';const c=upCost(b.k,b.lv);
  if(p.gold<c){say(pid,'Yetersiz altın: '+c);return'no'}p.gold-=c;b.lv++;if(b.k==='barracks')p.sl=Math.max(p.sl,b.lv);if(b.k==='sam')b.ch=Math.max(b.ch,Math.min(b.ch+1,F.samMax(b.lv)));return'ok'}
 case'prod':p.prodOn=!!a.on;return'ok';
 case'ship':{const ports=s.bld.filter(b=>b.k==='port'&&b.o===pid&&ok(b));if(!need())return'bad';
  if(!ports.length){say(pid,'Önce bir liman kur');return'no'}
  if(!land[i]||own[i]===pid||(own[i]&&isAlly(pid,own[i]))){say(pid,'Geçersiz hedef');return'no'}
  if(p.troops*f<5)return'no';ports.sort((x,y)=>dist(x.i,i)-dist(y.i,i));let path=null;
  for(const pt of ports.slice(0,3)){path=route(pt.i,i);if(path)break}
  if(!path){say(pid,'Deniz yolu bulunamadı');return'no'}
  const t=p.troops*f;p.troops-=t;s.ships.push({o:pid,p:path,k:0,t,tg:i});return'ok'}
 case'nuke':{if(!need())return'bad';
  if(p.gold<NUKE||!s.bld.some(b=>b.k==='silo'&&b.o===pid&&ok(b))){say(pid,'Silo ve '+NUKE+' altın gerekir');return'no'}
  for(let y=a.y-R;y<=a.y+R;y++)for(let x=a.x-R;x<=a.x+R;x++){if(x<0||y<0||x>=W||y>=H||(x-a.x)**2+(y-a.y)**2>R*R)continue;const j=y*W+x;
   if(land[j]&&own[j]&&own[j]!==pid&&isAlly(pid,own[j])){say(pid,'Müttefiklere nükleer atılamaz');return'no'}}
  p.gold-=NUKE;p.stat.msl++;
  const sam=s.bld.find(b=>b.k==='sam'&&ok(b)&&b.o!==pid&&!isAlly(pid,b.o)&&b.ch>0&&dist(b.i,a.y*W+a.x)<=F.samRg(b.lv));
  if(sam){sam.ch--;if(sam.ch===0)sam.rdy=s.tick+Math.ceil(F.samCd(sam.lv)/DT);fxe('sam',a.x,a.y);say(0,pl(sam.o).name+' SAM sistemi nükleer saldırıyı engelledi!');return'ok'}
  const lost={};hitArea(a.x,a.y,R,pid,lost);settle(lost);
  fxe('nuke',a.x,a.y);say(0,p.name+' nükleer bomba attı!');return'ok'}
 case'missile':{const b=s.bld.find(b=>b.id===a.b&&b.o===pid&&b.k==='fleet');if(!b||!need())return'bad';
  const n=Math.min(MFIRE[b.lv],Math.floor(b.ms));if(n<1){say(pid,'Füze stoku yok');return'no'}
  if(dist(b.i,i)>200){say(pid,'Hedef menzil dışında');return'no'}
  b.ms-=n;p.stat.msl+=n;const lost={};
  for(let m=0;m<n;m++){const ang=(m-1)*2*Math.PI/Math.max(1,n-1),cx=m?Math.round(a.x+4*Math.cos(ang)):a.x,cy=m?Math.round(a.y+4*Math.sin(ang)):a.y;hitArea(cx,cy,4,pid,lost);fxe('msl',cx,cy)}
  settle(lost);say(0,`${p.name} ${n} füze fırlattı!`);return'ok'}
 case'dip':{const to=a.to,T=s.players[to-1];if(!T||!T.alive||to===pid)return'bad';
  if(a.op==='break'){if(!isAlly(pid,to))return'bad';p.ally=p.ally.filter(v=>v!==to);T.ally=T.ally.filter(v=>v!==pid);say(0,p.name+' ittifakı bozdu: '+T.name)}
  else if(a.op==='ally'){if(isAlly(pid,to))return'bad';
   if(T.human){if(!s.pend.includes(pid+'>'+to))s.pend.push(pid+'>'+to);say(to,p.name+' ittifak teklif ediyor',pid);say(pid,'Teklif gönderildi')}
   else if(Math.random()<.5)makeAlly(pid,to);else say(pid,T.name+' teklifi reddetti')}
  else if(a.op==='accept'){const k=to+'>'+pid;if(s.pend.includes(k)){s.pend=s.pend.filter(v=>v!==k);makeAlly(to,pid)}}
  return'ok'}}
 return'bad'}
export function view(pid,now,evFrom,wl){const me=pl(pid),c=s.status==='lobby'?null:calc();
 const mine=b=>b.o===pid,o={code:s.code,status:s.status,tick:s.tick,me:pid,host:s.host===pid,paused:s.paused,res:s.res,spec:me.spec,ov:s.ov,W,H,evn:s.evn,
  players:s.players.map(p=>({id:p.id,name:p.name,col:p.col,human:p.human,on:p.human?now-p.seen<9000:1,cnt:p.cnt,troops:p.troops|0,alive:p.alive,ally:p.ally,sl:p.sl,country:p.country})),
  ev:s.ev.filter(e=>e.n>evFrom&&(!e.to||e.to===pid))};
 if(s.status==='lobby')return o;
 const q=c[pid],r=v=>Math.round(v||0);
 o.gold=r(me.gold);o.own=s.own?rle(s.own):null;o.ships=s.ships.map(x=>[x.o,x.p[x.k]]);o.links=links();
 o.st={...q,troops:r(me.troops),prod:me.prodOn,next:q.rate>0?+(1/q.rate).toFixed(2):0,nukeCost:NUKE,sl:me.sl,atk:F.atk(me.sl),def:F.def(me.sl)};
 o.bld=s.bld.map(b=>{const x={id:b.id,k:b.k,o:b.o,i:b.i,lv:b.lv,left:ok(b)?0:Math.ceil((b.dn-s.tick)*DT)};
  if(b.k==='sam'){x.ch=b.ch;x.max=F.samMax(b.lv);x.cd=b.ch<=0?Math.max(0,Math.ceil((b.rdy-s.tick)*DT)):0}
  if(b.k==='fleet'){x.ms=Math.floor(b.ms);x.fire=MFIRE[b.lv]}
  if(b.k==='port')x.raw=r(b.raw);
  if(b.k==='factory'){x.raw=r(b.raw);x.prod=r(b.prod);x.earn=r(b.earn);x.on=b.on;x.tr=Object.fromEntries(Object.entries(b.tr).map(([k,v])=>[k,r(v)]))}
  if(mine(b)){x.cur=attrs(b.k,b.lv);if(b.lv<10){x.nxt=attrs(b.k,b.lv+1);x.cost=upCost(b.k,b.lv);if(b.k==='fleet')x.nfire=MFIRE[b.lv+1]}}
  return x});
 return o}
const rle=a=>{const r=[];let p=0;while(p<N){const v=a[p];let q=p+1;while(q<N&&a[q]===v)q++;r.push(v,q-p);p=q}return r};
