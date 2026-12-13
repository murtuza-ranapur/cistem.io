# Builds the logo files in public/ from the cistem.dev mark: logo.svg, logo-on-dark.svg, favicon.svg, favicon.ico and
# apple-touch-icon.png. Run it after changing the mark:  python3 scripts/brand/logo.py  (needs rsvg-convert and ImageMagick).
# The same drawing is in src/ui/Logo.tsx, which the app itself uses; keep the two alike.
import subprocess, os, tempfile
PUB = os.path.join(os.path.dirname(__file__), '..', '..', 'public')

GRADS = '''<linearGradient id="{p}arcs" x1="96" y1="104" x2="416" y2="320" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3730A3"/><stop offset="45%" stop-color="#4F46E5"/><stop offset="100%" stop-color="#818CF8"/></linearGradient>
<linearGradient id="{p}moon" x1="175" y1="305" x2="325" y2="180" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#818CF8"/><stop offset="50%" stop-color="#A5B4FC"/><stop offset="100%" stop-color="#C7D2FE"/></linearGradient>
<linearGradient id="{p}dark" x1="98" y1="400" x2="220" y2="265" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0B0D24"/><stop offset="100%" stop-color="#15173D"/></linearGradient>
<linearGradient id="{p}light" x1="200" y1="265" x2="395" y2="400" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0F112E"/><stop offset="100%" stop-color="#25276B"/></linearGradient>
<linearGradient id="{p}mid" x1="250" y1="340" x2="310" y2="280" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#171A45"/><stop offset="100%" stop-color="#2B2D78"/></linearGradient>
<mask id="{p}cut"><rect x="0" y="0" width="512" height="512" fill="white"/><path d="M 98 400 L 200 265 L 263 348 L 311 285 L 398 400 Z" fill="black" stroke="black" stroke-width="24" stroke-linejoin="miter" stroke-miterlimit="10"/></mask>
<clipPath id="{p}faces"><polygon points="311,285 311,346 286,379 263,348"/><polygon points="200,265 302,400 256,400 200,326"/></clipPath>'''

def arcs(inner):                      # the inner radius of each crescent: (147, 127, 107) as drawn; smaller is bolder
    a, b, c = inner
    return (f'<path d="M 134.1 344.2 A 152 152 0 1 1 377.9 344.2 A {a} {a} 0 1 0 134.1 344.2 Z"/>'
            f'<path d="M 150.2 332.2 A 132 132 0 1 1 361.8 332.2 A {b} {b} 0 1 0 150.2 332.2 Z"/>'
            f'<path d="M 166.2 320.1 A 112 112 0 1 1 345.8 320.1 A {c} {c} 0 1 0 166.2 320.1 Z"/>')
DRAWN, BOLD = (147, 127, 107), (143, 123, 103)

def mark(p, inner=DRAWN):
    """The mark's shapes, each part classed so a stylesheet can recolour it."""
    return f'''<g class="lm-arcs" fill="url(#{p}arcs)">{arcs(inner)}</g>
<circle class="lm-moon" cx="256" cy="260" r="82" fill="url(#{p}moon)" mask="url(#{p}cut)"/>
<polygon class="lm-mid" points="311,285 311,346 286,379 263,348" fill="url(#{p}mid)"/>
<polygon class="lm-lit" points="311,285 398,400 344,400 311,346" fill="url(#{p}light)"/>
<polygon class="lm-crease" points="263,348 273,335 304,376 293,388" fill="#05061A" opacity="0.45" clip-path="url(#{p}faces)"/>
<polygon class="lm-shade" points="200,265 200,326 144,400 98,400" fill="url(#{p}dark)"/>
<polygon class="lm-lit" points="200,265 302,400 256,400 200,326" fill="url(#{p}light)"/>'''

# On a dark surface: the same mark in its lighter indigo, flat, so it never sinks into the background.
ON_DARK = '.lm-arcs{fill:#818CF8}.lm-moon{fill:#C7D2FE}.lm-lit{fill:#6366F1}.lm-shade{fill:#4F46E5}.lm-mid{fill:#4338CA}.lm-crease{fill:#0F112E;opacity:.35}'

def logo(dark=False, inner=DRAWN):
    style = f'<style>{ON_DARK}</style>' if dark else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="96 104 320 296" fill="none"><defs>{GRADS.format(p="c-")}</defs>{style}{mark("c-", inner)}</svg>\n'

# The favicon: the lighter mark on a rounded tile of the brand's deep dark, the same by day and at night.
TILE = '#0F112E'
def favicon(rx=112):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none"><defs>{GRADS.format(p="f-")}</defs><style>.tile{{fill:{TILE}}}{ON_DARK}</style><rect class="tile" width="512" height="512" rx="{rx}"/><g transform="translate(256 258) scale(1.28) translate(-256 -252)">{mark("f-", BOLD)}</g></svg>\n'
# iOS rounds the corners itself and wants no see-through: a square tile
def touch(): return favicon(0)

files = {'logo.svg': logo(), 'logo-on-dark.svg': logo(True), 'favicon.svg': favicon()}
for name, text in files.items(): open(os.path.join(PUB, name), 'w').write(text)
os.chdir(tempfile.mkdtemp())                                   # scratch files for the pictures made below
tmp = {'fav.svg': favicon(), 'touch.svg': touch()}
for name, text in tmp.items(): open(name, 'w').write(text)
run = lambda *a: subprocess.run(a, check=True)
run('rsvg-convert', '-w', '180', '-h', '180', 'touch.svg', '-o', os.path.join(PUB, 'apple-touch-icon.png'))
for s in (16, 32, 48): run('rsvg-convert', '-w', str(s), '-h', str(s), 'fav.svg', '-o', f'ico-{s}.png')
run('convert', 'ico-16.png', 'ico-32.png', 'ico-48.png', os.path.join(PUB, 'favicon.ico'))
print({n: os.path.getsize(os.path.join(PUB, n)) for n in ('logo.svg', 'logo-on-dark.svg', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png')})
