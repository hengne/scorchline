# Transcribes every clip locally (faster-whisper) and lists the ones that differ from the script.  ~/devtools/whisper/bin/python voice/check.py
import json, subprocess, sys, re, difflib, pathlib, unicodedata
from faster_whisper import WhisperModel
root = pathlib.Path(__file__).parent
L = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import * as l from '{root.parent}/src/lines.js'; console.log(JSON.stringify({{...l.ALL,...Object.fromEntries(Object.entries(l.ANN).map(([k,v])=>['N_'+k,v]))}}))"]))
m = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=12, download_root=str(pathlib.Path.home() / 'devtools/whisper/models'))
n = lambda s: re.sub(r'[\W_]+', '', unicodedata.normalize('NFKC', s).lower())
bad = 0; tot = 0
for i, l in enumerate(['zh', 'en', 'fr']):
    for f in sorted((root / l).glob('*.mp3')):
        s, k = f.stem.split('_', 1); want = L['N_' + k if s == 'N' else k][i]
        got = ' '.join(x.text for x in m.transcribe(str(f), language=l, beam_size=5, initial_prompt={'zh': '以下是普通话的句子。C4、A 点、B 点。', 'en': 'C4. A site, B site.', 'fr': 'Site A, site B.'}[l])[0]).strip()
        r = difflib.SequenceMatcher(None, n(want), n(got)).ratio(); tot += 1
        if r < .72: bad += 1; print(f'{r:.2f} {l}/{f.stem}: {want}  ->  {got}', flush=True)
print('checked', tot, 'differ', bad)
