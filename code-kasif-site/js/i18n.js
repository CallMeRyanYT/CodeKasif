/* Code KAŞİF website — translations and content data.
   English for static copy lives in index.html and is captured at start-up;
   this file holds every Turkish string plus the strings that scripts render. */
(function () {
  'use strict';
  var CK = window.CK = window.CK || {};

  var APK_URL = 'https://github.com/CallMeRyanYT/CodeKasif/releases/latest/download/CodeKasif.apk';
  CK.links = {
    apk: APK_URL,
    api: 'https://api.github.com/repos/CallMeRyanYT/CodeKasif/releases/latest',
    releases: 'https://github.com/CallMeRyanYT/CodeKasif/releases/latest',
    repo: 'https://github.com/CallMeRyanYT/CodeKasif',
    play: 'https://codekasif.vercel.app/'
  };

  /* ---------- Strings rendered by scripts (both languages) ---------- */
  var en = {
    'nav.themeDark': 'Switch to dark theme',
    'nav.themeLight': 'Switch to light theme',
    'nav.menu': 'Open menu',
    'nav.menuClose': 'Close menu',

    'block.up': 'Up', 'block.right': 'Right', 'block.down': 'Down', 'block.left': 'Left',
    'block.collect': 'Collect crystal',
    'block.forward': 'Forward', 'block.turnRight': 'Turn right', 'block.turnLeft': 'Turn left',
    'block.repeat': 'Repeat', 'block.if': 'If', 'block.sensor': 'Sensor', 'block.function': 'Function',
    'block.new': 'NEW', 'block.soon': 'PREVIEW',
    'block.start': 'Start',
    'block.repeat3': 'Repeat 3 times', 'block.ifRock': 'If rock ahead', 'block.fnName': 'Function: zigzag',


    'worlds.missions': '{n} missions',
    'worlds.world': 'World {n}',
    'worlds.transmission': 'Incoming transmission',

    'paths.level': 'Level {n}',
    'paths.ages': 'Ages {a}',

    'dl.live': 'Live from GitHub Releases',
    'dl.cached': 'Latest known release',
    'dl.checking': 'Checking the latest release…',
    'dl.copied': 'Link copied!',
    'dl.copyFail': 'Copy this link: ',
    'dl.qrFail': 'Open this link on the tablet: '
  };

  var tr = {
    /* static copy (keys match data-i18n in index.html) */
    'skip': 'İçeriğe geç',
    'nav.label': 'Bölümler',
    'nav.worlds': 'Dünyalar',
    'nav.try': 'Hemen Dene',
    'nav.parents': 'Veliler ve Öğretmenler',
    'nav.download': 'APK İndir',
    'nav.language': 'Dil',
    'nav.cta': 'APK İndir',
    'nav.themeDark': 'Koyu temaya geç',
    'nav.themeLight': 'Açık temaya geç',
    'nav.menu': 'Menüyü aç',
    'nav.menuClose': 'Menüyü kapat',

    'hero.eyebrow': 'Küçük adımlar. Büyük keşifler.',
    'hero.title': 'Bir robota düşünmeyi öğret. <em>Roketi fırlat.</em>',
    'hero.lede': 'Code KAŞİF, 5–12 yaş arası çocuklar için bir blok kodlama macerasıdır. Kod bloklarını birleştir ve robot KAŞİF’i Dünya, Mars ve Neptün’deki 45 görevden geçir.',
    'hero.ctaDownload': 'Android APK’yı indir',
    'hero.ctaPlay': 'Tarayıcıda oyna',
    'hero.ctaTry': 'Mini bulmacayı hemen burada dene',
    'hero.pillsLabel': 'Öne çıkanlar',
    'hero.pillAges': '5–12 yaş',
    'hero.pillMissions': '45 görev',
    'hero.pillSafe': 'Reklam yok, giriş yok',
    'hero.pillLang': '12 dil',
    'hero.live': 'FIRLATMA MERKEZİ',
    'hero.robotLabel': 'KAŞİF’e merhaba de',

    'try.tag': 'Oynanabilir demo',
    'try.title': 'Code KAŞİF’i hemen burada dene!',
    'try.lede': 'Bu bir maket değil, oyunun kendisi: aynı tahta, aynı bloklar ve aynı KAŞİF, Kâşif yolunun ilk göreviyle karşında. Blokları Başla’nın altına bağla, Başla’ya bas ve KAŞİF’i enerji kristaline ulaştır.',
    'try.loading': 'KAŞİF geliyor…',
    'try.frameTitle': 'Code KAŞİF oynanabilir demo: ilk gerçek görev',
    'try.note1': 'Bir bloğa tıkla ya da onu Başla’nın altına sürükle.',
    'try.note2': 'En az blokla 3 yıldız kazanırsın.',
    'try.note3': 'Kâşif yolunun ilk gerçek görevi.',
    'try.foot': 'Hoşuna gitti mi? Oyunun tamamında üç dünyada 45 görev, yeni bloklar ve KAŞİF’in sesi var.',
    'try.footLink': 'Gerçek oyunu tarayıcında oyna',


    'block.up': 'Yukarı', 'block.right': 'Sağ', 'block.down': 'Aşağı', 'block.left': 'Sol',
    'block.collect': 'Kristali topla',
    'block.forward': 'İleri', 'block.turnRight': 'Sağa dön', 'block.turnLeft': 'Sola dön',
    'block.repeat': 'Tekrarla', 'block.if': 'Eğer', 'block.sensor': 'Sensör', 'block.function': 'Fonksiyon',
    'block.new': 'YENİ', 'block.soon': 'ÖNİZLEME',
    'block.start': 'Başla',
    'block.repeat3': '3 kez tekrarla', 'block.ifRock': 'Eğer önünde kaya varsa', 'block.fnName': 'Fonksiyon: zikzak',

    'worlds.tag': '45 görev · 3 dünya',
    'worlds.title': 'Üç dünyaya uzanan bir roket yolculuğu',
    'worlds.lede': 'KAŞİF, KEŞFET LAB’da eğitim alır, sonra KEŞFET-1 roketiyle dünyadan dünyaya uçar. Her dünyada 15 görev, yeni bloklar ve kendi sertifikası var. Çocuğunuzun orada ne öğrendiğini görmek için bir dünya seçin.',
    'worlds.listLabel': 'Dünyalar',
    'worlds.skills': 'Kazanılan beceriler',
    'worlds.mechanic': 'Bu dünyada yeni',
    'worlds.prev': 'Önceki',
    'worlds.next': 'Sonraki dünya',
    'worlds.missions': '{n} görev',
    'worlds.world': '{n}. Dünya',
    'worlds.transmission': 'Gelen mesaj',

    'paths.tag': '3 öğrenme yolu',
    'paths.title': 'Çocuğunuzla birlikte büyüyen bloklar',
    'paths.lede': 'Çocuğunuzun yaşına uygun yolu seçin. Her yol yeni kod blokları ve yeni bir dünya getirir.',
    'paths.listLabel': 'Yaş yolları',
    'paths.learn': 'Neler pratik edilir',
    'paths.unlocked': 'Bu aşamadaki bloklar',
    'paths.sample': 'Bir program şöyle görünebilir',
    'paths.level': 'Seviye {n}',
    'paths.ages': '{a} yaş',

    'parents.tag': 'Veliler ve öğretmenler için',
    'parents.title': 'Gerçek düşünme becerileri. Hiçbir koşul yok.',
    'parents.lede': 'Code KAŞİF evler ve sınıflar için tasarlandı: tek kurulum, kayıt yok ve hiçbir şey tabletten dışarı çıkmaz.',
    'parents.s1': 'Hesap yok', 'parents.s2': 'Reklam yok', 'parents.s3': 'Takip yok', 'parents.s4': 'Çevrimdışı çalışır',
    'parents.f1t': 'Adım adım bilgi işlemsel düşünme',
    'parents.f1d': 'Çocuklar bir rota planlar, komutları sıraya dizer, programı dener ve hatayı düzeltir. Sıralama, algoritma, hata ayıklama ve iyileştirme becerileri oyun oynarken gelişir.',
    'parents.k1': 'Sıralama', 'parents.k2': 'Algoritma', 'parents.k3': 'Hata ayıklama', 'parents.k4': 'Önceden planlama', 'parents.k5': 'İyileştirme',
    'parents.f2t': 'Sınıfa hazır, çevrimdışı',
    'parents.f2d': 'İlk kurulumdan sonra oyun internetsiz çalışır. Okulun Wi-Fi’ı zayıf olsa bile tabletleri dağıtın ve derse başlayın.',
    'parents.f3t': 'Sıfır veri toplama',
    'parents.f3d': 'Hesap yok, reklam yok, analiz yok, uygulama içi satın alma yok. Oyun asla isim, e-posta ya da fotoğraf istemez.',
    'parents.f4t': 'İlerleme cihazda kalır',
    'parents.f4d': 'Yıldızlar ve tamamlanan görevler tablette yerel olarak saklanır. Hiçbir şey yüklenmez; her cihaz kendi macerasını tutar.',
    'parents.f5t': '12 dilde oynayın',
    'parents.f5d': 'Dili istediğiniz an değiştirin: Türkçe, İngilizce, Almanca, İspanyolca, Fransızca, İtalyanca, Portekizce, Rumence, Rusça, Azerbaycan Türkçesi, Arapça ve Çince. KAŞİF ve NOVA Türkçe, İngilizce ve Rumence konuşur.',
    'parents.f6t': 'Oyunun içinde ders koçu',
    'parents.f6d': 'İlk görevlerde hareketli bir el blokların nasıl bağlanacağını gösterir ve KAŞİF her adımı sesli anlatır. Sonrasında cevabı asla söylemez: çocukları cesaretlendirir ve bunun yerine gezegen hakkında ilginç bir bilgi verir.',
    'parents.f7t': 'Her görevde üç yıldız',
    'parents.r1': 'Hedefe ulaş', 'parents.r2': 'Tüm kristalleri topla', 'parents.r3': 'Blok hedefini aşma',
    'parents.f7d': 'Üçüncü yıldız daha kısa ve daha akıllı programları ödüllendirir. Görevler puanı yükseltmek için tekrar oynanabilir; bir dünyayı bitiren çocuk o dünyanın sertifikasını kazanır.',

    'dl.tag': 'Android tabletler ve telefonlar',
    'dl.title': 'Bir kez kur. Kendini günceller.',
    'dl.lede': 'CodeKasif.apk dosyasını doğrudan resmî GitHub sürümünden indirin. Sonrasında yeni görevler ve düzeltmeler uygulamanın içinden gelir.',
    'dl.version': 'Sürüm', 'dl.released': 'Yayın tarihi', 'dl.size': 'Dosya boyutu', 'dl.downloads': 'İndirme',
    'dl.button': 'CodeKasif.apk dosyasını indir',
    'dl.buttonSub': 'Doğrudan bağlantı · her zaman en son sürüm',
    'dl.qrLabel': 'APK indirme bağlantısı için QR kod',
    'dl.qrTitle': 'Bilgisayarda mısınız? Tabletle tarayın.',
    'dl.qrText': 'Tabletin kamerasını bu koda tutun. Aynı doğrudan indirme bağlantısı açılır.',
    'dl.copy': 'İndirme bağlantısını kopyala',
    'dl.notes': 'GitHub’da sürüm notları',
    'dl.noAndroid': 'Android cihazınız yok mu? Tarayıcıda oynayın',
    'dl.guideTitle': 'Tablet kurulum rehberi',
    'dl.guideLede': 'İlerledikçe adımları işaretleyin. Yaklaşık iki dakika sürer.',
    'dl.s1done': '1. adımı tamamlandı olarak işaretle',
    'dl.s2done': '2. adımı tamamlandı olarak işaretle',
    'dl.s3done': '3. adımı tamamlandı olarak işaretle',
    'dl.s4done': '4. adımı tamamlandı olarak işaretle',
    'dl.s1t': 'APK’yı tablete indirin',
    'dl.s1d': 'Bu sayfayı Android tablette açıp <strong>CodeKasif.apk dosyasını indir</strong> düğmesine dokunun ya da QR kodu tarayın. Tarayıcı dosya türü hakkında uyarırsa <strong>Yine de indir</strong> seçeneğini seçin.',
    'dl.s2t': 'Dosyayı açın ve kuruluma izin verin',
    'dl.s2d': 'İndirilen dosyaya dokunun. Android, tarayıcınız ya da Dosyalar uygulaması için bir kez <strong>“Bilinmeyen uygulamaları yükle”</strong> iznini sorar. İzni açın, geri dönün ve <strong>Yükle</strong>’ye dokunun.',
    'dl.s3t': 'Ek bir güvenlik uyarısı mı çıktı? Devam edin',
    'dl.s3d': 'Bazı tabletler, uygulama mağaza dışından geldiği için bir uyarı daha gösterir. Doğrudan indirmelerde bu beklenen bir durumdur.',
    'dl.tipTitle': 'Honor / MagicOS tabletler için ipucu',
    'dl.tipText': 'MagicOS, kurulumdan önce kendi güvenlik ekranını gösterir. Riski anladığınızı belirten kutuyu işaretleyin, ardından <strong>Yüklemeye devam et</strong> seçeneğini seçin. Tarama önerisi çıkarsa bitmesini bekleyebilir ya da atlayabilirsiniz; uygulama her iki durumda da kurulur.',
    'dl.s4t': 'Code KAŞİF’i açın ve oynayın',
    'dl.s4d': 'Ana ekranda Code KAŞİF simgesini bulun ve dokunun. Hepsi bu!',
    'dl.otaTitle': 'Sonraki güncellemeler otomatik kurulur',
    'dl.otaText': 'Uygulama internet varken her açıldığında yeni oyun içeriğini denetler ve kendini günceller. Yeni görevler ya da düzeltmeler için APK’yı tekrar indirmeniz gerekmez.',
    'dl.allDone': 'Her şey hazır. İyi görevler!',
    'dl.live': 'GitHub Releases’tan canlı',
    'dl.cached': 'Bilinen son sürüm',
    'dl.checking': 'En son sürüm denetleniyor…',
    'dl.copied': 'Bağlantı kopyalandı!',
    'dl.copyFail': 'Bu bağlantıyı kopyalayın: ',
    'dl.qrFail': 'Bu bağlantıyı tablette açın: ',

    'footer.by': 'Bir Keşfet Lab oyunu.',
    'footer.motto': 'Dene. Keşfet. Üret.',
    'footer.label': 'Alt bilgi',
    'footer.download': 'APK’yı indir',
    'footer.play': 'Tarayıcıda oyna',
    'footer.github': 'GitHub deposu',
    'footer.rights': 'Tüm hakları saklıdır.'
  };

  CK.strings = { en: en, tr: tr };

  /* ---------- Hero greetings ---------- */
  CK.greetings = {
    en: [
      'Hi! I’m KAŞİF. Can you code my path?',
      'I can move, but I don’t know where to go!',
      'Snap the blocks together and press Run.',
      'Next stop: the KEŞFET-1 launch pad!'
    ],
    tr: [
      'Merhaba! Ben KAŞİF. Yolumu kodlar mısın?',
      'Hareket edebiliyorum ama nereye gideceğimi bilmiyorum!',
      'Blokları birleştir ve Çalıştır’a bas.',
      'Sıradaki durak: KEŞFET-1 fırlatma rampası!'
    ]
  };

  /* ---------- Three worlds, one per age path (names, blocks and facts follow the game) ---------- */
  CK.worlds = [
    {
      img: 'assets/world-earth.webp', count: 15, tone: 'earth',
      name: ['Earth', 'Dünya'],
      place: ['Explorer · ages 5–7', 'Kâşif · 5–7 yaş'],
      desc: ['KAŞİF’s training starts on a floating island with waterfalls, next to KEŞFET LAB. Arrow blocks move him exactly where they point, one block per step, so young children never have to work out which way the robot is facing.',
             'KAŞİF’in eğitimi, KEŞFET LAB’ın yanındaki şelaleli uçan bir adada başlar. Ok blokları onu tam gösterdikleri yöne, her blokta bir adım götürür; küçük çocukların robotun hangi yöne baktığını hesaplaması gerekmez.'],
      skills: [['Directions on a grid', 'Izgara üzerinde yönler'], ['Putting steps in order', 'Adımları sıraya dizme'], ['Counting steps before running', 'Çalıştırmadan önce adım sayma']],
      mech: [['right', ['Up, Right, Down, Left', 'Yukarı, Sağ, Aşağı, Sol']], ['collect', ['Energy crystals', 'Enerji kristalleri']]],
      quote: ['Did you know? Earth spins round once a day, and that gives us day and night!', 'Biliyor musun? Dünya günde bir kez döner ve bize gece ile gündüzü verir!']
    },
    {
      img: 'assets/world-mars.webp', count: 15, tone: 'mars',
      name: ['Mars', 'Mars'],
      place: ['Inventor · ages 7–9', 'Mucit · 7–9 yaş'],
      desc: ['The KEŞFET-1 rocket lands in the red desert. Now KAŞİF faces a direction: Forward, Turn left and Turn right ask children to think from the robot’s point of view, through canyon corners, U-turns, staircases and a spiral.',
             'KEŞFET-1 roketi kızıl çöle iner. Artık KAŞİF bir yöne bakar: İleri, Sola dön ve Sağa dön blokları çocukların robotun gözünden düşünmesini ister; kanyon köşeleri, U dönüşleri, merdivenler ve bir sarmal onları bekler.'],
      skills: [['Turning and facing', 'Dönme ve yön'], ['Thinking from the robot’s view', 'Robotun gözünden düşünme'], ['Finding and fixing mistakes', 'Hataları bulup düzeltme']],
      mech: [['forward', ['Forward', 'İleri']], ['turn', ['Turn left and right', 'Sola ve sağa dön']]],
      quote: ['Did you know? Mars looks red because its dust is full of rust.', 'Biliyor musun? Mars kırmızı görünür, çünkü tozu pas doludur.']
    },
    {
      img: 'assets/world-neptune.webp', count: 15, tone: 'neptune',
      name: ['Neptune', 'Neptün'],
      place: ['Code Master · ages 9–12', 'Kod Ustası · 9–12 yaş'],
      desc: ['On the icy roads of Neptune the routes get long, and only a Repeat block keeps programs short. Children spot patterns, repeat whole moves like stairs and lake rims, and fetch a key before the gate opens.',
             'Neptün’ün buzlu yollarında rotalar uzar ve programları ancak Tekrarla bloğu kısa tutar. Çocuklar desenleri fark eder, merdiven ve göl kıyısı gibi hareketleri bütün olarak tekrarlar ve kapı açılmadan önce anahtarı alır.'],
      skills: [['Loops and repetition', 'Döngüler ve tekrar'], ['Spotting patterns', 'Desenleri fark etme'], ['Writing shorter programs', 'Daha kısa programlar yazma']],
      mech: [['repeat', ['Repeat', 'Tekrarla']], ['key', ['Keys and gates', 'Anahtarlar ve kapılar']]],
      quote: ['Did you know? Neptune is the farthest planet from the Sun.', 'Biliyor musun? Neptün, Güneş’ten en uzak gezegen.']
    }
  ];

  /* ---------- Three age paths ---------- */
  CK.paths = [
    {
      id: 'explorer', color: 'orange', ages: '5–7',
      name: ['Explorer', 'Kâşif'], gameName: ['EXPLORER', 'KAŞİF'], world: ['Earth', 'Dünya'],
      desc: ['Arrow blocks move KAŞİF exactly where they point, one block per step. Young children never have to work out which way the robot is facing.',
             'Ok blokları KAŞİF’i tam gösterdikleri yöne, her blokta bir adım götürür. Küçük çocukların robotun hangi yöne baktığını hesaplaması gerekmez.'],
      learn: [['Directions on a grid', 'Izgara üzerinde yönler'], ['Sequencing', 'Sıralama'], ['First algorithms', 'İlk algoritmalar']],
      blocks: [['up'], ['right'], ['down'], ['left']],
      stack: [['right'], ['right'], ['up'], ['right']]
    },
    {
      id: 'inventor', color: 'indigo', ages: '7–9',
      name: ['Inventor', 'Mucit'], gameName: ['INVENTOR', 'MUCİT'], world: ['Mars', 'Mars'],
      desc: ['Now the robot has a heading. Forward and turn blocks ask children to think from KAŞİF’s point of view, the next step towards real programming.',
             'Artık robotun bir yönü var. İleri ve dönüş blokları, çocukların KAŞİF’in gözünden düşünmesini ister; bu, gerçek programlamaya giden bir sonraki adımdır.'],
      learn: [['Turning and heading', 'Dönüşler ve yön'], ['Longer sequences', 'Daha uzun sıralar'], ['Debugging', 'Hata ayıklama']],
      blocks: [['forward', 'new'], ['turnLeft', 'new'], ['turnRight', 'new']],
      stack: [['forward'], ['forward'], ['turnLeft'], ['forward'], ['forward']]
    },
    {
      id: 'master', color: 'teal', ages: '9–12',
      name: ['Code Master', 'Kod Ustası'], gameName: ['CODE MASTER', 'KOD USTASI'], world: ['Neptune', 'Neptün'],
      desc: ['Loops arrive. A Repeat block runs the blocks inside it again and again, so a long icy road becomes a short, smart program.',
             'Döngüler geliyor. Tekrarla bloğu içindeki blokları tekrar tekrar çalıştırır; böylece uzun bir buz yolu kısa ve akıllı bir programa dönüşür.'],
      learn: [['Loops and repetition', 'Döngüler ve tekrar'], ['Patterns', 'Desenler'], ['Shorter, smarter programs', 'Daha kısa, daha akıllı programlar']],
      blocks: [['forward', 'old'], ['turnLeft', 'old'], ['turnRight', 'old'], ['repeat', 'new']],
      stack: [['repeat3', 'c-open'], ['forward', 'c-in'], ['forward', 'c-in'], ['turnRight', 'c-in']]
    }
  ];

  /* ---------- Block catalogue: icon + colour family ---------- */
  CK.blocks = {
    up: { icon: 'i-up', cls: 'cb-up' },
    right: { icon: 'i-right', cls: 'cb-right' },
    down: { icon: 'i-down', cls: 'cb-down' },
    left: { icon: 'i-left', cls: 'cb-left' },
    collect: { icon: 'i-collect', cls: 'cb-collect' },
    forward: { icon: 'i-forward', cls: 'cb-up' },
    turnRight: { icon: 'i-turn-right', cls: 'cb-right' },
    turnLeft: { icon: 'i-turn-left', cls: 'cb-left' },
    repeat: { icon: 'i-repeat', cls: 'cb-loop' },
    repeat3: { icon: 'i-repeat', cls: 'cb-loop' },
    'if': { icon: 'i-branch', cls: 'cb-down' },
    ifRock: { icon: 'i-branch', cls: 'cb-down' },
    sensor: { icon: 'i-sensor', cls: 'cb-left' },
    'function': { icon: 'i-function', cls: 'cb-loop' }
  };
  CK.mechIcons = { forward: 'i-forward', turn: 'i-turn-right', repeat: 'i-repeat', collect: 'i-collect', right: 'i-right', rock: 'i-rock', battery: 'i-battery', key: 'i-key', door: 'i-door', rocket: 'i-rocket', 'function': 'i-function' };
})();
