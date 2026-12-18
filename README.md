# Şehriyar Simülasyonu (Netlify sürümü)

Gerçek dünya haritasında sunucu tabanlı çok oyunculu strateji oyunu. Kurallar `lib/engine.mjs` içinde **sunucuda**
çalışır, tarayıcı yalnızca işlem talebi gönderir. Oyun durumu Netlify Blobs'ta saklanır.

## Kurulum (Git ya da CLI ile; sürükle-bırak fonksiyonları çalıştırmaz)
1. Bu klasörün **içindekileri** GitHub deposunun köküne yükle (public, lib, netlify, test, tools, package.json, netlify.toml).
2. Netlify > Add new site > Import an existing project > GitHub > depoyu seç > Deploy. Ayar gerekmez.
   (Build command boş, publish `public`, functions `netlify/functions`; netlify.toml bunu tanımlar.)
3. Yerelde denemek için: `npm install && npx netlify dev`
4. Ortam değişkeni gerekmez.

## Harita verisi
`public/world.json` ve `lib/world.mjs`, **Natural Earth** (kamu malı, naturalearthdata.com) ülke sınırları ve şehirlerinden
`node tools/build-world.mjs` ile üretilir (internet gerekir). Izgara 540x213 (1,5 karo/derece, enlem 84 K - 58 G), Antarktika yok.
Atıf oyun sayfasının altında yer alır.

## Testler
- `npm test`: motor testleri (66) + sahte depolu API testleri (22).
- İstemci duman testi: `npm i --no-save jsdom && node test/client.smoke.mjs` (jsdom'da, gerçek tarayıcı değil).

## Test edilmedi / bilinen sınırlar
- Gerçek Netlify'da ve gerçek tarayıcı/cihazlarda çalıştırılmadı. Blobs API'si (onlyIfMatch, consistency) tip tanımlarıyla doğrulandı.
- WebSocket yok (Netlify desteklemez): istemci 1,5 sn'de bir sunucuya sorar. Duraklatma/devam bu yüzden en fazla ~1,5 sn gecikmeyle
  tüm ekranlara yansır. Çok istek yapar, ücretsiz kotayı tüketebilir.
- Bir istekte en fazla 20 dakikalık çevrimdışı ilerleme hesaplanır.
- Harita: 1 karo ≈ 74 km. Küçük ülkeler ve adalar çözünürlük nedeniyle eksik/çok küçük olabilir. Doğu-batı sarması yok (gemiler 180° boylamını geçemez).
  Şehirler (230: başkentler + 5 milyon üstü) sadece etiket ve başlangıç başkentidir. Gemiler kara üzerinden geçemez, deniz yolu BFS ile bulunur.
- Oyuncular rastgele bir ülkeyle başlar (tamamına sahip olur); ülke seçimi yok. Kıyısı olmayan ülke liman/filo için önce kıyıya genişlemeli.
- Dengeyi (maliyet, hız, kışla çarpanları) oynayarak ayarlamadım.
- Füze istatistiği: filo füzeleri + atılan her nükleer bomba (SAM engellese de) sayılır.
- Çıkan oyuncunun yerine bot geçer; elenmiş oyuncular seyirci olabilir ama geri dönemez.
