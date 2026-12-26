# -*- coding: utf-8 -*-
"""Assemble the zh-CN payload for Vice Living v1.21 (official layout: ViceHook loads mods\, VISE loads plugins\ + scripts\):
  mods/ViceLiving.asi                          - MSVC build of the zh-CN source (from CI artifact)
  mods/ViceLiving/ViceLivingPictures.dll       - MSVC build (clothes pack pictures)
  mods/ViceLiving/locales/{zh-CN,en-US}.ini    - Kerosene zh-CN.ini + Vice Living v1.21 data names
  mods/ViceLiving/settings.ini                 - language=zh-CN
  mods/ViceLiving/phone/app/{app.js,apps.json,index.html,app.css} - the localized phone app (7 apps + Mod Shop)
  mods/ViceLiving/phone/ViceLivingLink.asi     - copy that ships beside the phone host
  plugins/ViceLivingLink.asi                   - VISE plugin, built from the zh-CN source
Usage: python zh-patch/assemble_payload.py <build dir with the 3 build outputs> <out dir>"""
import io, os, sys, shutil, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
APP = os.path.join(ROOT, 'vice-living', 'phone-apps', 'app')
APP_FILES = ('app.js', 'apps.json', 'index.html', 'app.css')

def main():
    build, out = sys.argv[1], sys.argv[2]
    src = {n: os.path.join(build, n) for n in ('ViceLiving.asi', 'ViceLivingLink.asi', 'ViceLivingPictures.dll')}
    for n, p in src.items():
        if not os.path.isfile(p):
            raise SystemExit('missing build output: ' + p)
    if os.path.isdir(out):
        shutil.rmtree(out)
    dst_app = os.path.join(out, 'mods', 'ViceLiving', 'phone', 'app')
    os.makedirs(os.path.join(out, 'mods', 'ViceLiving', 'locales'))
    os.makedirs(dst_app)
    os.makedirs(os.path.join(out, 'plugins'))
    shutil.copyfile(src['ViceLiving.asi'], os.path.join(out, 'mods', 'ViceLiving.asi'))
    shutil.copyfile(src['ViceLivingPictures.dll'], os.path.join(out, 'mods', 'ViceLiving', 'ViceLivingPictures.dll'))
    shutil.copyfile(src['ViceLivingLink.asi'], os.path.join(out, 'mods', 'ViceLiving', 'phone', 'ViceLivingLink.asi'))
    shutil.copyfile(src['ViceLivingLink.asi'], os.path.join(out, 'plugins', 'ViceLivingLink.asi'))
    for f in ('zh-CN.ini', 'en-US.ini'):
        shutil.copyfile(os.path.join(HERE, 'locales', f), os.path.join(out, 'mods', 'ViceLiving', 'locales', f))
    shutil.copyfile(os.path.join(HERE, 'settings.ini'), os.path.join(out, 'mods', 'ViceLiving', 'settings.ini'))
    for f in APP_FILES:
        shutil.copyfile(os.path.join(APP, f), os.path.join(dst_app, f))
    # sanity: the localized app must carry the 7 Chinese app labels and the zh-CN page language
    apps = io.open(os.path.join(APP, 'apps.json'), encoding='utf-8').read()
    for label in ('房产', '汽车', '家具', '产业', '布置房屋', '精品服饰', '宠物'):
        assert '"label": "%s"' % label in apps, 'apps.json missing label ' + label
    assert 'lang="zh-CN"' in io.open(os.path.join(APP, 'index.html'), encoding='utf-8').read()
    zh = io.open(os.path.join(HERE, 'locales', 'zh-CN.ini'), encoding='utf-8').read()
    def fnv(s):
        h = 14695981039346656037
        for b in s.encode('utf-8'):
            h ^= b
            h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
        return '%016X' % h
    probes = ('text.' + fnv('Bayou Corner Sofa') + '=Bayou 转角沙发',
              'name.category.Garage & Shop=车库与店铺', 'name.category.Bikini Bottoms & Leggings=比基尼下装与打底裤')
    for probe in probes:
        if probe not in zh:
            raise SystemExit('locale missing: ' + probe)
    for base, _, files in os.walk(out):
        for f in sorted(files):
            p = os.path.join(base, f)
            h = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16]
            print('%10d %s  %s' % (os.path.getsize(p), h, os.path.relpath(p, out)))

if __name__ == '__main__':
    main()