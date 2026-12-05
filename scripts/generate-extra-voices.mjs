import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

function loadApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const envPath = path.resolve('.env');
  const raw = fs.readFileSync(envPath, 'utf8');
  const m = raw.match(/^\s*GEMINI_API_KEY\s*=\s*(.+)\s*$/m);
  if (!m) throw new Error('GEMINI_API_KEY not found');
  return m[1].trim().replace(/^["']|["']$/g, '');
}

const aiBeta = new GoogleGenAI({ apiKey: loadApiKey(), httpOptions: { apiVersion: 'v1beta' } });
const AUDIO_DIR = path.resolve('src/web/assets/audio');
fs.mkdirSync(AUDIO_DIR, { recursive: true });

const EXTRA_VOICES = [
  {
    id: 'voice-minami-s',
    voice: 'Kore',
    style: 'joyful, radiant, excited young Japanese female TV reporter celebrating a grand success in natural Japanese',
    text: '大成功です！あなたの6ヶ月が、月渡川の夏を全国に届けてくれました！',
  },
  {
    id: 'voice-complainer',
    voice: 'Charon',
    style: 'grumpy, loud, slightly tsundere middle-aged Japanese neighborhood uncle complaining gruffly then grudgingly encouraging in natural Japanese',
    text: 'ほーら見ろ！俺たちの商店街に花火大会なんて贅沢すぎるんだ！……ま、悔しかったら来年はもうちっとマシな玉を見せてみろよな！',
  },
  {
    id: 'voice-factory-short',
    voice: 'Charon',
    style: 'warm, hearty Japanese workshop boss greeting energetically in natural Japanese',
    text: 'おう、よくやったな！',
  },
  {
    id: 'voice-gensan-short',
    voice: 'Alnilam',
    style: 'calm, seasoned veteran Japanese craftsman nodding approvingly in natural Japanese',
    text: 'ふむ、いい度胸だ。',
  },
  {
    id: 'voice-youth-short',
    voice: 'Fenrir',
    style: 'cheerful, energetic young Japanese shopkeeper speaking warmly in natural Japanese',
    text: 'おつかれさま！いい感じだよ！',
  },
];

await Promise.all(
  EXTRA_VOICES.map(async (spec) => {
    const outPath = path.join(AUDIO_DIR, `${spec.id}.wav`);
    if (fs.existsSync(outPath)) {
      console.log(`[skip] ${spec.id}.wav`);
      return;
    }
    console.log(`[tts] Generating ${spec.id}...`);
    const interaction = await aiBeta.interactions.create({
      model: 'gemini-3.8-flash-tts',
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text: spec.text,
              annotations: [{ type: 'speech_metadata', style: spec.style }],
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: spec.voice }] },
      store: false,
    });
    if (!interaction.output_audio?.data) {
      throw new Error(`No audio for ${spec.id}`);
    }
    fs.writeFileSync(outPath, Buffer.from(interaction.output_audio.data, 'base64'));
    console.log(`[tts] Saved ${spec.id}.wav (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
  })
);
console.log('EXTRA_VOICES_DONE');
