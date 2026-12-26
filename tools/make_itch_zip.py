# Builds the package for itch.io:  python3 tools/make_itch_zip.py   ->  dist/candle-crypt-run-itch-bNN.zip
# NN is the build number from data-build="NN" in index.html.
# In the zip, and only there, ALL_STAGES in js/game.js becomes false: players see the stages they have reached, without test buttons.
# The zip holds only what the game loads: index.html at its root, plus css/, js/ and fonts/,
# with relative paths. Never tests/, tools/, dist/, .git or CLAUDE.md.
# Optional:  --out PATH  to write the zip somewhere else (the tests use this).
import os, re, sys, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ['index.html']
DIRS = ['css', 'js', 'fonts']

def build_number():
    m = re.search(r'data-build="(\d+)"', open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read())
    if not m: sys.exit('No data-build="NN" in index.html')
    return m.group(1)

def entries():
    out = list(FILES)
    for d in DIRS:
        for base, subdirs, names in os.walk(os.path.join(ROOT, d)):
            subdirs[:] = sorted(x for x in subdirs if not x.startswith('.') and x != '__pycache__')
            for n in sorted(names):
                if n.startswith('.'): continue
                out.append(os.path.relpath(os.path.join(base, n), ROOT).replace(os.sep, '/'))
    return out

TEST = b"const ALL_STAGES = !/\\.github\\.io$/.test(location.hostname);"

def content(name):
    data = open(os.path.join(ROOT, name), 'rb').read()
    if name == 'js/game.js':
        if data.count(TEST) != 1: sys.exit('js/game.js: the ALL_STAGES line has changed, look at tools/make_itch_zip.py')
        data = data.replace(TEST, b'const ALL_STAGES = false;')
    return data

def main():
    out = os.path.join(ROOT, 'dist', f'candle-crypt-run-itch-b{build_number()}.zip')
    if '--out' in sys.argv: out = os.path.abspath(sys.argv[sys.argv.index('--out') + 1])
    os.makedirs(os.path.dirname(out), exist_ok=True)
    names = entries()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for n in names:
            info = zipfile.ZipInfo(n, date_time=(2026, 1, 1, 0, 0, 0))  # fixed date: same files, same zip
            info.compress_type = zipfile.ZIP_DEFLATED; info.external_attr = 0o644 << 16
            z.writestr(info, content(n))
    print(f'{out}  ({len(names)} files, {os.path.getsize(out) // 1024} KB)')

if __name__ == '__main__':
    main()
