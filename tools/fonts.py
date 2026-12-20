"""Builds the web fonts: two fixed widths of League Gothic, to match the wordmark. Latin only.
uv run --with fonttools --with brotli python tools/fonts.py LeagueGothic.ttf public/fonts
The source is github.com/google/fonts, ofl/leaguegothic (SIL Open Font License, see public/fonts/OFL.txt)."""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

TEXT = ''.join(map(chr, range(0x20, 0x7F))) + '\u00a0©·×éèêëàâäçîïôöûüñÉÀÇ–—‘’“”…€'
SAMPLE = 'the founder of an ai company builds systems for businesses in oman and the gulf '      # for the average letter width
TITLE_WIDTH, LABEL_WIDTH = 80, 100
ARIAL_AVERAGE = 0.478


def save(font: TTFont, target: Path) -> None:
    options = subset.Options(flavor='woff2', layout_features=['kern', 'liga', 'mark', 'mkmk', 'ccmp', 'locl', 'tnum'], hinting=False)
    cutter = subset.Subsetter(options)
    cutter.populate(text=TEXT)
    cutter.subset(font)
    font.flavor = 'woff2'
    font.save(target)
    units, glyphs, widths = font['head'].unitsPerEm, font.getBestCmap(), font['hmtx']
    average = sum(widths[glyphs[ord(letter)]][0] for letter in SAMPLE) / len(SAMPLE) / units
    adjust, hhea = average / ARIAL_AVERAGE, font['hhea']
    print(f'{target.name}: {target.stat().st_size / 1024:.1f} KB, fallback size-adjust {adjust:.1%}, ascent {hhea.ascent / units / adjust:.1%}, descent {-hhea.descent / units / adjust:.1%}; own ascent {hhea.ascent / units:.3f} descent {-hhea.descent / units:.3f}')


league, out = sys.argv[1], Path(sys.argv[2])
save(instantiateVariableFont(TTFont(league), {'wdth': TITLE_WIDTH}), out / 'sign.woff2')
save(instantiateVariableFont(TTFont(league), {'wdth': LABEL_WIDTH}), out / 'label.woff2')
