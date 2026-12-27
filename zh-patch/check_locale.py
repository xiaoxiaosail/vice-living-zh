# -*- coding: utf-8 -*-
"""Validate the v1.23 zh-CN files before / after the build:
  - zh-patch/locales/{zh-CN,en-US}.ini   (Kerosene locale; same format-spec rules as kerosene/src/i18n.cpp)
  - vice-living/phone-apps/app/lang/zh-CN.txt (v1.23 language file read by lang.cpp and the phone page's lang.js)
  - vice-living/phone-apps/app/apps.json (the 7 app labels in Chinese)
  - zh-patch/language.ini, zh-patch/settings.ini
  - the small zh-CN hook in kerosene/src/{ui.cpp,i18n.cpp}
"""
import io, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
Z = os.path.join(ROOT, 'zh-patch', 'locales', 'zh-CN.ini')
E = os.path.join(ROOT, 'zh-patch', 'locales', 'en-US.ini')
LANG_TXT = os.path.join(ROOT, 'vice-living', 'phone-apps', 'app', 'lang', 'zh-CN.txt')
APPS = os.path.join(ROOT, 'vice-living', 'phone-apps', 'app', 'apps.json')


def fnv(s):
    h = 14695981039346656037
    for b in s.encode('utf-8'):
        h ^= b
        h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
    return '%016X' % h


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
    errors = []
    zh, zdup = parse(Z)
    en, edup = parse(E)
    dropped = 0
    for k, v in zh.items():
        if '%' in v:
            e = en.get(k)
            if has_percent_n(v): errors.append(('percent-n', k, v[:60])); dropped += 1; continue
            if e is None:
                if specs(v): errors.append(('no en entry and has specs', k, v[:60])); dropped += 1
            elif specs(e) != specs(v):
                errors.append(('%s != %s' % (specs(e), specs(v)), k, v[:60])); dropped += 1
    print('locale: zh entries %d (dup %d), en entries %d (dup %d), dropped %d' % (len(zh), zdup, len(en), edup, dropped))
    for why, k, v in errors[:20]: print('  DROP', k, why, '|', v)
    for key in ('name.category.Sofas', 'name.category.Dresses', 'name.category.Kelly County',
                'text.' + fnv('Boxer (Male)'), 'text.' + fnv('Leghorn Chicken (Hen)'), 'text.' + fnv('Full Builds'),
                'text.' + fnv('Main Color'), 'text.' + fnv('Restore Skirts'),
                'name.category.Dogs', 'name.category.Small Pets', 'name.category.Farm',
                'name.category.Bikini Bottoms & Leggings', 'name.category.Jackets & Coats',
                'name.category.Garage & Shop', 'name.category.Counters', 'name.category.Mattresses & Pillows',
                'text.' + fnv('Bayou Corner Sofa'), 'text.' + fnv('Easy Inn'), 'text.' + fnv('Motel'),
                'text.' + fnv('Big Day, Room 109')):
        if key not in zh: errors.append(('locale missing', key, ''))
    if zh.get('text.' + fnv('Furniture')) != '家具':
        errors.append(('locale Furniture', repr(zh.get('text.' + fnv('Furniture'))), 'want 家具 (v1.23 home furniture)'))

    # ---- phone-apps/app/lang/zh-CN.txt ----
    raw = io.open(LANG_TXT, encoding='utf-8').read()
    lines = raw.split('\n')
    if lines[0].rstrip('\r') != '# 简体中文': errors.append(('lang.txt first line', lines[0][:30], ''))
    exact = {}; shapes = {}; badlines = 0
    for l in lines[1:]:
        l = l.rstrip('\r')
        if not l or l[0] == '#': continue
        k = l.find(' = ')
        if k < 1: badlines += 1; continue
        e, t = l[:k].strip(), l[k+3:].strip()
        if not e or not t: badlines += 1; continue
        if '\t' in l: badlines += 1
        if re.search(r'\{\d#\}', t): errors.append(('lang.txt value has {n#}', e, t))
        kp = set(re.findall(r'\{(\d)\}', re.sub(r'\{(\d)#\}', r'{\1}', e)))
        vp = set(re.findall(r'\{(\d)\}', t))
        if not vp <= kp: errors.append(('lang.txt placeholder not in key', e, t))
        if re.search(r'\{\d#?\}', e):
            if e in shapes: errors.append(('lang.txt dup shape', e, ''))
            shapes[e] = t
        else:
            if e in exact: errors.append(('lang.txt dup exact', e, ''))
            exact[e] = t
    if badlines: errors.append(('lang.txt malformed lines', str(badlines), ''))
    if len(exact) < 16000: errors.append(('lang.txt exact count', str(len(exact)), ''))
    print('lang.txt: exact %d, shapes %d, lines %d' % (len(exact), len(shapes), len(lines) - 1))
    for e, t in [('Sleep', '睡觉'), ('Furniture', '家具'), ('Homes For Sale', '待售住宅'),
                 ('Rearrange House', '布置房屋'), ('Real Estate', '房产'), ('Cars', '汽车'),
                 ('Businesses', '产业'), ('Boutique', '精品服饰'), ('Pets', '宠物'),
                 ('Go Inside {0}', '进入 {0}'), ('Bring {0} Home', '把{0}叫回家'),
                 ('For Sale Here: {0}', '此处待售：{0}'), ('Sell It ({0})', '卖掉它（{0}）'),
                 ('Room {0}: {1}', '房间 {0}：{1}'), ('{0#} days', '{0} 天'), ('{0#} overdue', '逾期 {0}')]:
        if exact.get(e) != t and shapes.get(e) != t:
            errors.append(('lang.txt probe', e, 'got %r want %r' % (exact.get(e) or shapes.get(e), t)))

    # ---- apps.json ----
    apps = json.load(io.open(APPS, encoding='utf-8'))
    labels = [a['label'] for a in apps]
    if labels != ['房产', '汽车', '家具', '产业', '布置房屋', '精品服饰', '宠物']:
        errors.append(('apps.json labels', str(labels), ''))

    # ---- language.ini / settings.ini ----
    for rel in ('zh-patch/language.ini', 'zh-patch/settings.ini'):
        txt = io.open(os.path.join(ROOT, rel), encoding='utf-8').read()
        if 'language=zh-CN' not in txt: errors.append(('ini missing language=zh-CN', rel, ''))

    # ---- source hook sanity ----
    ui = io.open(os.path.join(ROOT, 'kerosene', 'src', 'ui.cpp'), encoding='utf-8').read()
    i18 = io.open(os.path.join(ROOT, 'kerosene', 'src', 'i18n.cpp'), encoding='utf-8').read()
    for cond, name in ((ui.count('localized(') >= 4, 'ui.cpp localized hook'),
                       ('it.label = localized(label);' in ui and 'it.desc = localized(desc);' in ui, 'ui.cpp addItem hook'),
                       ('g_text.prompt = localized(prompt);' in ui, 'ui.cpp prompt hook'),
                       ('util::g_show(std::string(source).c_str())' in i18, 'i18n.cpp heading hook')):
        if not cond: errors.append(('source hook', name, ''))

    if errors:
        for x in errors[:40]: print('  ERROR', x)
        sys.exit(1)
    print('locale + lang.txt + apps.json + language.ini check OK')


if __name__ == '__main__':
    main()