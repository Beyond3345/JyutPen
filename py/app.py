"""Bridge between the JyutPen UI and xjyutping.

The UI passes a lesson as JSON and gets JSON back (render, candidates, check,
clean, migrate) or the LaTeX source of the vocabulary list (make_tex).
Corrections are applied on top of xjyutping's segmentation and never change
it: a spot correction replaces the reading at one place of one line. Lessons
saved before 2.0.0 hold word corrections, which covered every occurrence of the
word on segment boundaries; localize and clean turn them into spots.
"""
import bisect
import datetime
import functools
import itertools
import json
import os
import re
import secrets
import unicodedata
from pathlib import Path

import xjyutping
from xjyutping import Jyutping

SYL = re.compile(r'[a-z]+[1-6]\Z')  # not $, which lets a newline follow
SENTENCE_PUNCT = set('，。！？；：…,.!?;:')
PARENS = re.compile(r'（[^）]*）|\([^)]*\)')
INVISIBLE = dict.fromkeys(map(ord, '\u200b\u200c\u200d\ufeff\r'), None)
INVISIBLE[0xa0] = ' '

_j = Jyutping()


def _is_cjk(ch, reading):
    """The test of xjyutping.sty (L2343-2359): a character with data, or in the
    CJK ideograph ranges, takes one syllable in \\xjyutping{..}{..}."""
    cp = ord(ch)
    return (reading is not None or 0x3400 <= cp <= 0x4DBF or 0x4E00 <= cp <= 0x9FFF
            or 0xF900 <= cp <= 0xFAFF or 0x20000 <= cp <= 0x3FFFF)


def _lines(text):
    return [line.translate(INVISIBLE).strip() for line in text.split('\n')]


@functools.cache
def _known_syllables(lazy=False):
    data = Path(xjyutping.DATA_DIR)
    known = {s for name in ('chars.tsv', 'words.tsv')
             for s in re.findall(r'\b[a-z]+[1-6]\b', (data / name).read_text(encoding='utf8'))}
    return known | {xjyutping._lazy(s, lazy) for s in known} if lazy else known


# the fonts the teacher chooses from (py/fonts.json): a Chinese font for the
# characters and a Jyutping font for the readings; Latin text of the lines is
# set in Latin Modern, the document font. A character the Chinese font lacks is
# printed in the first of the other bundled Chinese fonts, in the order of the
# file, that has it. Fonts marked "system" are commercial fonts the teacher
# installs; the app reports which code points they have (set_glyphs) and copies
# them next to the lesson to compile it, and they are never fallbacks.
FONTS = {f['id']: f for f in json.loads(Path(__file__).with_name('fonts.json').read_text(encoding='utf8'))}
DEFAULT_FONTS = {f"{f['kind']}Font": f['id'] for f in FONTS.values() if f.get('default')}
LATIN = next(f['id'] for f in FONTS.values() if f.get('texlive'))
# The code points xeCJK 3.9 sets in the Chinese font (its classes CJK,
# FullLeft, FullRight and HangulJamo, with the CJK class of PREAMBLE), read
# from \XeTeXcharclass; everything else is set in the Latin font.
CJK_FONT_RANGES = [tuple(int(x, 16) for x in r.split('-')) for r in """
    B7-B7 2EA-2EB 1100-11FF 2013-2014 2018-2019 201C-201D 2025-2027 2E3A-2E3A 2E80-2FDF
    2FF0-3029 3030-3098 309B-A4CF A960-A97F AC00-D7FF F900-FAFF FE10-FE1F FE30-FE50 FE52-FE52
    FE54-FE57 FE59-FE5E FE69-FE6A FF00-FFEF 16FE0-18D7F 1AFF0-1B2FF 1F200-1F2FF 20000-2A6DF
    2A700-2EE5F 2F800-2FA1F 30000-323AF""".split()]
# combining marks of xeCJK's class CM, set in the Chinese font without fallback
CJK_MARKS = [(0x302A, 0x302F), (0x3099, 0x309A)]


def _in(ranges, ch):
    cp = ord(ch)
    k = bisect.bisect_left(ranges, cp, key=lambda g: g[1])
    return k < len(ranges) and ranges[k][0] <= cp


SYSTEM_GLYPHS = {}


def set_glyphs(font, ranges_json):
    """The code point ranges of an installed font, as the app found them."""
    SYSTEM_GLYPHS[font] = [tuple(r) for r in json.loads(ranges_json)]


