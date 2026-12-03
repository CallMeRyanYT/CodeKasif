// Generates the spoken lines (dist/assets/voice/<lang>/<id>.mp3) from
// dist/story-script.js and the Explorer mission tips. Only lines whose text or
// voice settings changed are redone.
//
//   node scripts/voices.mjs                 update changed lines (ElevenLabs when a key is set)
//   node scripts/voices.mjs --force         redo every line
//   node scripts/voices.mjs --dry-run       show what would be made and how many characters it costs
//   node scripts/voices.mjs --list-voices   list the voices in your ElevenLabs account
//   node scripts/voices.mjs --provider windows   use the offline Windows voices instead
//   node scripts/voices.mjs --only kasif    only KAŞİF's lines (or: nova)
//
// The ElevenLabs key lives in .env.local (never committed; made by
// `npx @elevenlabs/cli onboard init`). The voices are chosen below (VOICES);
// ELEVENLABS_VOICE_KASIF / ELEVENLABS_VOICE_NOVA can override them.
//
// Raw ElevenLabs audio is kept in .voice-cache/, so changing the sound effects
// or speed later re-processes the files without spending credits again.
//
// To use a real recording, record the line and save it over the generated file
// with the same name, then add its id to "recorded" in dist/assets/voice/voices.json
// so it is never regenerated.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { LINES } from '../dist/story-script.js';
import { LEVELS } from '../dist/levels.js';
import { chapterMission } from '../dist/opening-missions.js';
import { chapterMissionCount } from '../dist/chapter-config.js';
import { missionTip } from '../dist/mission-companion.js';
import { hashText } from '../dist/companion-voice.js';
import { setDictionary, localize } from '../dist/i18n.js';
import { factText } from '../dist/planet-facts.js';

// Spoken languages. English and Turkish are written in the code; Romanian's words come
// from its dictionary (dist/lang/ro.json), so the voice says exactly what the bubble shows.
// --langs ro: only these languages.
const LANGS = (() => { const i = process.argv.indexOf('--langs'); return i >= 0 ? process.argv[i + 1].split(',') : ['en', 'tr', 'ro']; })();
setDictionary('ro', JSON.parse(readFileSync('dist/lang/ro.json', 'utf8')));
const lineText = (id, line, lang) => lang === 'en' || lang === 'tr' ? line[lang]
  : id.startsWith('fact-') ? factText(id, lang) : line.en && localize(line.en, line.tr, lang);

// --sample --voice <id>: try a voice on a few lines (with --ids); the files go to
// voice-samples/<voice>/ and the game's voices are left alone.
const SAMPLE = process.argv.includes('--sample');
const SAMPLE_VOICE = (() => { const i = process.argv.indexOf('--voice'); return i >= 0 ? process.argv[i + 1] : ''; })();
const OUT = SAMPLE ? join('voice-samples', SAMPLE_VOICE || 'default') : 'dist/assets/voice';
const MANIFEST = join(OUT, 'voices.json');
const CACHE = '.voice-cache';
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

// Loads ELEVENLABS_API_KEY from .env.local (or .env) without printing it.
for (const file of ['.env.local', '.env']) if (existsSync(file)) process.loadEnvFile(file);

const ELEVEN_KEY = process.env.ELEVENLABS_API_KEY || '';
const PROVIDER = option('--provider') || (ELEVEN_KEY ? 'elevenlabs' : 'windows');
const LANG = { en: 'en-US', tr: 'tr-TR', ro: 'ro-RO' };

// Windows voices: a pitch shift and effects give the plain system voices character.
const WINDOWS = {
  kasif: {
    en: { voice: 'Mark', rate: '-5%' }, tr: { voice: 'Tolga', rate: '-5%' },
    // Higher, brighter and a little metallic: a small, friendly robot.
    filter: 'aresample=24000,asetrate=30000,aresample=44100,atempo=0.86,highpass=f=140,chorus=0.7:0.9:18:0.25:0.25:2.5,aecho=0.8:0.4:9:0.18,volume=1.5',
    speed: 1.2
  },
  nova: {
    en: { voice: 'Zira', rate: '-8%' }, tr: { voice: 'Tolga', rate: '-8%', pitch: 1.12 },
    // Calm mission control over the lab's speakers.
    filter: 'aresample=24000,asetrate=PITCH,aresample=44100,atempo=TEMPO,highpass=f=110,aecho=0.8:0.6:55|110:0.22|0.12,volume=1.4',
    speed: 1.2
  }
};

