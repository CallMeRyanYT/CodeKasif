import { localize, localizePair } from './i18n.js';
// During each mission KAŞİF tells a short space fact about the planet he is on:
// world 1 Earth, world 2 Mars, world 3 Neptune. One fact per mission, so every
// mission has its own. Each fact is one short sentence after "Did you know?", voiced
// (scripts/voices.mjs makes the audio from these lines, ids fact-<planet>-<n>).
// Numbers are rounded for children.

export const PLANETS = ['earth', 'mars', 'neptune'];

export const PLANET_FACTS = {
  earth: [
    ['Earth is the densest planet in the Solar System!', 'Dünya, Güneş Sistemi’nin en yoğun gezegeni!'],
    ['Earth is the fifth biggest of the eight planets.', 'Dünya, sekiz gezegen arasında büyüklükte beşinci sırada.'],
    ['Earth spins round once a day, and that gives us day and night!', 'Dünya günde bir kez döner ve bize gece ile gündüzü verir!'],
    ['Earth takes 365 days, one whole year, to travel around the Sun!', 'Dünya, Güneş’in etrafını 365 günde, yani tam bir yılda dolaşır!'],
    ['The Moon is about 384 thousand kilometres away from Earth.', 'Ay, Dünya’dan yaklaşık 384 bin kilometre uzakta.'],
    ['Light from the Sun takes about 8 minutes to reach Earth.', 'Güneş’in ışığı Dünya’ya yaklaşık 8 dakikada ulaşır.'],
    ['Earth has just one moon, but Saturn has more than a hundred!', 'Dünya’nın tek bir ayı var ama Satürn’ün yüzden fazla ayı var!'],
    ['Venus comes closest to Earth, and it is almost the same size!', 'Dünya’ya en çok yaklaşan gezegen Venüs ve neredeyse aynı büyüklükte!'],
    ['Earth is tilted, and that tilt gives us our seasons!', 'Dünya eğik durur ve bu eğiklik bize mevsimleri verir!'],
    ['Earth is about four and a half billion years old!', 'Dünya yaklaşık dört buçuk milyar yaşında!'],
    ['Earth races around the Sun at about 30 kilometres every second!', 'Dünya, Güneş’in etrafında saniyede yaklaşık 30 kilometre hızla yol alır!'],
    ['From far away in space, Earth looks like a pale blue dot!', 'Uzayın çok uzağından bakınca Dünya soluk mavi bir nokta gibi görünür!'],
    ['Earth is the biggest of the four rocky planets.', 'Dünya, dört kayalık gezegenin en büyüğü.'],
    ['Earth is the third planet from the Sun.', 'Dünya, Güneş’e en yakın üçüncü gezegen.'],
    ['About one million Earths could fit inside the Sun!', 'Güneş’in içine yaklaşık bir milyon Dünya sığar!']
  ],
  mars: [
    ['Mars looks red because its dust is full of rust.', 'Mars kırmızı görünür, çünkü tozu pas doludur.'],
    ['Mars is only about half as wide as Earth.', 'Mars, Dünya’nın sadece yaklaşık yarısı genişliğinde.'],
    ['A day on Mars is a little longer than ours: about 24 hours and 40 minutes.', 'Mars’ta bir gün bizimkinden biraz uzun: yaklaşık 24 saat 40 dakika.'],
    ['A year on Mars lasts 687 Earth days, almost two of our years!', 'Mars’ta bir yıl 687 Dünya günü, yani neredeyse bizim iki yılımız sürer!'],
    ['Mars is the fourth planet from the Sun.', 'Mars, Güneş’e en yakın dördüncü gezegen.'],
    ['Mars has two tiny moons, called Phobos and Deimos.', 'Mars’ın Phobos ve Deimos adında iki minik ayı var.'],
    ['On average, Mars is about 225 million kilometres away from Earth.', 'Mars, Dünya’dan ortalama 225 milyon kilometre uzakta.'],
    ['A rocket takes about seven months to fly from Earth to Mars.', 'Bir roket Dünya’dan Mars’a yaklaşık yedi ayda uçar.'],
    ['On Mars you would weigh only about one third of what you weigh on Earth!', 'Mars’ta Dünya’daki ağırlığının sadece üçte biri kadar olurdun!'],
    ['Mars is very cold: about minus 60 degrees on average!', 'Mars çok soğuk: ortalama eksi 60 derece civarında!'],
    ['Mars is the second smallest planet; only Mercury is smaller.', 'Mars ikinci en küçük gezegen; ondan küçük olan yalnızca Merkür.'],
    ['Mars is the last of the four rocky planets; beyond it come the giant planets.', 'Mars, dört kayalık gezegenin sonuncusu; ondan sonra dev gezegenler gelir.'],
    ['Between Mars and Jupiter is a belt full of rocks called asteroids.', 'Mars ile Jüpiter arasında asteroit denen kayalarla dolu bir kuşak var.'],
    ['Sunlight takes about 13 minutes to reach Mars.', 'Güneş ışığı Mars’a yaklaşık 13 dakikada ulaşır.'],
    ['Mars and Earth come closest to each other about every two years.', 'Mars ile Dünya yaklaşık iki yılda bir birbirine en çok yaklaşır.']
  ],
  neptune: [
    ['Neptune is the farthest planet from the Sun.', 'Neptün, Güneş’ten en uzak gezegen.'],
    ['Neptune is about four and a half billion kilometres from the Sun.', 'Neptün, Güneş’ten yaklaşık dört buçuk milyar kilometre uzakta.'],
    ['One year on Neptune lasts about 165 Earth years!', 'Neptün’de bir yıl yaklaşık 165 Dünya yılı sürer!'],
    ['Neptune is the smallest of the four giant planets.', 'Neptün, dört dev gezegenin en küçüğü.'],
    ['Neptune is an ice giant with no solid ground to stand on!', 'Neptün, üzerinde durulacak sağlam zemini olmayan bir buz devi!'],
    ['Neptune looks blue because of a gas called methane.', 'Neptün, metan adlı bir gaz yüzünden mavi görünür.'],
    ['About 57 Earths could fit inside Neptune!', 'Neptün’ün içine yaklaşık 57 Dünya sığar!'],
    ['A day on Neptune lasts only about 16 hours.', 'Neptün’de bir gün sadece yaklaşık 16 saat sürer.'],
    ['Neptune has thin, dark rings around it.', 'Neptün’ün etrafında ince, koyu renkli halkalar var.'],
    ['Neptune’s biggest moon, Triton, goes around it backwards!', 'Neptün’ün en büyük ayı Triton, onun etrafında ters yönde döner!'],
    ['Triton is one of the coldest places we know: about minus 235 degrees!', 'Triton, bildiğimiz en soğuk yerlerden biri: yaklaşık eksi 235 derece!'],
    ['Neptune was found with maths before anyone saw it in a telescope!', 'Neptün, teleskopla görülmeden önce matematikle bulundu!'],
    ['Only one spacecraft has ever visited Neptune: Voyager 2, in 1989.', 'Neptün’ü bugüne kadar sadece bir uzay aracı ziyaret etti: 1989’da Voyager 2.'],
    ['Sunlight takes about four hours to reach Neptune.', 'Güneş ışığı Neptün’e yaklaşık dört saatte ulaşır.'],
    ['Neptune has more than a dozen moons!', 'Neptün’ün bir düzineden fazla ayı var!']
  ]
};

