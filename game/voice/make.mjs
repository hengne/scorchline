// Synthesises all lines with Doubao seed-tts-2.0. Existing files are kept: delete one to redo it.
// node voice/make.mjs [--only=zh/T0] [--dry]
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { LANGS, RADIO, RADIO_T, RADIO_CT, ANN } from '../src/lines.js';
const { tts } = await import(path.join(os.homedir(), 'devtools/scripts/volc-tts.mjs')), root = path.dirname(fileURLToPath(import.meta.url));
const zh = n => `zh_${n}_uranus_bigtts`, en = n => `en_${n}_uranus_bigtts`, fr = n => `fr_${n}_uranus_bigtts`;
// N announcer, T0/T1 terrorists, C0/C1 counter-terrorists. pitch in semitones.
export const CAST = {
  zh: { N: [zh('female_gaolengyujie')], T0: [zh('male_baqiqingshu')], T1: [zh('male_aojiaobazong')], C0: [zh('male_gaolengchenwen')], C1: [zh('female_zhishuaiyingzi')] },
  en: { N: [en('female_authoritative-british')], T0: [en('male_evil-guy-oxley')], T1: [en('male_deep-voice')], C0: [en('male_bruce')], C1: [en('female_jane')] },
  fr: { N: [fr('female_fr_bv078')], T0: [fr('male_usseau'), -2], T1: [fr('male_fr_m29'), -3], C0: [fr('male_fr_m29')], C1: [fr('female_fr_f47')] },
};
const TONE = { N: ['用冷静、果断、清晰的军事播报员语气', 'Speak as a calm, firm, clear military announcer', 'Parle comme une annonceuse militaire, calme, ferme et claire'], R: ['在枪战中用对讲机向队友急促有力地喊话', 'Shout urgently to your squad over the radio in the middle of a firefight', 'Crie avec urgence à ton équipe par radio, en plein combat'] };
const SLOW = /^zh\/(T[01]|C[01])_(smoke|he|go|nice)$|^zh\/C0_reload$|^en\/C0_he$|^fr\/T1_down$/; // very short shouts came out rushed: no 'urgent' hint, slower
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1], only = arg('only'), key = arg('key'), jobs = [];
for (const [li, l] of LANGS.entries()) for (const s of ['N', 'T0', 'T1', 'C0', 'C1']) { const set = s === 'N' ? ANN : { ...RADIO, ...(s[0] === 'T' ? RADIO_T : RADIO_CT) }; if (only && only !== `${l}/${s}` && only !== l) continue; for (const k in set) { if (key && k !== key) continue; const f = path.join(root, l, `${s}_${k}.mp3`); if (!fs.existsSync(f)) jobs.push({ f, l, s, k, text: set[k][li].replace(/\u00a0/g, ' '), tone: TONE[s === 'N' ? 'N' : 'R'][li] }); } }
console.log(jobs.length, 'lines to make,', jobs.reduce((n, j) => n + j.text.length, 0), 'characters'); if (process.argv.includes('--dry')) process.exit();
let words = 0, bad = 0, stop = false; const one = async j => { const [speaker, pitch] = CAST[j.l][j.s], additions = { explicit_language: { zh: 'zh-cn', en: 'en', fr: 'fr' }[j.l], ...(pitch ? { post_process: { pitch } } : {}) }; try { const slow = SLOW.test(`${j.l}/${j.s}_${j.k}`), r = await tts({ text: j.text, speaker, instruct: slow ? undefined : j.tone, additions, audio: slow ? { speech_rate: -15 } : {} }); fs.mkdirSync(path.dirname(j.f), { recursive: true }); fs.writeFileSync(j.f, r.audio); words += (r.usage && r.usage.text_words) || 0; } catch (e) { bad++; console.log('FAIL', j.l, j.s, j.k, e.message); if (/quota|auth|401|403|429/i.test(e.message) || bad > 6) stop = true; } };
await Promise.all([0, 1, 2].map(async () => { while (jobs.length && !stop) await one(jobs.shift()); })); console.log('done, billed words', words, 'failed', bad, stop ? 'STOPPED EARLY, left ' + jobs.length : ''); process.exit(bad ? 1 : 0);
