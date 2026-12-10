# -*- coding: utf-8 -*-
"""只打包移动端：默认打 mobile/（uni-app Vue3 正式工程，v1.7.0 起转回），
加 --with-x 才带上 mobile-x/（uni-app x 存档）。

排除 unpackage / node_modules 等编译产物；版本号读 package.json，
并校验 mobile/manifest.json 是否同步。
"""
import os, re, sys, json, zipfile, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = sys.argv[1:]
WITH_X = '--with-x' in ARGS

with open(os.path.join(ROOT, 'package.json'), encoding='utf-8') as f:
    VER = json.load(f)['version']

with open(os.path.join(ROOT, 'mobile', 'manifest.json'), encoding='utf-8') as f:
    MANIFEST = json.load(f)

if VER != MANIFEST['versionName']:
    print(f'[警告] 版本号不一致：package {VER} / mobile manifest {MANIFEST["versionName"]}')

OUT = os.path.join(ROOT, 'dist-package', f'lyanxu-mobile-v{VER}.zip')
INCLUDE = ['mobile'] + (['mobile-x'] if WITH_X else [])
SKIP_DIRS = {'node_modules', 'unpackage', '.hbuilderx', '.hbuilderv', '.git', 'dist', 'cache'}
SKIP_FILES = {'.DS_Store', 'Thumbs.db'}
SKIP_EXT = {'.log', '.db', '.apk', '.aab', '.ipa', '.wgt'}


def want(name):
    base = os.path.basename(name)
    if base in SKIP_FILES:
        return False
    if os.path.splitext(base)[1].lower() in SKIP_EXT:
        return False
    return True


os.makedirs(os.path.dirname(OUT), exist_ok=True)
if os.path.exists(OUT):
    os.remove(OUT)

count = 0
pages = 0
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    for item in INCLUDE:
        src = os.path.join(ROOT, item)
        if not os.path.exists(src):
            print('  [跳过] 不存在:', item)
            continue
        for dirpath, dirnames, filenames in os.walk(src):
            dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
            for fn in filenames:
                if not want(fn):
                    continue
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, ROOT).replace('\\', '/')
                z.write(full, rel)
                count += 1
                if fn.endswith('.uvue') or fn.endswith('.vue'):
                    pages += 1

size = os.path.getsize(OUT)
md5 = hashlib.md5(open(OUT, 'rb').read()).hexdigest()
print('打包完成：', OUT)
print('版本：package', VER, '| manifest', MANIFEST['versionName'])
print('内容：', ' + '.join(INCLUDE))
print('条目数：', count, '（页面/组件', pages, '个）')
print('大小：', round(size / 1024, 1), 'KB')
print('md5：', md5)
