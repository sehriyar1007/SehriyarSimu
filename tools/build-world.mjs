// Natural Earth (kamu malı, naturalearthdata.com) verisinden oyun ızgarasını üretir.
// Kullanım: node tools/build-world.mjs  -> lib/world.mjs ve public/world.json
import fs from 'node:fs';
const B='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const get=async f=>(await fetch(B+f)).json();
const W=540,H=213,LAT0=84,LAT1=-58;
const px=lon=>(lon+180)/360*W,py=lat=>(LAT0-lat)/(LAT0-LAT1)*H;
const C=await get('ne_50m_admin_0_countries.geojson'),Pp=await get('ne_50m_populated_places_simple.geojson');
const feats=C.features.filter(f=>f.properties.ADMIN!=='Antarctica');
const polys=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
const area=f=>polys(f).reduce((a,p)=>{let s=0;for(const [x,y] of p[0])s=Math.max(s,0);const xs=p[0].map(q=>q[0]),ys=p[0].map(q=>q[1]);return a+(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys))},0);
feats.sort((a,b)=>area(b)-area(a)); // büyükten küçüğe: küçükler (enklavlar) üstüne çizilir
const cid=new Uint16Array(W*H),names=[];
feats.forEach((f,idx)=>{names.push(f.properties.NAME_TR||f.properties.NAME);
 for(const poly of polys(f)){const rings=poly.map(r=>r.map(([lo,la])=>[px(lo),py(la)]));
  let y0=1e9,y1=-1e9;for(const r of rings)for(const q of r){y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}
  for(let y=Math.max(0,Math.floor(y0));y<=Math.min(H-1,Math.ceil(y1));y++){const yc=y+.5,xs=[];
   for(const r of rings)for(let i=0;i<r.length-1;i++){const [xa,ya]=r[i],[xb,yb]=r[i+1];if((ya<=yc&&yb>yc)||(yb<=yc&&ya>yc))xs.push(xa+(yc-ya)*(xb-xa)/(yb-ya))}
   xs.sort((a,b)=>a-b);
   for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.ceil(xs[k]-.5));x<=Math.min(W-1,Math.floor(xs[k+1]-.5));x++)cid[y*W+x]=idx+1}}});
const cities=Pp.features.map(f=>f.properties).filter(p=>p.adm0cap===1||p.pop_max>=5e6).map(p=>{
 const x=Math.min(W-1,Math.max(0,Math.floor(px(p.longitude)))),y=Math.floor(py(p.latitude));
 return{n:p.name,x,y,cap:p.adm0cap===1?1:0,pop:p.pop_max}}).filter(c=>c.y>=0&&c.y<H);
const rle=[];for(let p=0;p<W*H;){const v=cid[p];let q=p+1;while(q<W*H&&cid[q]===v)q++;rle.push(v,q-p);p=q}
const out={W,H,lat0:LAT0,lat1:LAT1,names,cid:rle,cities};
fs.writeFileSync('lib/world.mjs','// Üretilen dosya: node tools/build-world.mjs. Veri: Natural Earth (kamu malı)\nexport default '+JSON.stringify(out)+';\n');
fs.writeFileSync('public/world.json',JSON.stringify(out));
console.log('ülke',names.length,'şehir',cities.length,'koşu',rle.length/2,'kara',cid.filter(v=>v).length);
