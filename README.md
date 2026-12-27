<p align="center"><img src="assets/image/banner.svg" alt="Dizgin: toplu dosya adlandırma" width="100%"></p>

**Dizgin**, dosyalarınızın adlarını tarayıcıda, toplu olarak değiştiren ücretsiz bir web uygulamasıdır. Üyelik ve sunucu gerektirmez; dosyalarınız cihazınızdan çıkmaz.

<p align="center"><img src="assets/image/steps.svg" alt="Üç adım: seç, kuralı belirle, bitir" width="100%"></p>

## Özellikler
- Yeni ad verme, önek, sonek, bul/değiştir, numara, tarih, harf biçimi ve Türkçe karakter temizleme
- Onaydan önce ön izleme ve çakışma kontrolü
- Yeni klasöre kopyalama veya orijinalleri yeniden adlandırma
- İlerleme çubuğu, durdurma ve geri alma
- Türkçe, İngilizce, Fransızca, İspanyolca; aydınlık ve koyu tema

## Arayüz
<a href="https://github.com/EnginArslan49/dizgin-html/blob/master/arayuzler/001-T%C3%BCrk%C3%A7e%20ve%20Light%20Kombinasyon.png">
  <img src="https://github.com/EnginArslan49/dizgin-html/blob/master/arayuzler/001-T%C3%BCrk%C3%A7e%20ve%20Light%20Kombinasyon.png?raw=true" alt="Dizgin HTML ekranı" width="90%">
</a>

## Python Sürümü
[Python sürümünü inceleyin](https://github.com/EnginArslan49/dizgin-python)

## Tarayıcı desteği
| Özellik | Chrome / Edge (masaüstü) | Firefox / Safari / mobil |
|---|---|---|
| Orijinalleri adlandırma, klasöre kaydetme | Destek, tarayıcı sürümüne bağlı | Yok |
| ZIP olarak indirme | Klasöre kaydetme kullanılır | Var (500 MB sınırı) |

## Çalıştırma
```bash
git clone https://github.com/EnginArslan49/dizgin.git
cd dizgin
python -m http.server 8080
```
Ardından `http://localhost:8080` adresini açın. `index.html` dosyasına çift tıklamak yeterli değildir.

## Proje yapısı
```text
dizgin/
├── index.html              Uygulamanın ana sayfası
├── README.md               Proje tanıtımı
├── LICENSE.md              MIT lisansı (Türkçe ve İngilizce)
├── assets/                 Stil, kod ve görseller
│   ├── style.css           Görünüm, temalar ve mobil uyum
│   ├── js/
│   │   ├── app.js          Arayüz ve kullanıcı işlemleri
│   │   ├── engine.js       Adlandırma kuralları ve çakışma kontrolü
│   │   └── fs.js           Güvenli yeniden adlandırma ve geri alma
│   └── image/
│       ├── favicon.svg         Sekme ikonu (vektör)
│       ├── favicon.ico         Sekme ikonu (eski tarayıcılar)
│       ├── apple-touch-icon.png  iPhone ve iPad ana ekran ikonu
│       ├── og.png              Paylaşım önizleme görseli
│       ├── banner.svg          README üst görseli
│       ├── steps.svg           README adım görseli
│       ├── license.svg         Lisans görseli
│       └── icon-*.svg          README sosyal medya ikonları
└── locales/                Dil dosyaları
    ├── tr.json             Türkçe
    ├── en.json             İngilizce
    ├── fr.json             Fransızca
    └── es.json             İspanyolca
```

## Bilinmesi gerekenler
- Klasörlerin kendi adları değiştirilmez; içlerindeki üst düzey dosyalar adlandırılır.
- İşlem atomik değildir. Sekme kapanırsa bazı dosyalar `~dzg-xxxx~eskiad` adıyla kalabilir.
- Önemli dosyalarda önce yedek alın.

## Sorumluluk reddi
Dizgin “olduğu gibi” sunulur ve hiçbir garanti verilmez. Dosyalarınızı yedeklemek, ön izlemeyi kontrol etmek ve sonuçları doğrulamak kullanıcının sorumluluğundadır. Kullanımdan doğabilecek veri kaybı veya zararlardan geliştirici sorumlu tutulamaz.

## Lisans
[MIT Lisansı](LICENSE.md)

## Geliştirici
<p align="center"><b>Engin ARSLAN</b></p>
<p align="center">
  <a href="https://github.com/EnginArslan49/dizgin" title="GitHub"><img src="assets/image/icon-github.svg" alt="GitHub" width="32" height="32"></a>&nbsp;&nbsp;
  <a href="mailto:arslanengin3175@mail.com" title="E-posta"><img src="assets/image/icon-envelope-at-fill.svg" alt="E-posta" width="32" height="32"></a>&nbsp;&nbsp;
  <a href="https://www.instagram.com/49engn04" title="Instagram"><img src="assets/image/icon-instagram.svg" alt="Instagram" width="32" height="32"></a>&nbsp;&nbsp;
  <a href="https://www.youtube.com/@ramkafe" title="YouTube"><img src="assets/image/icon-youtube.svg" alt="YouTube" width="32" height="32"></a>&nbsp;&nbsp;
  <a href="https://www.linkedin.com/in/engin-arslan-49e04/" title="LinkedIn"><img src="assets/image/icon-linkedin.svg" alt="LinkedIn" width="32" height="32"></a>&nbsp;&nbsp;
</p>
