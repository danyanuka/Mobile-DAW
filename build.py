#!/usr/bin/env python3
"""Bundle Beat Sketch into one self-contained index.html.

page.html is the shell; {{DSP}} and {{APP}} are replaced with src/dsp.js and
src/app.js. Nothing is minified, so the built file stays readable.
"""
import pathlib

root = pathlib.Path(__file__).resolve().parent
shell = (root / 'page.html').read_text()
dsp = (root / 'src' / 'dsp.js').read_text()
app = (root / 'src' / 'app.js').read_text()

if '{{DSP}}' not in shell or '{{APP}}' not in shell:
    raise SystemExit('page.html is missing the {{DSP}} / {{APP}} tokens')

out = shell.replace('{{DSP}}', dsp).replace('{{APP}}', app)
(root / 'index.html').write_text(out)

repo = root / 'repo'
if repo.is_dir():
    for name in ('index.html',):
        (repo / name).write_text(out)
    for name in ('app.js', 'dsp.js'):
        (repo / name).write_text((root / 'src' / name).read_text())
    for name in ('page.html', 'build.py', 'README.md'):
        src = root / name
        if src.exists():
            (repo / name).write_text(src.read_text())

print('built index.html: %d bytes' % len(out))