// ElevenLabs voices for each character (voice ids are not secret). One voice
// speaks both English and Turkish, so KAŞİF sounds the same in both.
// Chosen by ear: Liam (energetic, young) for KAŞİF, Alice (clear teacher) for NOVA.
const VOICES = { kasif: 'TX3LPaxmHKxFdv7VOQHJ', nova: 'Xb7hH8MSUJpSbSDYk0k2' };
// The voices already have character, so the effects are light. Eleven v4 takes
// only stability and similarity; lower stability = more expressive.
const ELEVEN = {
  model: 'eleven_v4',
  kasif: {
    voice: SAMPLE_VOICE || process.env.ELEVENLABS_VOICE_KASIF || VOICES.kasif,
    settings: { stability: 0.4, similarityBoost: 0.8 },
    // A clearly robotic voice ("strong", chosen by ear): higher, a tinny metallic
    // echo, an electronic buzz and a whoosh. Still clear enough for young children.
    filter: 'asetrate=47628,aresample=44100,atempo=0.926,highpass=f=150,aecho=0.8:0.8:4|8|12:0.45|0.3|0.18,tremolo=f=48:d=0.42,flanger=delay=1.4:depth=2:regen=40:speed=0.4:width=70',
    speed: 1.05
  },
  nova: {
    voice: SAMPLE_VOICE || process.env.ELEVENLABS_VOICE_NOVA || VOICES.nova,
    settings: { stability: 0.6, similarityBoost: 0.8 },
    // Mission control over the lab's speakers: a soft room echo.
    filter: 'highpass=f=100,aecho=0.8:0.5:45|90:0.14|0.07',
    speed: 1.0
  }
};

// Trim leading silence and shorten long sentence pauses to about a third of a second.
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-45dB:stop_silence=0.3';

let client = null;
async function elevenClient() {
  if (client) return client;
  const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
  // The client reads ELEVENLABS_API_KEY from the environment.
  return (client = new ElevenLabsClient());
}
const quotaExceeded = error => /quota_exceeded/.test(JSON.stringify(error?.body || '')) || /quota/i.test(String(error?.message || ''));
const explain = error => quotaExceeded(error) ? 'the ElevenLabs characters for this month are used up (they reset each month, or upgrade the plan)'
  : error?.statusCode === 401 ? 'ElevenLabs refused the API key (401). Run `npx @elevenlabs/cli onboard check`.'
  : error?.statusCode === 402 ? 'This voice needs a paid ElevenLabs plan (402). Pick a pre-made voice from --list-voices, or upgrade.'
  : String(error?.message || error);

if (flag('--list-voices')) {
  if (!ELEVEN_KEY) { console.error('No ELEVENLABS_API_KEY in .env.local (run npx @elevenlabs/cli onboard init).'); process.exit(1); }
  const { voices = [] } = await (await elevenClient()).voices.getAll();
  for (const v of voices) {
    const labels = Object.values(v.labels || {}).join(', ');
    console.log(`${v.voiceId}  ${v.category || ''}  ${v.name}${labels ? `  (${labels})` : ''}`);
  }
  process.exit(0);
}

const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { lines: {}, recorded: [] };
const force = flag('--force') || SAMPLE, dryRun = flag('--dry-run'), only = option('--only');
// --ids intro-1,react-win-1: only these lines (for trying voices on a few samples).
const ids = option('--ids')?.split(',');

