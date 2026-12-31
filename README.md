# Beat Sketch

Tap or beatbox a beat into your phone, get it back as an editable MIDI-style clip grid.

Live: https://danyanuka.github.io/Mobile-DAW/

## Files

- `page.html` - the shell. `{{DSP}}` and `{{APP}}` are the two placeholders.
- `src/dsp.js` - analysis: 12-band filterbank, flux, peak picking, per-hit features, k-means into lanes, tempo/beat estimate. Ported from the Dec 21 reference pipeline.
- `src/app.js` - the UI: record screen, take grid, lane controls, clip editor, playback, WAV/MIDI export.
- `build.py` - inlines `src/dsp.js` and `src/app.js` into `page.html` and writes `index.html` (plus mirrors into `repo/`).
- `index.html` - the built, self-contained page. This is what gets deployed.

## Build and deploy

    python3 build.py
    python3 -c "
    import json
    idx=open('index.html').read()
    d={'files':{'index.html':{'content':idx},'sandbox.config.json':{'content':json.dumps({'template':'static'})}}}
    open('/tmp/deploy.json','w').write(json.dumps(d))
    "
    curl -sS -X POST 'https://codesandbox.io/api/v1/sandboxes/define?json=1' \
      -H 'Content-Type: application/json' --data-binary @/tmp/deploy.json

The response carries a `sandbox_id`; the page is then at `https://<sandbox_id>.csb.app/`.
Every deploy is a new sandbox, so every build gets a new URL.

## Notes

- Recording needs the mic; the page must be opened over https (the csb.app URL is https).
- Hosted from this repo with GitHub Pages, main branch, repo root.
- `index.html` is self-contained, so the page also works opened straight from disk apart from the mic, which needs https.
