"""The texts the mod shows in the world, for the translators: python tools/texts-mod.py > mod.txt
Joined strings become one text with {0}, {1}... where something changes. Skipped: the log, the test commands, JSON and file names."""
import glob, os, re, sys
sys.stdout.reconfigure(encoding='utf8', newline='\n')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
TOK = re.compile(r'//[^\n]*|/\*.*?\*/|#[^\n]*|L?"(?:[^"\\\n]|\\.)*"|\'(?:[^\'\\\n]|\\.)*\'|[A-Za-z_][\w:]*|[0-9][\w.\']*|\s+|.', re.S)
SPEC = re.compile(r'%%|%[-+#0]*\d*(?:\.\d+)?(?:ll|l|z)?[diuoxXfFeEgGcs]')
SKIPCALL = {'util::log', 'log', 'geti', 'getf', 'seti', 'setf', 'g_ini.get', 'g_ini.set', 'parts::run', 'jobs::post', 'util::joaat', 'joaat', 'file', 'sscanf', 'strcmp', 'find', 'rfind', 'compare', 'fail', 'static_assert', 'GetProcAddress', 'readLines', 'now', 'starts', 'getlook', 'story::known', 'anim', 'mark', 'note'}
out = {}
def unquote(t):
    return t[1:-1].encode('utf8').decode('unicode_escape', 'replace').encode('latin1', 'replace').decode('utf8', 'replace') if '\\' in t else t[1:-1]
def add(s, where):
    for part in re.split(r' {4,}| \u00b7 ', s):
        n = [0]
        def hole(m):
            if m[0] == '%%': return '%'
            n[0] += 1
            return '\1'
        p = SPEC.sub(hole, part).strip()
        p = re.sub('\1+', '\1', p)
        for q in p.split(':  ') if ':  ' in p else [p]:
            k = [0]
            def num(m): k[0] += 1; return '{%d}' % (k[0] - 1)
            q = re.sub('\1', num, q.strip())
            w = re.sub(r'\{\d\}', '', q)
            if len(re.findall('[A-Za-z]', w)) < 3 or re.search(r'[\\|<>={}"]|\w\.\w{2,4}\b|_|\.\.', w): continue
            if ' ' not in q and not re.match('[A-Z][a-z]+$', q): continue
            if re.match(r'^[a-z ,;:%-]+$', w) and not re.search(r'\{\d\}', q): continue
            out.setdefault(q, where)
def close(t, i):  # the index after the bracket that t[i] opens
    d = 0
    while i < len(t):
        if t[i] in '([{': d += 1
        elif t[i] in ')]}':
            d -= 1
            if d == 0: return i + 1
        i += 1
    return i
def scan(t, where):
    i = 0
    while i < len(t):
        x = t[i]
        if re.fullmatch(r'[A-Za-z_][\w:.]*', x) and i + 1 < len(t) and t[i + 1] == '(' and (x in SKIPCALL or x.split('::')[-1] in ('log',)):
            i = close(t, i + 1); continue
        if x == 'std::string' and i + 2 < len(t) and t[i + 1] in ('lab', 'phoneJson', 'json') and t[i + 2] == '(':
            j = close(t, i + 2)
            if j < len(t) and t[j] == '{': i = close(t, j); continue
        if x[0] == '"':
            s = ''
            while i < len(t):  # "a" + x + "b": one text
                if t[i][0] == '"': s += unquote(t[i]); i += 1
                elif t[i] == '+' and i + 1 < len(t):
                    i += 1
                    if t[i][0] == '"': continue
                    s += '\1'
                    j = i
                    while j < len(t) and t[j] not in ('+', ';', ',', '?', ':', ')', ']', '}', '<', '>', '=', '&', '|'):
                        j = close(t, j) if t[j] in '([{' else j + 1
                    scan(t[i:j], where); i = j
                else: break
            add(s, where); continue
        i += 1
for f in sorted(glob.glob(os.path.join(ROOT, 'src', '*.cpp'))):
    t = [x for x in TOK.findall(open(f, encoding='utf8', errors='replace').read()) if not re.match(r'\s|//|/\*|#', x) and x[0] != 'L' or (x[0] == 'L' and '"' not in x)]
    scan(t, os.path.basename(f)[:-4])
for q, w in out.items(): print(q if '-w' not in sys.argv else w + '|' + q)