def _glyph_ranges(font):
    """The code point ranges font can print; none for an installed font the app
    has not found."""
    return SYSTEM_GLYPHS.get(font, []) if FONTS[font].get('system') else _bundled_ranges(font)


@functools.cache
def _bundled_ranges(font):
    """The code point ranges of a bundled font, from glyphs/<id>.txt (scripts/glyphs.py)."""
    ranges = []
    for row in Path(__file__).with_name('glyphs').joinpath(f'{font}.txt').read_text().split():
        lo, _, hi = row.partition('-')
        ranges.append((int(lo, 16), int(hi or lo, 16)))
    return ranges


def _fonts(lesson):
    return {k: lesson[k] if isinstance(lesson.get(k), str) and lesson[k] in FONTS
            and FONTS[lesson[k]]['kind'] == FONTS[v]['kind'] else v for k, v in DEFAULT_FONTS.items()}


def _fallbacks(fonts):
    return [f for f, v in FONTS.items() if v['kind'] == 'chinese' and not v.get('system') and f != fonts['chineseFont']]


def _lacking(ch, fonts, jyutping=False):
    """For a character the chosen font has no glyph for: that font and the font
    that prints it instead (None: it prints as a blank); None if nothing lacks
    it. In the Jyutping column (jyutping=True) Latin text is in the Jyutping font."""
    # spaces, controls (escape() makes them spaces), format characters and
    # variation selectors need no glyph of their own
    if ch.isspace() or unicodedata.category(ch) in ('Cc', 'Cf', 'Cs') or 0xFE00 <= ord(ch) <= 0xFE0F \
            or 0xE0100 <= ord(ch) <= 0xE01EF:
        return None
    if _in(CJK_MARKS, ch):
        font, others = fonts['chineseFont'], []
    elif _in(CJK_FONT_RANGES, ch):
        font, others = fonts['chineseFont'], _fallbacks(fonts)
    else:  # xeCJK falls back for Chinese text only
        font, others = fonts['jyutpingFont'] if jyutping else LATIN, []
    if _in(_glyph_ranges(font), ch):
        return None
    return font, next((f for f in others if _in(_glyph_ranges(f), ch)), None)


# the reading settings with their choices, the first the default: the script of
# the text and the lazy sounds (xjyutping's script= and lazy=)
READING = {'script': ('auto', 'traditional', 'simplified'), 'lazy': ('off', 'on', 'all')}
LAZY = {'off': False, 'on': True, 'all': 'all'}


def _reading(lesson):
    return {k: lesson[k] if lesson.get(k) in v else v[0] for k, v in READING.items()}


def _scripts(lines, script):
    """The script of each line. The lines are read one at a time, so 'auto' is
    decided here as xjyutping decides it for one text: per paragraph (lines
    between blank lines), else by the whole text, else traditional."""
    if script != 'auto':
        return [script] * len(lines)
    whole = _j.detect_script('\n'.join(lines)) or 'traditional'
    out, start = [], 0
    for k, line in enumerate(lines + ['']):
        if not line:
            out += [_j.detect_script(''.join(lines[start:k])) or whole] * (k - start) + [whole]
            start = k + 1
    return out[:len(lines)]


@functools.lru_cache(maxsize=4096)
def _analyse(line, script, lazy):
    """The readings and segments of a line, kept so that a keystroke reads only
    the line it changed; do not modify them."""
    return _j.annotate(line, lazy=lazy, script=script), _j.segment(line, lazy=lazy, script=script)


