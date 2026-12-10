# Abacus'a nasıl vereceksin?

1. Bu paketin ZIP'ini Abacus'ta mevcut AIFOLD uygulamasının sohbetine ekle.
2. Aynı sohbete şu mesajı gönder:

> Bu paketteki `docs/ABACUS-INSTRUCTIONS-TR.md` dosyasını oku ve mevcut AIFOLD web sitesi,
> Telegram botu ve Mini App kaynaklarını inceleyerek entegrasyonu uygula. Eski özellikleri
> koru. Önce staging'de, özellik varsayılan kapalı olacak şekilde ekle. Gerçek GenLayer
> dağıtımı ve mutabakat testlerini tamamlamadan canlı doğrulama iddiası veya pozitif sonuç
> gösterme. Sadece bir buton ya da örnek veri ekranı eklemek yeterli değil. İş bitince
> değişen dosyaları, testleri, kontrat/işlem adreslerini, gerçek ücretleri ve kalan işleri raporla.

3. Abacus'un raporunu bu konuşmaya getir. Gerçek entegrasyonu kontrol edip Builder
   başvurusundaki kanıt alanlarını ancak bundan sonra dolduracağız.

Kaynak deposu: https://github.com/eser07/aifold-origincheck-genlayer

## Şu an ne hazır?

GenLayer sözleşmesi, web bileşeni, Telegram kartı, sunucu servisi, veri tabanı adaptörü,
testler, açıkça örnek olduğu belirtilen yerel demo ve ayrıntılı entegrasyon talimatları.
Gerçek yapılan kontroller `validation/` klasöründe kayıtlıdır.

## Şu an ne tamamlanmadı?

- Bu kod, Abacus'taki canlı AIFOLD uygulamasına henüz uygulanmadı.
- Gerçek ağda kontrat dağıtımı ve tam mutabakat gözlemi yapılmadı.
- Builder başvurusu ve X paylaşımı gönderilmedi; taslakları `docs/` içinde.
- Argue ödül kontrolü, Portal'a giriş yapmadığın için senin isteğinle sonraya bırakıldı.

Özellik kapalı kalır; hiçbir gerçek proje için hazır “doğrulandı” sonucu üretmez.
Pakette özel anahtar, bot tokenı veya validator ayarı bulunmaz.
