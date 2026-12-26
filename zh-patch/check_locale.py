# -*- coding: utf-8 -*-
"""Validate the zh-CN locale file the same way Kerosene's i18n.cpp loads it (format-spec check)."""
import io, re, sys

Z = r'zh-patch/locales/zh-CN.ini'
E = r'zh-patch/locales/en-US.ini'

def parse(path):
    d = {}
    dup = 0
    for raw in io.open(path, encoding='utf-8'):
        line = raw.rstrip('\r\n')
        t = line.strip()
        if not t or t[0] in '#;[': continue
        if '=' not in line: continue
        k, v = line.split('=', 1)
        k = k.strip()
        if k in d: dup += 1
        d[k] = v
    return d, dup

def specs(s):
    out = []
    i = 0
    conv = set('diuoxXfFeEgGcs')
    while i < len(s):
        if s[i] != '%': i += 1; continue
        if i + 1 < len(s) and s[i + 1] == '%':
            out.append('%%'); i += 2; continue
        j = i + 1
        while j < len(s) and s[j] in '-+#0': j += 1
        while j < len(s) and s[j].isdigit(): j += 1
        if j + 1 < len(s) and s[j] == '.' and s[j + 1].isdigit():
            j += 2
            while j < len(s) and s[j].isdigit(): j += 1
        k = j
        if s[k:k+2] == 'll' and k + 2 < len(s) and s[k+2] in conv: k += 2
        elif k + 1 < len(s) and s[k] in 'lz' and s[k+1] in conv: k += 1
        if k < len(s) and s[k] in conv:
            out.append(s[i:k+1]); i = k + 1
        else:
            i += 1
    return out

def has_percent_n(s):
    return '%n' in s.replace('%%', '')

def main():
    zh, zdup = parse(Z)
    en, edup = parse(E)
    bad = []
    dropped = 0
    for k, v in zh.items():
        if '%' in v:
            e = en.get(k)
            if has_percent_n(v): bad.append((k, 'percent-n', v[:60])); dropped += 1; continue
            if e is None:
                if specs(v): bad.append((k, 'no en entry and has specs', v[:60])); dropped += 1
            elif specs(e) != specs(v):
                bad.append((k, f'{specs(e)} != {specs(v)}', v[:60])); dropped += 1
    print(f'zh entries: {len(zh)} (dup keys {zdup}), en entries: {len(en)} (dup keys {edup}), dropped: {dropped}')
    for k, why, v in bad[:20]: print('  DROP', k, why, '|', v)
    # sanity: some Vice Living keys must exist (v1.11.7 keys + v1.17 additions)
    def fnv(s):
        h = 14695981039346656037
        for b in s.encode('utf-8'):
            h ^= b
            h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
        return '%016X' % h
    for key in ('text.5795F224D567F4C8', 'name.category.Sofas', 'name.category.Dresses', 'name.category.Kelly County',
                'text.' + fnv('Boxer (Male)'), 'text.' + fnv('Leghorn Chicken (Hen)'), 'text.' + fnv('Full Builds'),
                'text.' + fnv('Main Color'), 'text.' + fnv('Restore Skirts'),
                'name.category.Dogs', 'name.category.Small Pets', 'name.category.Farm',
                'name.category.Bikini Bottoms & Leggings', 'name.category.Jackets & Coats',
                'name.category.Garage & Shop', 'name.category.Counters', 'name.category.Mattresses & Pillows',
                'text.' + fnv('Bayou Corner Sofa'), 'text.' + fnv('Easy Inn'), 'text.' + fnv('Motel'),
                'text.' + fnv('Big Day, Room 109')):
        if key not in zh: print('  MISSING', key); dropped += 1
    if dropped: sys.exit(1)
    print('locale check OK')

if __name__ == '__main__':
    main()