def _read_line(line, words, spots, script='traditional', lazy=False):
    """Per code point of one line: the automatic reading and its segment, then
    the word and spot corrections of the lesson (spot > word > automatic).  A
    spot is a correction at one place of one line, also inside a word; the app
    saves every correction as spots since 2.0.0, so that a word corrected in
    one place keeps its reading elsewhere.  'words' are the lesson-wide word
    corrections of lessons saved before that."""
    ann, segs = _analyse(line, script, lazy)
    positions = [i for i, (_, r) in enumerate(ann) if r is not None]
    seg_pos, seg_of, k = [], {}, 0
    for n, s in enumerate(segs):
        ps = positions[k:k + len(s.text)]
        k += len(s.text)
        seg_pos.append(ps)
        for p in ps:
            seg_of[p] = n
    items = []
    for i, (c, r) in enumerate(ann):
        n = seg_of.get(i)
        items.append({'c': c, 'a': r, 'r': r, 'type': segs[n].type if n is not None else None,
                      'seg': n, 'src': 'auto' if r else None, 'cjk': _is_cjk(c, r), 'key': None,
                      'at': None})

    def joined(n):
        # a word of the data written without spaces; one that skips a space
        # (銀 行) is corrected character by character, as the UI offers it
        ps = seg_pos[n]
        return len(ps) > 1 and ps[-1] - ps[0] == len(ps) - 1

    def edge(p, k):
        # p starts (k=0) or ends (k=-1) its word, or is in no joined word
        n = items[p]['seg']
        return n is None or not joined(n) or seg_pos[n][k] == p

    taken = set()
    for key in sorted(words, key=len, reverse=True):
        syls = words[key].split()
        at = line.find(key)
        while at != -1:
            span = range(at, at + len(key))
            if (all(items[p]['cjk'] for p in span) and edge(at, 0) and edge(span[-1], -1)
                    and not taken.intersection(span)):
                for p, s in zip(span, syls):
                    items[p].update(r=s, src='word', key=key, at=at)
                taken.update(span)
            at = line.find(key, at + 1)
    for idx, syl in spots.items():
        p = int(idx)
        if p < len(items) and items[p]['cjk']:
            items[p].update(r=syl, src='spot', key=None, at=None)
    return items, seg_pos


def _auto_kind(line, items, seg_pos):
    hidden = {p for m in PARENS.finditer(line) for p in range(m.start(), m.end())}
    shown = [it for p, it in enumerate(items) if p not in hidden]
    cjk = [it for it in shown if it['cjk']]
    others = [it['c'] for it in shown if not it['cjk']]
    if len(cjk) == 1 and all(c.isspace() or unicodedata.category(c).startswith('P') for c in others):
        return 'char'
    if not SENTENCE_PUNCT.intersection(others):
        segments = {it['seg'] for it in cjk}
        if len(cjk) <= 4 or (len(segments) == 1 and None not in segments):
            return 'word'
    return 'sentence'


def _rows(lesson):
    """Every line of the lesson with its items, segments and kinds, and per
    item the chosen font that lacks it ('nofont') with the font that prints it
    instead ('printedIn', None for a blank); a line without Chinese characters
    is not printed, so it lacks nothing."""
    words, spots, kinds = lesson.get('words', {}), lesson.get('spots', {}), lesson.get('kinds', {})
    fonts = _fonts(lesson)
    lacking = functools.cache(lambda ch, jyutping=False: _lacking(ch, fonts, jyutping))
    reading = _reading(lesson)
    lines = _lines(lesson.get('text', ''))
    rows, seen = [], set()
    for line, script in zip(lines, _scripts(lines, reading['script'])):
        items, seg_pos = _read_line(line, words, spots.get(line, {}), script, LAZY[reading['lazy']])
        has_cjk = any(it['cjk'] for it in items)
        auto = _auto_kind(line, items, seg_pos) if has_cjk else None
        kind = kinds.get(line, auto) if has_cjk else None
        for it in items:
            # the tables also write the line's other characters in the Jyutping column
            lack = has_cjk and (lacking(it['c']) or kind != 'sentence' and not it['cjk']
                                and lacking(JYUTPING_PUNCT.get(it['c'], it['c'])[0], True))
            it['nofont'], it['printedIn'] = lack or (None, None)
        rows.append({'line': line, 'items': items, 'segs': seg_pos, 'cjk': has_cjk,
                     'auto': auto, 'kind': kind, 'duplicate': has_cjk and line in seen})
        if has_cjk:
            seen.add(line)
    return rows


def versions():
    """Versions recorded with each correction; versions.json is written by
    scripts/vendor.mjs (the xjyutping-tex version of the bundled .sty)."""
    found = {'xjyutping_py': xjyutping.__version__}
    path = Path(__file__).with_name('versions.json')
    if path.exists():
        found.update(json.loads(path.read_text(encoding='utf8')))
    return json.dumps(found)


def render(lesson_json):
    return json.dumps(_rows(json.loads(lesson_json)), ensure_ascii=False)