// Explorer mission tips are read aloud by KAŞİF; their files are named by the
// text, so editing a level's tip makes a new file and the old one is removed.
const lines = { ...LINES };
const tips = new Set();
// Tips of every board world: the Explorer (0), Mars (1) and the ice world (2).
for (const [chapter, base] of [0, 1, 2].flatMap(chapter => LEVELS.slice(0, chapterMissionCount(chapter)).map(base => [chapter, base]))) {
  const mission = chapterMission(base, chapter);
  const en = missionTip(mission, chapter, 'en'), tr = missionTip(mission, chapter, 'tr');
  lines[`tip-${hashText(en)}`] = { ...(lines[`tip-${hashText(en)}`] || { who: 'kasif' }), en };
  lines[`tip-${hashText(tr)}`] = { ...(lines[`tip-${hashText(tr)}`] || { who: 'kasif' }), tr };
  tips.add(`en/tip-${hashText(en)}`); tips.add(`tr/tip-${hashText(tr)}`);
  // Romanian: KAŞİF reads tips aloud only in Earth missions 1–2 (elsewhere he tells facts).
  if (chapter === 0 && mission.id <= 2) {
    const ro = missionTip(mission, chapter, 'ro');
    lines[`tip-${hashText(ro)}`] = { ...(lines[`tip-${hashText(ro)}`] || { who: 'kasif' }), ro };
    tips.add(`ro/tip-${hashText(ro)}`);
  }
}
if (!dryRun && !SAMPLE) for (const lang of LANGS) {
  if (!existsSync(join(OUT, lang))) continue;
  for (const file of readdirSync(join(OUT, lang))) {
    const key = `${lang}/${file.replace(/\.mp3$/, '')}`;
    if (file.startsWith('tip-') && !tips.has(key)) { rmSync(join(OUT, lang, file)); delete manifest.lines[key]; console.log(`Removed outdated ${key}`); }
  }
}

if (PROVIDER === 'elevenlabs') {
  if (!ELEVEN_KEY) { console.error('No ELEVENLABS_API_KEY in .env.local (run npx @elevenlabs/cli onboard init, or use --provider windows).'); process.exit(1); }
  for (const who of ['kasif', 'nova']) {
    if (!ELEVEN[who].voice && !dryRun) { console.error(`Pick a voice for ${who}: set VOICES.${who} in scripts/voices.mjs (see --list-voices).`); process.exit(1); }
  }
}

const setupFor = (who, lang) => PROVIDER === 'elevenlabs'
  ? { provider: 'elevenlabs', model: ELEVEN.model, voice: ELEVEN[who].voice, settings: ELEVEN[who].settings, filter: ELEVEN[who].filter, speed: ELEVEN[who].speed }
  : { provider: 'windows', ...WINDOWS[who][lang], filter: WINDOWS[who].filter, speed: WINDOWS[who].speed };

const jobs = [];
for (const [id, line] of Object.entries(lines)) {
  if (line.who === 'you' || (only && line.who !== only) || (ids && !ids.includes(id))) continue;
  for (const lang of LANGS) {
    const key = `${lang}/${id}`;
    if (manifest.recorded?.includes(key) || manifest.recorded?.includes(id)) continue;
    const text = id.startsWith('tip-') ? line[lang] : lineText(id, line, lang);
    if (!text) continue;
    const setup = setupFor(line.who, lang);
    // Windows lines keep their original signature, so existing files stay valid.
    const signed = setup.provider === 'windows' ? [text, WINDOWS[line.who][lang], setup.filter, setup.speed, TRIM] : [text, setup, TRIM];
    const signature = createHash('sha1').update(JSON.stringify(signed)).digest('hex').slice(0, 12);
    const out = join(OUT, lang, `${id}.mp3`);
    if (!force && manifest.lines[key] === signature && existsSync(out)) continue;
    jobs.push({ id, lang, key, signature, text, who: line.who, setup, out });
  }
}
if (!jobs.length) { console.log('All voice lines are up to date.'); process.exit(0); }

