import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

function loadApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const envPath = path.resolve('.env');
  if (!fs.existsSync(envPath)) throw new Error('.env file not found');
  const raw = fs.readFileSync(envPath, 'utf8');
  const m = raw.match(/^\s*GEMINI_API_KEY\s*=\s*(.+)\s*$/m);
  if (!m) throw new Error('GEMINI_API_KEY not found in .env');
  return m[1].trim().replace(/^["']|["']$/g, '');
}

const apiKey = loadApiKey();
const ai = new GoogleGenAI({ apiKey });
const aiBeta = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: 'v1beta' } });

const AUDIO_DIR = path.resolve('src/web/assets/audio');
const BG_DIR = path.resolve('src/web/assets/bg');
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(BG_DIR, { recursive: true });

function extFromMime(mime, fallback) {
  if (!mime) return fallback;
  if (mime.includes('mpeg') || mime.includes('mp3')) return '.mp3';
  if (mime.includes('wav')) return '.wav';
  if (mime.includes('ogg')) return '.ogg';
  if (mime.includes('jpeg') || mime.includes('jpg')) return '.jpg';
  if (mime.includes('png')) return '.png';
  return fallback;
}

const BGM_SPECS = [
  {
    id: 'bgm-spring',
    prompt:
      'Instrumental Japanese visual novel background music, no vocals, gentle nostalgic spring riverside atmosphere in Japan. Soft acoustic piano, delicate koto plucks, warm acoustic guitar, subtle airy shakuhachi flute. Calm, hopeful, heartwarming 92 BPM, seamless loop friendly, studio quality.',
  },
  {
    id: 'bgm-town',
    prompt:
      'Instrumental Japanese summer festival preparation and lively traditional shopping street background music, no vocals. Upbeat cheerful shamisen, bright shinobue bamboo flute, light taiko percussion, playful marimba and acoustic bass. Warm nostalgic small-town Japan energy, 118 BPM, loop friendly.',
  },
  {
    id: 'bgm-eve',
    prompt:
      'Instrumental Japanese summer twilight festival evening background music, no vocals. Emotional cinematic visual novel score transitioning from warm sunset nostalgia to starry night anticipation. Expressive piano, sweeping warm strings, gentle shinobue flute, soft wind chimes (furin), 84 BPM, heartwarming and majestic.',
  },
];

const VOICE_SPECS = [
  {
    id: 'voice-senpai',
    voice: 'Orus',
    style: 'warm, reliable, amused older Japanese brother figure laughing heartily then speaking encouragingly in natural Japanese',
    text: 'ハハッ！花火小会とはうまく言ったな！ゆるさんぞ！……というのは冗談だが、その意気だ！',
  },
  {
    id: 'voice-hero',
    voice: 'Puck',
    style: 'earnest, bright, determined young Japanese protagonist speaking with heartfelt enthusiasm in natural Japanese',
    text: 'はい！昨年の花火小会を、今年こそ胸を張れる花火大会にしてみせます！',
  },
  {
    id: 'voice-factory',
    voice: 'Charon',
    style: 'boisterous, cheerful, friendly middle-aged Japanese craftsman laughing warmly in natural Japanese',
    text: 'ガハハ！見事なもんだ！うちのツテでとっておきの花火を回してやるよ！',
  },
  {
    id: 'voice-gensan',
    voice: 'Alnilam',
    style: 'calm, seasoned, gruff yet kind veteran Japanese fireworks master speaking with quiet pride in natural Japanese',
    text: 'ほう、いい度胸と勘だ。蔵の特選大玉、全部お前に預けるよ！',
  },
  {
    id: 'voice-youth',
    voice: 'Fenrir',
    style: 'energetic, upbeat, friendly young Japanese local shopkeeper speaking excitedly in natural Japanese',
    text: 'よし、町じゅうに提灯を灯して、月渡川を満員御礼にしようぜ！',
  },
  {
    id: 'voice-minami',
    voice: 'Kore',
    style: 'bright, clear, friendly young Japanese female local TV reporter speaking cheerfully in natural Japanese',
    text: 'こんにちは！地域レポーターの月渡みなみです！今夜の月渡川、楽しみですね！',
  },
  {
    id: 'voice-senpai-end',
    voice: 'Orus',
    style: 'deeply moved, warm, proud older Japanese brother figure speaking gently with gratitude in natural Japanese',
    text: '安全確認、異常なし！何年も一人で続けてきて本当によかった。今夜の夜空、一生忘れないよ。',
  },
  {
    id: 'voice-minami-start',
    voice: 'Kore',
    style: 'excited, warm Japanese female reporter announcing the start of the summer fireworks festival in natural Japanese',
    text: 'さあ、いよいよ月渡川花火大会の開演です！みんなで夜空を見上げましょう！',
  },
];