def candidates(lesson_json, row, i):
    """Readings to offer for character i of a row: those the teacher already
    gave this character in the lesson, the reading in context, then all."""
    lesson = json.loads(lesson_json)
    rows = _rows(lesson)
    it = rows[row]['items'][i]
    ch = it['c']
    given = [x['r'] for r in rows for x in r['items'] if x['c'] == ch and x['src'] in ('word', 'spot')]
    found = given + [it['a'] or ''] + _j.get_jyutpings(ch, '', n=20, lazy=LAZY[_reading(lesson)['lazy']])
    return json.dumps({'given': list(dict.fromkeys(given)), 'auto': it['a'],
                       'all': list(dict.fromkeys(s for s in found if SYL.match(s)))}, ensure_ascii=False)


def check(s, lazy='off'):
    """A typed syllable; with lazy sounds on, their forms (o5 for ngo5) are known too."""
    s = unicodedata.normalize('NFKC', s).strip().lower()  # full-width letters of a Chinese input method
    return json.dumps({'value': s, 'valid': bool(SYL.match(s)), 'known': s in _known_syllables(LAZY.get(lazy, False))})


def _localize(lesson):
    """Turn the lesson-wide word corrections of lessons saved before 2.0.0 into
    corrections at each place where they apply, so that a later change at one
    place leaves the others alone. The readings stay as they were."""
    if not lesson.get('words'):
        return lesson
    spots = lesson.setdefault('spots', {})
    for row in _rows(lesson):
        for p, it in enumerate(row['items']):
            if it['src'] == 'word' and it['r'] != it['a']:
                spots.setdefault(row['line'], {})[str(p)] = it['r']
    lesson['words'] = {}
    return lesson


def localize(lesson_json):
    return json.dumps(_localize(json.loads(lesson_json)), ensure_ascii=False)


# The format of the lesson files. In 2 (JyutPen 2.0.0, which still wrote 1) every
# correction is a spot; the word corrections of 1 are turned into spots.
FORMAT = 2


def clean(lesson_json):
    """A lesson read from a file, keeping only well-formed corrections; {'newer':
    True} for a format this version does not know, of which Save would lose parts."""
    lesson = json.loads(lesson_json.removeprefix('\ufeff'))
    if not isinstance(lesson, dict):
        raise ValueError('not a lesson')
    if isinstance(lesson.get('format'), (int, float)) and lesson['format'] > FORMAT:
        return json.dumps({'newer': True})
    part = lambda name: lesson.get(name) if isinstance(lesson.get(name), dict) else {}
    dropped = []
    words = {}
    for key, value in part('words').items():
        syls = str(value).split()
        if len(key) >= 2 and len(syls) == len(key) and all(SYL.match(s) for s in syls):
            words[key] = ' '.join(syls)
        else:
            dropped.append(key)
    spots = {}
    for line, marks in part('spots').items():
        if not isinstance(marks, dict):
            dropped.append(line)
            continue
        good = {}
        for i, syl in marks.items():
            if str(i).isascii() and str(i).isdigit() and isinstance(syl, str) and SYL.match(syl):
                good[str(int(i))] = syl
            else:
                dropped.append(f'{line} ({i})')
        if good:
            spots[line] = good
    kinds = {k: v for k, v in part('kinds').items() if v in ('char', 'word', 'sentence')}
    lesson.update(format=FORMAT, words=words, spots=spots, kinds=kinds, audience=_audience(lesson),
                  toneChart=lesson.get('toneChart') is True, **_options(lesson), **_fonts(lesson),
                  **_reading(lesson))
    for field in ('title', 'author', 'date', 'text'):
        lesson[field] = str(lesson.get(field) or '')
    return json.dumps({'lesson': _localize(lesson), 'dropped': dropped}, ensure_ascii=False)