// What ElevenLabs will charge: characters of lines not already in the cache.
const rawKey = job => createHash('sha1').update(JSON.stringify([job.text, job.lang, ELEVEN.model, job.setup.voice, job.setup.settings])).digest('hex');
const rawPath = job => join(CACHE, `${rawKey(job)}.mp3`);
const uncached = PROVIDER === 'elevenlabs' ? jobs.filter(job => !existsSync(rawPath(job))) : jobs;
const characters = uncached.reduce((sum, job) => sum + job.text.length, 0);
console.log(`${jobs.length} lines to make with ${PROVIDER}${PROVIDER === 'elevenlabs' ? `; ${uncached.length} need ElevenLabs (${characters} characters), the rest come from the cache` : ''}.`);
if (dryRun) { for (const job of jobs) console.log(`  ${job.key} (${job.who}, ${job.text.length} chars)`); process.exit(0); }

const work = join(tmpdir(), `kesfet-voices-${process.pid}`);
mkdirSync(work, { recursive: true });

if (PROVIDER === 'elevenlabs') {
  mkdirSync(CACHE, { recursive: true });
  let done = 0;
  const failed = [];
  // Two at a time: quick, and well inside every plan's concurrency limit.
  const queue = [...uncached];
  await Promise.all([0, 1].map(async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      let audio;
      try {
        audio = await (await elevenClient()).textToSpeech.convert(job.setup.voice, {
          text: job.text, modelId: ELEVEN.model, languageCode: job.lang,
          voiceSettings: job.setup.settings, outputFormat: 'mp3_44100_128'
        });
      } catch (error) {
        // Keep going with what was made; a used-up month stops further requests.
        failed.push(job); console.error(`  ${job.key}: ${explain(error)}`);
        if (quotaExceeded(error) || error?.statusCode === 401) queue.length = 0;
        continue;
      }
      writeFileSync(rawPath(job), Buffer.from(await new Response(audio).arrayBuffer()));
      console.log(`  ${++done}/${uncached.length} ${job.key}`);
    }
  }));
  for (const job of jobs) job.source = rawPath(job);
  const missing = jobs.filter(job => !existsSync(job.source));
  if (missing.length) {
    console.warn(`${missing.length} lines could not be made yet; they stay as text until the next run:`);
    for (const job of missing) console.warn(`  ${job.key}`);
    process.exitCode = 2;
  }
  jobs.splice(0, jobs.length, ...jobs.filter(job => existsSync(job.source)));
} else {
  for (const job of jobs) job.source = join(work, `${job.lang}-${job.id}.wav`);
  writeFileSync(join(work, 'jobs.json'), JSON.stringify(jobs.map(job => ({ text: job.text, voice: job.setup.voice, lang: LANG[job.lang], rate: job.setup.rate, out: job.source }))), 'utf8');
  console.log(`Speaking ${jobs.length} lines…`);
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', resolve('scripts/tts.ps1'), '-Jobs', join(work, 'jobs.json')], { stdio: ['ignore', 'inherit', 'inherit'], timeout: 10 * 60 * 1000 });
}

for (const job of jobs) {
  mkdirSync(join(OUT, job.lang), { recursive: true });
  const pitch = job.setup.pitch || 1.06;
  const filter = job.setup.filter.replace('PITCH', String(Math.round(24000 * pitch))).replace('TEMPO', (1 / pitch).toFixed(3));
  const speed = job.setup.speed === 1 ? '' : `,atempo=${job.setup.speed}`;
  // Trim the leading silence, add character, even out loudness, keep files small.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', job.source, '-af', `${TRIM},${filter}${speed},loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.15`, '-ac', '1', '-ar', '44100', '-b:a', '64k', job.out]);
  manifest.lines[job.key] = job.signature;
}
if (!SAMPLE) writeFileSync(MANIFEST, JSON.stringify({ ...manifest, lines: Object.fromEntries(Object.entries(manifest.lines).sort()) }, null, 2));
rmSync(work, { recursive: true, force: true });
console.log(`Wrote ${jobs.length} voice files to ${OUT}.`);
