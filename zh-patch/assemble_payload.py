# -*- coding: utf-8 -*-
"""Assemble the zh-CN payload for Vice Living v1.23.

Starts from the official v1.23 release (extracted ViceLiving.zip) so every data file, picture, script and installer stays
exactly as upstream ships it, then overlays the Simplified Chinese parts:
  mods/ViceLiving.asi                          - MSVC build of this repository (CI artifact)
  mods/ViceLiving/ViceLivingPictures.dll       - MSVC build (clothes pack pictures)
  mods/ViceLiving/phone/ViceLivingLink.asi     - MSVC build beside the phone host
  plugins/ViceLivingLink.asi                   - MSVC build, VISE plugin
  mods/ViceLiving/locales/{zh-CN,en-US}.ini    - Kerosene locale (zh-CN) + English format list
  mods/ViceLiving/language.ini                 - language=zh-CN (v1.23 lang.cpp: phone UI + world texts)
  mods/ViceLiving/settings.ini                 - language=zh-CN (Kerosene menus)
  mods/ViceLiving/phone/app/apps.json          - the 7 app labels in Chinese
  mods/ViceLiving/phone/app/lang/zh-CN.txt     - the v1.23 language file (17,888 lines)
  README-zh-CN.md                              - Chinese readme added to the package
Usage: python zh-patch/assemble_payload.py <build dir with the 3 build outputs> <official extracted release dir> <out dir>
"""
import io, json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
APP = os.path.join(ROOT, 'vice-living', 'phone-apps', 'app')
BUILDS = ('ViceLiving.asi', 'ViceLivingLink.asi', 'ViceLivingPictures.dll')


def fnv(s):
    h = 14695981039346656037
    for b in s.encode('utf-8'):
        h ^= b
        h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
    return '%016X' % h


def main():
    build, upstream, out = sys.argv[1], sys.argv[2], sys.argv[3]
    if not os.path.isfile(os.path.join(upstream, 'mods', 'ViceLiving', 'homes.txt')):
        raise SystemExit('not an extracted ViceLiving v1.23 release: ' + upstream)
    src = {n: os.path.join(build, n) for n in BUILDS}
    for n, p in src.items():
        if not os.path.isfile(p):
            raise SystemExit('missing build output: ' + p)
        if os.path.getsize(p) < 10000:
            raise SystemExit('build output looks empty: ' + p)
    if os.path.isdir(out):
        shutil.rmtree(out)
    print('copying official release ...')
    shutil.copytree(upstream, out)
    dst_mod = os.path.join(out, 'mods', 'ViceLiving')
    dst_app = os.path.join(dst_mod, 'phone', 'app')
    dst_lang = os.path.join(dst_app, 'lang')
    os.makedirs(os.path.join(dst_mod, 'locales'), exist_ok=True)
    os.makedirs(dst_lang, exist_ok=True)
    os.makedirs(os.path.join(out, 'plugins'), exist_ok=True)

    # our compiled binaries
    shutil.copyfile(src['ViceLiving.asi'], os.path.join(out, 'mods', 'ViceLiving.asi'))
    shutil.copyfile(src['ViceLivingPictures.dll'], os.path.join(dst_mod, 'ViceLivingPictures.dll'))
    shutil.copyfile(src['ViceLivingLink.asi'], os.path.join(dst_mod, 'phone', 'ViceLivingLink.asi'))
    shutil.copyfile(src['ViceLivingLink.asi'], os.path.join(out, 'plugins', 'ViceLivingLink.asi'))
    if not os.path.isfile(os.path.join(out, 'scripts', 'vice_living_phone.luau')):
        raise SystemExit('official release is missing scripts/vice_living_phone.luau')

    # language files
    for f in ('zh-CN.ini', 'en-US.ini'):
        shutil.copyfile(os.path.join(HERE, 'locales', f), os.path.join(dst_mod, 'locales', f))
    shutil.copyfile(os.path.join(HERE, 'settings.ini'), os.path.join(dst_mod, 'settings.ini'))
    shutil.copyfile(os.path.join(HERE, 'language.ini'), os.path.join(dst_mod, 'language.ini'))
    shutil.copyfile(os.path.join(APP, 'apps.json'), os.path.join(dst_app, 'apps.json'))
    shutil.copyfile(os.path.join(APP, 'lang', 'zh-CN.txt'), os.path.join(dst_lang, 'zh-CN.txt'))
    shutil.copyfile(os.path.join(ROOT, 'README.md'), os.path.join(out, 'README-zh-CN.md'))
    # upstream files we depend on but do not modify must be there
    for f in ('index.html', 'app.js', 'app.css', 'lang.js', 'lang/de-DE.txt', 'lang/fr-FR.txt'):
        if not os.path.isfile(os.path.join(dst_app, f)):
            raise SystemExit('upstream phone app file missing: ' + f)

    # sanity checks on what went in
    apps = json.load(io.open(os.path.join(dst_app, 'apps.json'), encoding='utf-8'))
    labels = [a['label'] for a in apps]
    if labels != ['房产', '汽车', '家具', '产业', '布置房屋', '精品服饰', '宠物']:
        raise SystemExit('apps.json labels: %r' % labels)
    txt = io.open(os.path.join(dst_lang, 'zh-CN.txt'), encoding='utf-8').read()
    if not txt.startswith('# 简体中文\n'):
        raise SystemExit('zh-CN.txt: missing the 简体中文 display name on the first line')
    lines = txt.split('\n')
    exact = {}
    for l in lines:
        l = l.rstrip('\r')
        if ' = ' in l and not l.startswith('#'):
            k, v = l.split(' = ', 1); exact[k.strip()] = v.strip()
    for k, v in (('Sleep', '睡觉'), ('Furniture', '家具'), ('Homes For Sale', '待售住宅'),
                 ('Go Inside {0}', '进入 {0}'), ('Room {0}: {1}', '房间 {0}：{1}'),
                 ('{0#} days', '{0} 天'), ('{0#} overdue', '逾期 {0}')):
        if exact.get(k) != v: raise SystemExit('zh-CN.txt: %r is %r, want %r' % (k, exact.get(k), v))
    if len(exact) < 16000: raise SystemExit('zh-CN.txt: only %d entries' % len(exact))
    for l in lines:
        if ' = ' in l and not l.startswith('#'):
            _, v = l.split(' = ', 1)
            if re.search(r'\{\d#\}', v): raise SystemExit('zh-CN.txt value still has {n#}: ' + l[:80])
    for rel in ('settings.ini', 'language.ini'):
        if 'language=zh-CN' not in io.open(os.path.join(dst_mod, rel), encoding='utf-8').read():
            raise SystemExit(rel + ' is missing language=zh-CN')
    zh = io.open(os.path.join(dst_mod, 'locales', 'zh-CN.ini'), encoding='utf-8').read()
    for probe in ('text.' + fnv('Furniture') + '=家具',
                  'text.' + fnv('Bayou Corner Sofa') + '=河湾转角沙发',
                  'name.category.Garage & Shop=车库与店铺',
                  'name.category.Bikini Bottoms & Leggings=比基尼下装与打底裤'):
        if probe not in zh: raise SystemExit('locale missing: ' + probe)

    n = sum(len(fs) for _, _, fs in os.walk(out))
    size = sum(os.path.getsize(os.path.join(b, f)) for b, _, fs in os.walk(out) for f in fs)
    print('payload: %d files, %.1f MB' % (n, size / 1048576.0))
    print('overlaid: 3 built binaries (+ plugins copy), 2 locales, settings.ini, language.ini, apps.json, lang/zh-CN.txt, README-zh-CN.md')


if __name__ == '__main__':
    main()