def migrate(lesson_json, old_text, before_caret=None):
    """Carry the spots and kinds of edited lines over to the new text. An edit
    replaces one stretch of the text, over any number of lines: the characters
    before and after it keep their corrections, on whatever line they are now,
    and those of the characters it replaced are dropped (counted in 'lost'). A
    line removed whole keeps its entry until the lesson is saved, so that it
    has its corrections again when it is pasted elsewhere or undone.
    before_caret, the new text up to the caret, tells which of several equal
    characters was typed or deleted (行 before or after the 行 of 行人)."""
    lesson = json.loads(lesson_json)
    old, new = _lines(old_text), _lines(lesson.get('text', ''))
    a, b = '\n'.join(old), '\n'.join(new)
    pre = len(os.path.commonprefix([a, b]))
    suf = len(os.path.commonprefix([a[::-1], b[::-1]]))
    starts = list(itertools.accumulate((len(line) + 1 for line in new), initial=0))
    shorter = min(len(a), len(b))
    if pre + suf > shorter:
        # the edit fits at several places: the one that ends at the caret, else the last
        if before_caret is not None:
            head = _lines(before_caret + '|')   # the mark keeps the spaces before the caret
            k = len(head) - 1
            caret = starts[k] + min(len(head[k]) - 1, len(new[k]))
            pre = max(shorter - suf, min(caret - (len(b) - shorter), pre))
        suf = shorter - pre
    before, gone = set(old), set(old) - set(new)

    def place(p):
        # the new line and position of character p of the old text, None if it was
        # replaced; a line of the old text keeps its own corrections
        if pre <= p < len(a) - suf:
            return None
        q = p if p < pre else p + len(b) - len(a)
        k = bisect.bisect_right(starts, q) - 1
        return (new[k], q - starts[k]) if new[k] not in before else None

    spots, kinds = lesson.setdefault('spots', {}), lesson.setdefault('kinds', {})
    new_spots, new_kinds, moves, moved, start = {}, {}, [], set(), 0
    for line in old:
        if line in spots or line in kinds:
            to = [place(start + i) for i in range(len(line))]
            for t in filter(None, to):
                moved.add(line)
                if line in kinds:
                    new_kinds.setdefault(t[0], kinds[line])
            for i, s in spots.get(line, {}).items():
                t = to[int(i)] if int(i) < len(to) else None
                if t:
                    new_spots.setdefault(t[0], {})[str(t[1])] = s
                    # beside an identical line that stays, the correction is copied, not moved
                    if line in gone:
                        moves.append([line, int(i), *t])
        start += len(line) + 1
    kept = {(line, i) for line, i, *_ in moves}
    lost = sum((line, int(i)) not in kept for line in gone for i in spots.get(line, ()))
    for line in gone & moved:
        spots.pop(line, None)
        kinds.pop(line, None)
    spots.update(new_spots)
    kinds.update(new_kinds)
    return json.dumps({'lesson': lesson, 'lost': lost, 'moves': moves}, ensure_ascii=False)


# --- LaTeX -----------------------------------------------------------------

TEX_ESCAPE = {'\\': r'\textbackslash{}', '{': r'\{', '}': r'\}', '&': r'\&', '%': r'\%',
              '$': r'\$', '#': r'\#', '_': r'\_', '~': r'\textasciitilde{}',
              '^': r'\textasciicircum{}', '-': '-{}', '`': r'\textasciigrave{}',
              "'": r'\textquotesingle{}', '"': r'\textquotedbl{}'}
# punctuation of the line as it appears in the plain Jyutping column
JYUTPING_PUNCT = {'，': ',', '。': '.', '！': '!', '？': '?', '；': ';', '：': ':', '、': ',',
                  '（': '(', '）': ')', '「': '"', '」': '"', '『': '"', '』': '"', '　': ' ',
                  '…': '...', '～': '~'}
CLOSING = set(',.!?;:)"')
OPENING = set('（「『(')

# the fixed text of the PDF for the students' language: English, Mandarin or
# Cantonese (whose blank column is for their own notes)
CHINESE = {'sections': {'char': '單字', 'word': '詞彙', 'sentence': '句子'},
           'first': {'char': '字', 'word': '詞彙'},
           'jyutping': '粵拼', 'tones': '聲調', 'high': '高', 'low': '低'}
TEXT = {
    'en': {'sections': {'char': 'Characters', 'word': 'Vocabulary', 'sentence': 'Sentences'},
           'first': {'char': 'Character', 'word': 'Word'},
           'jyutping': 'Jyutping', 'blank': 'English', 'tones': 'The six tones',
           'high': 'High', 'low': 'Low'},
    'zh': {**CHINESE, 'blank': '普通話'},
    'yue': {**CHINESE, 'blank': '筆記'},
}

