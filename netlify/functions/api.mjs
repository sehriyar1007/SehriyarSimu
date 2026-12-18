import {getStore} from '@netlify/blobs';
import * as E from '../../lib/engine.mjs';
export const config={path:'/api'};
const J=(o,c=200)=>new Response(JSON.stringify(o),{status:c,headers:{'content-type':'application/json','cache-control':'no-store'}});
const key=c=>'room-'+String(c||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);
const nm=n=>String(n||'Oyuncu').replace(/[<>&"']/g,'').slice(0,14)||'Oyuncu';
async function mutate(store,k,fn,soft){
 for(let n=0;n<6;n++){
  const r=await store.getWithMetadata(k,{type:'json'});if(!r)return{err:'Oda bulunamadı',code:404};
  const s=E.unpack(r.data);E.use(s);E.advance(Date.now());
  const out=fn(s);if(out&&out.err)return out;
  const w=await store.setJSON(k,E.pack(s),{onlyIfMatch:r.etag});
  if(w.modified||soft)return out}
 return{err:'Sunucu meşgul, tekrar dene',code:409}}
export default async req=>{
 const op=new URL(req.url).searchParams.get('op'),b=await req.json().catch(()=>({}));
 const store=getStore({name:'sehriyar-rooms',consistency:'strong'}),now=Date.now();
 try{
  if(op==='create'){for(let n=0;n<8;n++){const c=E.code(),s=E.createRoom(c,nm(b.name));
   if((await store.setJSON(key(c),E.pack(s),{onlyIfNew:true})).modified){E.use(s);return J({code:c,tok:s.players[0].tok,view:E.view(1,now,0)})}}
   return J({err:'Oda kodu üretilemedi'},500)}
  const k=key(b.code),auth=s=>s.players.find(p=>p.tok&&p.tok===b.tok&&!p.left);
  let r;
  if(op==='join')r=await mutate(store,k,s=>{let p=auth(s);if(!p&&(p=E.addHuman(s,nm(b.name)))===null)return{err:'Oda dolu ya da oyun başlamış',code:403};
   p.seen=now;return{code:s.code,tok:p.tok,view:E.view(p.id,now,0)}});
  else if(op==='start')r=await mutate(store,k,s=>{const p=auth(s);if(!p||p.id!==s.host)return{err:'Sadece oda sahibi başlatabilir',code:403};
   if(s.status==='lobby')E.start(s,!!b.bots);return{view:E.view(p.id,now,0)}});
  else if(op==='state')r=await mutate(store,k,s=>{const p=auth(s);if(!p)return{err:'Yetkisiz',code:401};p.seen=now;return{view:E.view(p.id,now,+b.ev||0)}},true);
  else if(op==='act')r=await mutate(store,k,s=>{const p=auth(s);if(!p)return{err:'Yetkisiz',code:401};p.seen=now;
   const res=E.doAct(p.id,b.a);return{r:res,view:E.view(p.id,now,+b.ev||0)}});
  else if(op==='leave')r=await mutate(store,k,s=>{const p=auth(s);if(!p)return{err:'Yetkisiz',code:401};E.leave(s,p);return{ok:1}});
  else if(op==='pause')r=await mutate(store,k,s=>{const p=auth(s);if(!p||p.id!==s.host)return{err:'Sadece oda sahibi durdurabilir',code:403};if(s.status==='play')E.setPause(s,b.on,now);return{view:E.view(p.id,now,+b.ev||0)}});
  else if(op==='spectate')r=await mutate(store,k,s=>{const p=auth(s);if(!p)return{err:'Yetkisiz',code:401};E.spectate(p);return{view:E.view(p.id,now,+b.ev||0)}});
  else return J({err:'Bilinmeyen işlem'},400);
  return r.err?J({err:r.err},r.code||400):J(r)}
 catch(e){return J({err:'Sunucu hatası: '+e.message},500)}};
