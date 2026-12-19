# -*- coding: utf-8 -*-
"""Assemble the zh-CN payload: <asi> out/ViceLiving.asi + locales + settings.ini + 6 Chinese phone apps.
Usage: python zh-patch/assemble_payload.py <ViceLiving.asi> <out dir>"""
import io, os, sys, json, shutil, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
APPS = [  # id, label, theme  (label must match zh-patch/app_labels.json)
    ('realestate', '房产', 'green'),
    ('cars', '汽车', 'red'),
    ('furniture', '家具', 'orange'),
    ('biz', '产业', 'violet'),
    ('rearrange', '布置房屋', 'blue'),
    ('boutique', '精品服饰', 'rose'),
]

def main():
    asi, out = sys.argv[1], sys.argv[2]
    if os.path.isdir(out): shutil.rmtree(out)
    os.makedirs(os.path.join(out, 'mods', 'ViceLiving', 'locales'))
    shutil.copyfile(asi, os.path.join(out, 'mods', 'ViceLiving.asi'))
    for f in ('zh-CN.ini', 'en-US.ini'):
        shutil.copyfile(os.path.join(HERE, 'locales', f), os.path.join(out, 'mods', 'ViceLiving', 'locales', f))
    shutil.copyfile(os.path.join(HERE, 'settings.ini'), os.path.join(out, 'mods', 'ViceLiving', 'settings.ini'))
    labels = json.loads(io.open(os.path.join(HERE, 'app_labels.json'), encoding='utf-8').read())
    tpl = io.open(os.path.join(ROOT, 'vice-living', 'phone-apps', 'template', 'index.html'), encoding='utf-8').read()
    js = os.path.join(ROOT, 'vice-living', 'phone-apps', 'template', 'app.js')
    for aid, label, theme in APPS:
        assert labels['living-' + aid] == label, (aid, labels.get('living-' + aid), label)
        d = os.path.join(out, 'scripts', 'phone_kit', 'apps', 'living-' + aid)
        os.makedirs(d)
        html = tpl.replace('__ID__', aid).replace('__TITLE__', label).replace('__THEME__', theme)
        io.open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
        shutil.copyfile(js, os.path.join(d, 'app.js'))
    for base, _, files in os.walk(out):
        for f in sorted(files):
            p = os.path.join(base, f)
            h = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16]
            print('%10d %s  %s' % (os.path.getsize(p), h, os.path.relpath(p, out)))

if __name__ == '__main__':
    main()