# The six tones of the chart, after the chart the user supplied: the pitch levels
# (5 high to 1 low) at the start and end of the arrow, where the arrow starts and
# ends across the chart (cm), its colour, where the Chinese and the two-line
# English label go with their alignment on that point, and the names.
TONES = [
    (5, 5, 1.7, 4.1, (229, 72, 77), (2.9, 4.8, 'b'), (2.9, 4.75, 'b'), '陰平', 'High level'),
    (3, 5, 4.4, 6.0, (64, 182, 208), (5.3, 4.1, 'r'), (4.9, 4.1, 'r'), '陰上', 'High rising'),
    (3, 3, 6.3, 8.7, (176, 76, 222), (7.5, 2.8, 'b'), (7.5, 2.75, 'b'), '陰去', 'Mid level'),
    (2, 1, 8.9, 11.0, (238, 140, 52), (9.7, 1.0, 'r'), (10.0, 0.45, 't'), '陽平', 'Low falling'),
    (1, 3, 11.3, 12.9, (72, 178, 92), (12.2, 2.1, 'r'), (11.85, 2.1, 'r'), '陽上', 'Low rising'),
    (2, 2, 13.1, 15.3, (52, 120, 230), (14.2, 1.8, 'b'), (14.2, 1.75, 'b'), '陽去', 'Low level'),
]


def _level(n):
    """The height (cm) of pitch level n in the chart."""
    return 0.6 + (n - 1) * 1.0


def _tone_chart(text, english):
    """The \\tonechart macro: five dotted pitch levels and the six tones as
    coloured arrows, drawn in picture mode (pict2e and color only)."""
    out = [r'\newcommand\tonechart{{\centering\setlength{\unitlength}{1cm}\setlength{\fboxsep}{1.5pt}%',
           r'\begin{picture}(15.6,6.1)(0,-0.45)', r'\color[gray]{0.45}']
    for n in range(1, 6):
        y = _level(n)
        out.append(rf'\multiput(0.9,{y:.2f})(0.2,0){{73}}{{\circle*{{0.045}}}}')
        out.append(rf'\put(0.35,{y:.2f}){{\makebox(0,0){{\small {n}}}}}')
    out.append(rf'\put(0.35,{_level(5) + 0.6:.2f}){{\makebox(0,0){{\small {text["high"]}}}}}')
    out.append(rf'\put(0.35,{_level(1) - 0.6:.2f}){{\makebox(0,0){{\small {text["low"]}}}}}')
    out.append(r'\linethickness{1.6pt}')
    for k, (a, b, x1, x2, rgb, zh, en, name, gloss) in enumerate(TONES, 1):
        y1, y2 = _level(a), _level(b)
        colour = r'\color[RGB]{%d,%d,%d}' % rgb
        # pict2e takes any integer slope; the length is the horizontal extent
        out.append(rf'{{{colour}\put({x1:.2f},{y1:.2f}){{\vector({round((x2 - x1) * 100)},'
                   rf'{round((y2 - y1) * 100)}){{{x2 - x1:.2f}}}}}}}')
        lx, ly, align = en if english else zh
        label = (rf'\shortstack{{Tone {k} ({name})\\{gloss}}}' if english else f'{k} {name}')
        # on white, so that the dotted lines do not run through the text
        out.append(rf'\put({lx:.2f},{ly:.2f}){{\makebox(0,0)[{align}]'
                   rf'{{\colorbox{{white}}{{\color[gray]{{0.2}}\small {label}}}}}}}')
    out += [r'\end{picture}\par}}', '']
    return '\n'.join(out)


# per table (sentences have none): the alignment and size of the characters,
# and the widths of the three columns (characters, plain Jyutping, blank) within the 14.7 cm available
COLUMNS = {'char': (r'\centering', r'\Large', '2.6cm', '3.2cm', '8.8cm'),
           'word': (r'\centering', r'\Large', '4.6cm', '4.4cm', '5.6cm')}