async function generateBgm(spec) {
  const existing = ['.mp3', '.wav', '.ogg'].find((e) => fs.existsSync(path.join(AUDIO_DIR, spec.id + e)));
  if (existing) {
    console.log(`[skip] ${spec.id}${existing} already exists`);
    return { id: spec.id, file: spec.id + existing, ok: true };
  }
  console.log(`[bgm] Generating ${spec.id} with lyria-3.5...`);
  const interaction = await aiBeta.interactions.create({
    model: 'lyria-3.5',
    input: spec.prompt,
    store: false,
  });
  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No output_audio returned for ${spec.id} (status=${interaction.status})`);
  }
  const ext = extFromMime(audio.mime_type, '.mp3');
  const outPath = path.join(AUDIO_DIR, spec.id + ext);
  fs.writeFileSync(outPath, Buffer.from(audio.data, 'base64'));
  console.log(`[bgm] Saved ${path.basename(outPath)} (${Math.round(fs.statSync(outPath).size / 1024)} KB, ${audio.mime_type})`);
  return { id: spec.id, file: spec.id + ext, ok: true };
}

async function generateVoice(spec) {
  const outPath = path.join(AUDIO_DIR, `${spec.id}.wav`);
  if (fs.existsSync(outPath)) {
    console.log(`[skip] ${spec.id}.wav already exists`);
    return { id: spec.id, file: `${spec.id}.wav`, ok: true };
  }
  console.log(`[tts] Generating ${spec.id} (${spec.voice}) with gemini-3.8-flash-tts...`);
  const interaction = await aiBeta.interactions.create({
    model: 'gemini-3.8-flash-tts',
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text: spec.text,
            annotations: [
              {
                type: 'speech_metadata',
                style: spec.style,
              },
            ],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ voice: spec.voice }],
    },
    store: false,
  });
  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error(`No output_audio returned for ${spec.id} (status=${interaction.status})`);
  }
  fs.writeFileSync(outPath, Buffer.from(audio.data, 'base64'));
  console.log(`[tts] Saved ${path.basename(outPath)} (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
  return { id: spec.id, file: `${spec.id}.wav`, ok: true };
}

async function generateEveBg() {
  const outPath = path.join(BG_DIR, 'eve-festival.jpg');
  if (fs.existsSync(outPath)) {
    console.log('[skip] eve-festival.jpg already exists');
    return { id: 'eve-festival', file: 'eve-festival.jpg', ok: true };
  }
  console.log('[img] Generating eve-festival.jpg with gemini-nano-banana-2.1...');
  const interaction = await aiBeta.interactions.create({
    model: 'gemini-nano-banana-2.1',
    input:
      'Japanese anime visual novel background art, wide 16:9 eye-level street perspective of a charming traditional Japanese riverside shopping street during warm golden-hour sunset right before a summer fireworks festival. Glowing warm red and white paper lanterns (chochin) strung across wooden eaves, lively festival stalls along the sides, warm amber and crimson sunset sky fading into deep twilight indigo at the top, soft bokeh lights, painterly Makoto Shinkai / Kyoto Animation style, NO text, NO characters in the foreground center (leave center clear for visual novel character portrait).',
    generation_config: {
      image_config: {
        aspect_ratio: '16:9',
      },
    },
    response_format: { type: 'image', mime_type: 'image/jpeg' },
    store: false,
  });
  const img = interaction.output_image;
  if (!img?.data) {
    throw new Error(`No output_image returned for eve-festival (status=${interaction.status})`);
  }
  fs.writeFileSync(outPath, Buffer.from(img.data, 'base64'));
  console.log(`[img] Saved eve-festival.jpg (${Math.round(fs.statSync(outPath).size / 1024)} KB, ${img.mime_type})`);
  return { id: 'eve-festival', file: 'eve-festival.jpg', ok: true };
}

const results = { voices: [], bg: null, errors: [] };

await Promise.all([
  generateEveBg()
    .then((r) => (results.bg = r))
    .catch((e) => {
      console.error('[img error]', e.message);
      results.errors.push({ id: 'eve-festival', error: e.message });
    }),
  ...VOICE_SPECS.map((v) =>
    generateVoice(v)
      .then((r) => results.voices.push(r))
      .catch((e) => {
        console.error(`[tts error ${v.id}]`, e.message);
        results.errors.push({ id: v.id, error: e.message });
      })
  ),
]);

console.log('=== GENERATION SUMMARY ===');
console.log(JSON.stringify(results, null, 2));
