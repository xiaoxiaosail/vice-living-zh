# -*- coding: utf-8 -*-
"""Assemble the zh-CN payload for Vice Living v1.17 (VISE phone host layout):
  mods/ViceLiving.asi                          - MSVC build of the zh-CN source (from CI artifact)
  mods/ViceLiving/locales/{zh-CN,en-US}.ini    - Kerosene zh-CN.ini + Vice Living data names
  mods/ViceLiving/settings.ini                 - language=zh-CN
  mods/ViceLiving/phone/app/{app.js,apps.json,index.html} - the localized phone app (7 apps + Mod Shop)
Usage: python zh-patch/assemble_payload.py <ViceLiving.asi> <out dir>"""
import io, os, sys, shutil, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
APP = os.path.join(ROOT, 'vice-living', 'phone-apps', 'app')
APP_FILES = ('app.js', 'apps.json', 'index.html')

def main():
    asi, out = sys.argv[1], sys.argv[2]
    if os.path.isdir(out):
        shutil.rmtree(out)
    dst_app = os.path.join(out, 'mods', 'ViceLiving', 'phone', 'app')
    os.makedirs(os.path.join(out, 'mods', 'ViceLiving', 'locales'))
    os.makedirs(dst_app)
    shutil.copyfile(asi, os.path.join(out, 'mods', 'ViceLiving.asi'))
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
    for base, _, files in os.walk(out):
        for f in sorted(files):
            p = os.path.join(base, f)
            h = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:16]
            print('%10d %s  %s' % (os.path.getsize(p), h, os.path.relpath(p, out)))

if __name__ == '__main__':
    main()