PREAMBLE = r"""\documentclass[a4paper,11pt]{article}
\usepackage[margin=2.5cm]{geometry}
\usepackage[AutoFallBack=true]{xeCJK}
% xeCJK 3.9 stops its CJK class at U+3134F; the data has characters up to U+323AF
\xeCJKDeclareCharClass{CJK}{"2EBF0 -> "2EE5F, "31350 -> "323AF}
% the chosen fonts; a character the Chinese font lacks comes from the first of
% the other Chinese fonts that has it (each is loaded only when first needed)
\setCJKmainfont{CHINESE}
\setCJKfallbackfamilyfont{\CJKrmdefault}{FALLBACK}
JYUTPING
\usepackage{parskip}
\usepackage{setspace}
\usepackage{array}
\usepackage{longtable}
\usepackage{etoolbox}
% longtable ends its pages (in two places) with glue that shrinks without limit, so TeX
% says nothing of a row taller than the page. Shrinking only by the depth that a page may
% have below its last line, the log has the "Overfull \vbox" that the app looks for.
\makeatletter
\@tfor\next:=12\do{\patchcmd\LT@output{\copy\LT@foot\vss}{\copy\LT@foot\vskip\z@\@minus\maxdepth}{}{\errmessage{longtable has changed}}}
\makeatother
\usepackage{xjyutping}
\setstretch{1.5}
\pagestyle{plain}
\tracinglostchars=1
\renewcommand\arraystretch{1.6}
% a sentence with its lines stays on one page, unless it is longer than a page
\newenvironment{sentence}
  {\par\setbox0=\vbox\bgroup\setlength\parindent{0pt}\setlength\parskip{0pt}\raggedright}
  {\par\egroup\ifdim\dimexpr\ht0+\dp0\relax>\textheight\unvbox0 \else\noindent\box0 \fi\par\vspace{6mm}}
"""
# Evenly spaced: every character as wide as the widest Jyutping of the lesson,
# as xjyutping's width=auto does for a block, which \xjyutping{..}{..} lacks.
# It is measured with the package's own ruby, so fancy marks count, at \Large,
# the size of every entry.
EVEN = r"""\ExplSyntaxOn
\AtBeginDocument
  {
    \group_begin:
      \Large
      \dim_gzero:N \g_tmpa_dim
      \clist_map_inline:nn { SYLLABLES }
        {
          \__xjyutping_ruby:nn {#1} { s }
          \dim_gset:Nn \g_tmpa_dim { \dim_max:nn { \g_tmpa_dim } { \box_wd:N \l__xjyutping_ruby_box } }
        }
    \group_end:
    \exp_args:Ne \xjyutpingsetup { width = \dim_use:N \g_tmpa_dim }
  }
\ExplSyntaxOff
"""
# loaded only for the tone chart, so the bundle needs them only then
CHART_PACKAGES = r"""\usepackage{pict2e}
\usepackage{color}
"""


# the options of the PDF with their defaults, for lessons saved without them
OPTIONS = {'evenSpacing': True, 'fancy': True, 'separatePages': False}


def _audience(lesson):
    return lesson['audience'] if isinstance(lesson.get('audience'), str) and lesson['audience'] in TEXT else 'en'


def _options(lesson):
    return {k: lesson[k] if isinstance(lesson.get(k), bool) else v for k, v in OPTIONS.items()}


def escape(s):
    # control characters (a pasted soft line break is \x0b) stop XeTeX; they
    # become spaces, which take no syllable
    out = ''.join(TEX_ESCAPE.get(c, ' ' if unicodedata.category(c) == 'Cc' else c) for c in s)
    # << >> ,, are ligatures of the tex-text mapping (« » „)
    return re.sub(r'([<>,])(?=\1)', r'\1{}', out)


def _date(lesson):
    if lesson.get('date'):
        return lesson['date']
    d = datetime.date.today()
    if _audience(lesson) != 'en':
        return f'{d.year}年{d.month}月{d.day}日'
    return f'{d.day} {d:%B} {d.year}'


def _jyutping_cell(items):
    out, prev = '', None
    for it in items:
        if it['cjk']:
            tok, kind = it['r'], 'syl'
        else:
            tok = JYUTPING_PUNCT.get(it['c'], it['c'])
            kind = ('open' if it['c'] in OPENING else 'space' if tok.isspace()
                    else 'latin' if tok.isalnum() else 'punct')
        if (kind in ('syl', 'latin') and (prev in ('syl', 'latin') and 'syl' in (kind, prev)
                                          or out[-1:] in CLOSING and prev != 'open')) \
                or (kind == 'open' and out and not out.endswith(' ')):
            out += ' '
        out += tok
        prev = kind
    return ' '.join(out.split())


