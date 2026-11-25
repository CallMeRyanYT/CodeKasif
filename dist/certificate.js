// The Explorer certificate: won by finishing mission 15, the rocket launch.
// The child (or teacher) writes a name on it; the name is remembered on the
// tablet, and the certificate can be opened again from the map.
const NAME_KEY = 'kesfet-certificate-name';
const LAST_MISSION = 14; // index of mission 15

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** True once the Explorer's last mission (the rocket) has been won. */
export const hasCertificate = (stars = []) => (stars[LAST_MISSION] || 0) > 0;

export function readCertificateName(storage = globalThis.localStorage) {
  try { return storage?.getItem(NAME_KEY) || ''; } catch { return ''; }
}
export function saveCertificateName(name, storage = globalThis.localStorage) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  try { if (clean) storage?.setItem(NAME_KEY, clean); else storage?.removeItem(NAME_KEY); } catch {}
  return clean;
}

/** A date written the way each language writes it, e.g. "23 November 2026" / "23 Kasım 2026". */
export function certificateDate(date = new Date(), lang = 'en') {
  try { return new Intl.DateTimeFormat(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(date); }
  catch { return date.toISOString().slice(0, 10); }
}

/** The certificate's words in one language, shared by the screen and the PDF. */
export function certificateText({ lang = 'en', missions = 15, world = 0 } = {}) {
  const t = (en, tr) => lang === 'tr' ? tr : en;
  // World 2 (Mars): the Inventor certificate.
  if (world === 1) return {
    eyebrow: t('MARS MISSION CERTIFICATE', 'MARS GÖREVİ SERTİFİKASI'),
    title: t('Inventor Coder', 'Mucit Kodlayıcı'),
    givenTo: t('This certificate is proudly given to', 'Bu sertifika gururla verilir:'),
    reason: t(`for finishing all ${missions} Mars missions, repeating moves like a real coder and opening every gate on the way to the rocket!`, `${missions} Mars görevinin hepsini bitirdiği, hareketleri gerçek bir kodlayıcı gibi tekrarladığı ve rokete giden yoldaki tüm kapıları açtığı için!`),
    dateLabel: t('Date', 'Tarih'),
    signLabel: t('Your robot friend', 'Robot arkadaşın'),
    namePlaceholder: t('Write your name', 'Adını yaz'),
    nameLabel: t('Your name', 'Adın'),
    savePdf: t('Save as PDF', 'PDF olarak kaydet')
  };
  return {
    eyebrow: t('CERTIFICATE OF ACHIEVEMENT', 'BAŞARI SERTİFİKASI'),
    title: t('Explorer Coder', 'Kâşif Kodlayıcı'),
    givenTo: t('This certificate is proudly given to', 'Bu sertifika gururla verilir:'),
    reason: t(`for finishing all ${missions} Explorer missions, collecting the energy crystals and launching KAŞİF’s rocket to Mars!`, `${missions} Kâşif görevinin hepsini bitirdiği, enerji kristallerini topladığı ve KAŞİF’in roketini Mars’a fırlattığı için!`),
    dateLabel: t('Date', 'Tarih'),
    signLabel: t('Your robot friend', 'Robot arkadaşın'),
    namePlaceholder: t('Write your name', 'Adını yaz'),
    nameLabel: t('Your name', 'Adın'),
    savePdf: t('Save as PDF', 'PDF olarak kaydet')
  };
}

/** The certificate's markup, for a dialog. */
export function certificateMarkup({ name = '', stars = 0, maxStars = 45, crystals = 15, missions = 15, date = new Date(), lang = 'en', world = 0 } = {}) {
  const words = certificateText({ lang, missions, world });
  return `<div class="certificate certificate-world-${world}" data-certificate>
  <div class="certificate-frame">
    <div class="certificate-head">
      <img class="certificate-logo" src="/assets/kesfet-lab.webp" alt="Keşfet Lab">
      <div class="certificate-seal" aria-hidden="true"><img src="/assets/icons/star.svg" alt=""><span>${missions}</span></div>
    </div>
    <span class="certificate-eyebrow">${words.eyebrow}</span>
    <h2 class="certificate-title">${words.title}</h2>
    <p class="certificate-line">${words.givenTo}</p>
    <label class="certificate-name"><span class="sr-only">${words.nameLabel}</span><input type="text" maxlength="40" autocomplete="off" spellcheck="false" data-certificate-name value="${escape(name)}" placeholder="${words.namePlaceholder}"></label>
    <p class="certificate-line">${words.reason}</p>
    <div class="certificate-stats">
      <span><img src="/assets/icons/star.svg" alt=""><b>${stars}</b><small>/${maxStars}</small></span>
      <span><img src="/assets/icons/crystal.svg" alt=""><b>${crystals}</b><small>/${missions}</small></span>
    </div>
    <div class="certificate-foot">
      <div><b>${escape(certificateDate(date, lang))}</b><small>${words.dateLabel}</small></div>
      <img class="certificate-robot" src="/assets/level-one-robot.webp" alt="">
      <div><b class="certificate-signature">KAŞİF</b><small>${words.signLabel}</small></div>
    </div>
  </div>
</div>`;
}
