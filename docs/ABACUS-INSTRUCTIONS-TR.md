# Abacus'a gönderilecek uygulama talimatı

Bu dosyayı ve paketin tamamını Abacus'a ver. İstenen iş, mevcut AIFOLD web sitesi ve Telegram
Mini App içine OriginCheck'i entegre etmektir. Paket bağımsız bir modüldür; mevcut uygulamanın
kaynak kodu burada bulunmuyor. Gerçek dosya yollarını uygulamada inceleyerek seç.

## Hedef kullanıcı davranışı

Kullanıcı token taramasından “Official-source check” alanına geçer. Kayıtlı proje, ilgili ağ,
token adresi, site/kampanya URL'si ve isteğe bağlı sosyal hesap URL'si girer. AIFOLD, GenLayer
gözlemi başlatır; kullanıcı bir gözlem numarası alır. İşlem kesinleşince kaynaklar, alıntılar,
işlem zamanı ve sınırlı değerlendirme kartı gösterilir. Genel “safe” veya “fraud” etiketi üretme.

## Önce incele ve raporla

1. Web uygulamasının framework'ünü, `/scan`, `/claim`, Wallet Safety Check-up, mevcut API
   yollarını, bot komutlarını, Mini App menülerini, tier kotalarını ve veritabanı katmanını bul.
2. Var olan auth, session, Telegram initData doğrulama ve rate-limit kodlarını kullan. Bunları
   baştan yazma. Kontrol edilmeyen Telegram kullanıcı ID'sini veya request body içindeki `userId`yi kabul etme.
3. Paket dosyalarını ayrı bir özellik klasörüne ekle. Eski özellikleri, abonelik/tier haklarını,
   kullanıcı kayıtlarını, mevcut botu ve mevcut veritabanı tablolarını değiştirme.

## Sunucu entegrasyonu

- `src/protocol.mjs`, `service.mjs`, `genlayer-adapter.mjs` ve `http-handler.mjs` sunucuda kalacak.
- `db/postgres.sql` ilave migration'dır. Uygulama Prisma veya başka ORM kullanıyorsa aynı alanları,
  kullanıcıya bağlı erişimi ve unique `scope_key` rezervasyonunu kendi ORM'sinde karşıla.
- `postgresJobs(existingPool)` veya eşdeğer ORM adaptörü üzerinden kalıcı iş depolaması bağla.
  `tests/fixtures.mjs` içindeki `memoryJobs` üretim için kullanılamaz.
- `consumeQuota(userId, jobId)` mevcut AIFOLD tier sistemine atomik ve idempotent bağlanacak.
  Aynı gözlem için iki kez kota düşülmeyecek. Ücret sınırları açıkça yapılandırılacak.
- Web endpoint'i `/api/origincheck`: `POST` yeni gözlem, `GET ?jobId=...` takip,
  `GET ?projects=1` kayıtlı projeler. `createHttpHandler` mevcut oturumdan kimliği alan callback ister.
- Kullanıcıdan işlem sonucu/receipt JSON'u alma. `finalized: true` gibi frontend alanlarına güvenme.
- API hata yanıtına anahtar, RPC hata yığını, bağlantı bilgisi veya dahili session verisi koyma.
- `submission_unknown` veya `submitting` durumundaki gözlemi otomatik yeniden gönderme.

## Web ve Telegram Mini App

- `web/OriginCheck.tsx` ve CSS'i mevcut tasarım sistemiyle uyumlu hale getir. Özellik `enabled=false`
  iken mevcut arayüzde hiçbir yeni alan görünmesin.
- `/scan` sonucuna isteğe bağlı “Official-source check” geçişi ekle; token/ağ bilgisi mevcut
  taramadan alınabiliyorsa önceden doldur. Eksik resmî kayıtları uydurma.
- Aynı React bileşenini Mini App içinde kullan. Mevcut Telegram initData'nın doğrulandığı sunucu
  oturumunu sürdür. Mini App JS içinden bot tokenı, API anahtarı veya yazıcı özel anahtarı kullanma.
- Mevcut Telegram botuna isteğe bağlı `/origincheck` akışı ekle. Çıktıyı `telegramCard` ile veya
  eşdeğer HTML kaçışlarıyla üret. İkinci bir bot oluşturma. Mevcut komutları yönlendirme/değiştirme.
- Hedef URL'yi link düğmesi yapma ve arka planda açma. Kanıt kaynakları ayrıca gösterilecek.
- Pozitif ifade yalnızca “Matches the reviewed official statements” olacak. Sonuç özel anahtar
  sahipliğini, tokenın güvenliğini veya yatırım kalitesini kanıtlamaz.
- Mobil 360/390 px genişlik, klavye açılması, uzun adres, karanlık tema, geri dönüş ve 401/429/503
  durumlarını test et. Tamamlanmış gibi sahte işlem hash'i veya örnek kanıt gösterme.
- Kullanıcıya sorgu alanlarının GenLayer üzerinde kamuya açık olacağını gönderimden önce belirt.
  Kullanıcının özel notlarını veya Telegram kimliğini zincire yazma.

## GenLayer kurulumu

1. `contracts/origincheck.py` için `docs/DEPLOYMENT.md` adımlarını izle. Ayrı geliştirme hesabı kullan.
2. ESER Validator'ın owner/operator cüzdanını, Clarke node servisini, Ollama'yı veya Docker'ı kullanma.
3. Önce Studio ağında constructor/schema kontrolleri ve gerçek mutabakat testleri yap. Schema
   kontrolü tek başına tam mutabakat testi değildir. Runner pinini dağıtım gününde tekrar kontrol et.
4. `config/registry.json` bilinçli olarak boştur. Projenin resmî kaynaklarını insan incelemesiyle
   belirle, sürüm ver, aynı kayıtları kontrata kaydet ve sunucuda final state ile eşleştir.
5. `ORIGINCHECK_ENABLED=false` ile staging'e ekle. Kontrat adresi, RPC ağ ID'si, kalıcı jobs, auth,
   kota ve fee budget sağlanmadan açma. Sonra `docs/RELEASE-GATES.md` kontrol listesini uygula.

## Abacus'tan beklenen son teslim

İş tamamlanınca şunları somut olarak raporla:

- Değiştirilen gerçek uygulama dosyaları ve migration; korunan eski özelliklerin test sonuçları.
- Test ağı, kontrat adresi, dağıtım işlemi ve aynı gözleme ait finalized başarılı işlem ID'si.
- `matched`, `conflicting`, `retired`, `insufficient_evidence`, pending, provider failure ve
  eski kanıt senaryolarının gerçek/mocked ayrımı belirtilmiş sonuçları.
- Web ve Telegram Mini App'te çalışan ekranların bağlantıları; mobil kontroller.
- Kullanılan kota ve ağ ücretleri, kalan engeller, etkinleştirme ve tek flag ile geri alma yolu.

Canlı entegrasyon veya mutabakat tamamlanmamışsa bunları tamamlanmış diye yazma. Builder başvuru
taslağındaki boş kanıt alanlarını ancak gerçek sonuçlarla doldur. Sadece buton eklemek bu işi bitirmez.