def _sentence(row, text, audience):
    """A sentence with its Jyutping above the characters and, under it, lines
    for the students' translation or notes: one line per 15 characters, at most
    three. Each sentence stays on one page if it fits on one."""
    syls = ' '.join(it['r'] for it in row['items'] if it['cjk'])
    lines = min(3, 1 + sum(it['cjk'] for it in row['items']) // 15)
    label = text['blank'] + (':' if audience == 'en' else '：')
    return '\n'.join(
        [r'\begin{sentence}',
         rf'{{\Large\xjyutping{{{escape(row["line"])}}}{{{syls}}}\par}}',
         rf'\vspace{{3mm}}\noindent{{\small {label}}}\enspace\hrulefill\par']
        + [r'\vspace{5mm}\noindent\hrulefill\par'] * (lines - 1)
        + [r'\end{sentence}', ''])


def make_tex(lesson_json):
    lesson = json.loads(lesson_json)
    audience = _audience(lesson)
    text = TEXT[audience]
    chart = lesson.get('toneChart') is True
    opts = _options(lesson)
    groups = {'char': [], 'word': [], 'sentence': []}
    fonts = _fonts(lesson)
    missing = []
    for n, row in enumerate(_rows(lesson), 1):
        if not row['cjk'] or row['duplicate']:
            continue
        for it in row['items']:
            if it['cjk'] and not (it['r'] and SYL.match(it['r'])):
                missing.append(f"line {n}: {it['c']}")
        groups[row['kind']].append(row)
    if missing:
        raise ValueError('These characters need a reading: ' + ', '.join(missing))
    body = []
    for kind in ('char', 'word'):
        if not groups[kind]:
            continue
        align, size, w1, w2, w3 = COLUMNS[kind]
        if opts['separatePages'] and body:
            body.append('\\clearpage')
        body.append(f"\\section*{{{text['sections'][kind]}}}\n"
                    f"\\begin{{longtable}}{{>{{{align}\\arraybackslash{size}}}m{{{w1}}}"
                    f"|>{{{align}\\arraybackslash\\setstretch{{1.1}}\\jyutpingfont}}m{{{w2}}}|>{{{align}\\arraybackslash}}m{{{w3}}}}}\n"
                    f"\\normalsize {text['first'][kind]} & {text['jyutping']} & {text['blank']}"
                    "\\\\ \\hline\\hline\n\\endhead")
        for row in groups[kind]:
            syls = ' '.join(it['r'] for it in row['items'] if it['cjk'])
            body.append(f"\\xjyutping{{{escape(row['line'])}}}{{{syls}}} & "
                        f"{escape(_jyutping_cell(row['items']))} & \\\\")
        body.append('\\end{longtable}\n')
    if groups['sentence']:
        if opts['separatePages'] and body:
            body.append('\\clearpage')
        body.append(f"\\section*{{{text['sections']['sentence']}}}\n")
        body += [_sentence(row, text, audience) for row in groups['sentence']]
    jyutping = FONTS[fonts['jyutpingFont']]
    preamble = (PREAMBLE.replace('CHINESE', FONTS[fonts['chineseFont']]['file'])
                .replace('FALLBACK', ', '.join(f"{{{FONTS[f]['file']}}}" for f in _fallbacks(fonts)))
                # Latin Modern is the document font, with its optical sizes
                .replace('JYUTPING', r'\newcommand\jyutpingfont{\normalfont}' if jyutping.get('texlive')
                         else rf"\newfontfamily\jyutpingfont{{{jyutping['file']}}}")
                + f"\\xjyutpingsetup{{ratio=0.5,fancy={str(opts['fancy']).lower()},font=\\jyutpingfont}}\n")
    if opts['evenSpacing']:
        syllables = {it['r'] for kind in groups.values() for row in kind for it in row['items'] if it['cjk']}
        preamble += EVEN.replace('SYLLABLES', ','.join(sorted(syllables)))
    if chart:
        preamble += CHART_PACKAGES + _tone_chart(text, audience == 'en')
        body.insert(0, f"\\section*{{{text['tones']}}}\n\\tonechart\n")
    # A commercial font's licence allows sharing a document that embeds it only when
    # it can be viewed and printed but not edited or the font taken out: print-only
    # permissions, with an owner password nobody knows.
    protect = (rf"\special{{pdf:encrypt ownerpw ({secrets.token_hex(16)}) userpw () length 128 perm 2052}}" + '\n'
               if FONTS[fonts['chineseFont']].get('system') else '')
    return (preamble
            + f"\\title{{{escape(lesson.get('title', ''))}}}\n"
            + f"\\author{{{escape(lesson.get('author', ''))}}}\n"
            + f"\\date{{{escape(_date(lesson))}}}\n"
            + '\\begin{document}\n' + protect + '\\maketitle\n\n' + '\n'.join(body) + '\\end{document}\n')