const INTRO = ['Did you know? ', 'Biliyor muydun? '];

/** The voice-line id of a world's fact for a mission: fact-mars-4. */
export const factId = (chapter, missionId) => {
  const planet = PLANETS[chapter], list = PLANET_FACTS[planet];
  if (!list || !Number.isInteger(missionId) || missionId < 1) return null;
  return `fact-${planet}-${((missionId - 1) % list.length) + 1}`;
};

/** The fact KAŞİF tells on a mission: the mission's own, or the next one on this planet
 *  the child has not heard yet, so no fact comes twice until all of them have been told. */
export function nextFactId(chapter, missionId, told = []) {
  const first = factId(chapter, missionId);
  if (!first) return null;
  const planet = PLANETS[chapter], count = PLANET_FACTS[planet].length;
  const start = Number(first.split('-').pop()) - 1, heard = new Set(Array.isArray(told) ? told : []);
  for (let step = 0; step < count; step++) {
    const id = `fact-${planet}-${((start + step) % count) + 1}`;
    if (!heard.has(id)) return id;
  }
  return first;
}

/** The told list after a fact: once a planet's facts have all been heard, its round starts again. */
export function markFactTold(told, id) {
  const list = Array.isArray(told) ? told.filter(item => typeof item === 'string' && item !== id) : [];
  const planet = /^fact-([a-z]+)-\d+$/.exec(id || '')?.[1];
  if (!planet || !PLANET_FACTS[planet]) return list;
  list.push(id);
  const ofPlanet = list.filter(item => item.startsWith(`fact-${planet}-`));
  return ofPlanet.length >= PLANET_FACTS[planet].length ? list.filter(item => !item.startsWith(`fact-${planet}-`) || item === id) : list;
}

/** Every fact as a KAŞİF voice line, for story-script's LINES. */
export function factLines() {
  const lines = {};
  for (const planet of PLANETS) PLANET_FACTS[planet].forEach(([en, tr], index) => {
    lines[`fact-${planet}-${index + 1}`] = { who: 'kasif', mood: 'happy', en: INTRO[0] + en, tr: INTRO[1] + tr };
  });
  return lines;
}

/** A fact line's words in any language: "Did you know?" and the fact, translated apart. */
export function factText(id, lang = 'en') {
  const match = /^fact-([a-z]+)-(\d+)$/.exec(id || '');
  const pair = match && PLANET_FACTS[match[1]]?.[Number(match[2]) - 1];
  return pair ? localize(INTRO[0], INTRO[1], lang) + localizePair(pair, lang) : '';
}
