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
// ElevenLabs settings go in .env (never committed):
//   ELEVENLABS_API_KEY=...
//   ELEVENLABS_VOICE_KASIF=<voice id>   optional; see --list-voices
//   ELEVENLABS_VOICE_NOVA=<voice id>    optional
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

const OUT = 'dist/assets/voice';
const MANIFEST = join(OUT, 'voices.json');
const CACHE = '.voice-cache';
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

/** Reads KEY=value lines from .env without printing or logging any value. */
function loadEnv(path = '.env') {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
loadEnv();

const ELEVEN_KEY = process.env.ELEVENLABS_API_KEY || '';
const PROVIDER = option('--provider') || (ELEVEN_KEY ? 'elevenlabs' : 'windows');
const LANG = { en: 'en-US', tr: 'tr-TR' };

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

// ElevenLabs: the voices already have character, so the effects are light.
// One multilingual voice speaks both English and Turkish, so KAŞİF sounds the same in both.
const ELEVEN = {
  model: 'eleven_multilingual_v2',
  kasif: {
    voice: process.env.ELEVENLABS_VOICE_KASIF || '',
    settings: { stability: 0.4, similarity_boost: 0.8, style: 0.45, use_speaker_boost: true },
    // A touch of robot: a very short metallic echo and a clean top end.
    filter: 'highpass=f=90,aecho=0.8:0.25:7:0.1',
    speed: 1.05
  },
  nova: {
    voice: process.env.ELEVENLABS_VOICE_NOVA || '',
    settings: { stability: 0.6, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true },
    // Mission control over the lab's speakers: a soft room echo.
    filter: 'highpass=f=100,aecho=0.8:0.5:45|90:0.14|0.07',
    speed: 1.0
  }
};

// Trim leading silence and shorten long sentence pauses to about a third of a second.
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-45dB:stop_silence=0.3';

async function eleven(path, init = {}) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`https://api.elevenlabs.io${path}`, { ...init, headers: { 'xi-api-key': ELEVEN_KEY, ...(init.headers || {}) } });
    if (response.ok) return response;
    const body = await response.text().catch(() => '');
    if ((response.status === 429 || response.status >= 500) && attempt < 4) { await new Promise(r => setTimeout(r, 2000 * (attempt + 1))); continue; }
    if (response.status === 401) throw new Error('ElevenLabs refused the API key (401). Check ELEVENLABS_API_KEY in .env and that the key may use text-to-speech.');
    throw new Error(`ElevenLabs ${response.status}: ${body.slice(0, 300)}`);
  }
}

if (flag('--list-voices')) {
  if (!ELEVEN_KEY) { console.error('Add ELEVENLABS_API_KEY to .env first.'); process.exit(1); }
  const { voices = [] } = await (await eleven('/v1/voices')).json();
  for (const v of voices) {
    const labels = Object.values(v.labels || {}).join(', ');
    console.log(`${v.voice_id}  ${v.name}${labels ? `  (${labels})` : ''}`);
  }
  process.exit(0);
}

const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { lines: {}, recorded: [] };
const force = flag('--force'), dryRun = flag('--dry-run'), only = option('--only');

// Explorer mission tips are read aloud by KAŞİF; their files are named by the
// text, so editing a level's tip makes a new file and the old one is removed.
const lines = { ...LINES };
const tips = new Set();
for (const base of LEVELS.slice(0, chapterMissionCount(0))) {
  const mission = chapterMission(base, 0);
  const en = missionTip(mission, 0, 'en'), tr = missionTip(mission, 0, 'tr');
  lines[`tip-${hashText(en)}`] = { ...(lines[`tip-${hashText(en)}`] || { who: 'kasif' }), en };
  lines[`tip-${hashText(tr)}`] = { ...(lines[`tip-${hashText(tr)}`] || { who: 'kasif' }), tr };
  tips.add(`en/tip-${hashText(en)}`); tips.add(`tr/tip-${hashText(tr)}`);
}
if (!dryRun) for (const lang of ['en', 'tr']) {
  if (!existsSync(join(OUT, lang))) continue;
  for (const file of readdirSync(join(OUT, lang))) {
    const key = `${lang}/${file.replace(/\.mp3$/, '')}`;
    if (file.startsWith('tip-') && !tips.has(key)) { rmSync(join(OUT, lang, file)); delete manifest.lines[key]; console.log(`Removed outdated ${key}`); }
  }
}

if (PROVIDER === 'elevenlabs') {
  if (!ELEVEN_KEY) { console.error('No ELEVENLABS_API_KEY in .env (or use --provider windows).'); process.exit(1); }
  for (const who of ['kasif', 'nova']) {
    if (!ELEVEN[who].voice && !dryRun) { console.error(`Pick a voice for ${who}: add ELEVENLABS_VOICE_${who.toUpperCase()}=<id> to .env (see --list-voices).`); process.exit(1); }
  }
}

const setupFor = (who, lang) => PROVIDER === 'elevenlabs'
  ? { provider: 'elevenlabs', model: ELEVEN.model, voice: ELEVEN[who].voice, settings: ELEVEN[who].settings, filter: ELEVEN[who].filter, speed: ELEVEN[who].speed }
  : { provider: 'windows', ...WINDOWS[who][lang], filter: WINDOWS[who].filter, speed: WINDOWS[who].speed };

const jobs = [];
for (const [id, line] of Object.entries(lines)) {
  if (line.who === 'you' || (only && line.who !== only)) continue;
  for (const lang of ['en', 'tr']) {
    const key = `${lang}/${id}`;
    if (manifest.recorded?.includes(key) || manifest.recorded?.includes(id)) continue;
    const text = line[lang];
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
const rawKey = job => createHash('sha1').update(JSON.stringify([job.text, ELEVEN.model, job.setup.voice, job.setup.settings])).digest('hex');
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
  // Two at a time: quick, and well inside every plan's concurrency limit.
  const queue = [...uncached];
  await Promise.all([0, 1].map(async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const response = await eleven(`/v1/text-to-speech/${job.setup.voice}?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({ text: job.text, model_id: ELEVEN.model, voice_settings: job.setup.settings })
      });
      writeFileSync(rawPath(job), Buffer.from(await response.arrayBuffer()));
      console.log(`  ${++done}/${uncached.length} ${job.key}`);
    }
  }));
  for (const job of jobs) job.source = rawPath(job);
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
writeFileSync(MANIFEST, JSON.stringify({ ...manifest, lines: Object.fromEntries(Object.entries(manifest.lines).sort()) }, null, 2));
rmSync(work, { recursive: true, force: true });
console.log(`Wrote ${jobs.length} voice files to ${OUT}.`);
