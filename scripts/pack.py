# -*- coding: utf-8 -*-
"""打包：后端 src + 前端 web/dist + 移动端 mobile，排除 .env / data / node_modules；版本号自动读 package.json"""
import os, json, zipfile, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(ROOT, 'package.json'), encoding='utf-8') as f:
    VER = json.load(f)['version']
OUT = os.path.join(ROOT, 'dist-package', f'lyanxu-relay-node-v{VER}.zip')

INCLUDE = [
    '.env.example', '.gitignore', 'package.json', 'package-lock.json',
    'PLAN.md', 'README.md', 'schema.sql', 'SPEC.md', 'vite.config.js',
    'src', 'scripts', 'web/dist', 'web/src', 'web/index.html',
    'web/vite.config.js', 'mobile', 'mobile-x',
]
SKIP_DIRS = {'node_modules', 'data', 'uploads', '.git', 'dist-package', 'screenshots', 'unpackage'}
SKIP_FILES = {'.env', '.DS_Store'}
SKIP_EXT = {'.log', '.db'}


def want(rel):
    base = os.path.basename(rel)
    if base in SKIP_FILES:
        return False
    if os.path.splitext(base)[1] in SKIP_EXT:
        return False
    return True


os.makedirs(os.path.dirname(OUT), exist_ok=True)
if os.path.exists(OUT):
    os.remove(OUT)

count = 0
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    for item in INCLUDE:
        src = os.path.join(ROOT, item)
        if not os.path.exists(src):
            print('  [跳过] 不存在:', item)
            continue
        if os.path.isfile(src):
            z.write(src, item)
            count += 1
            continue
        for dirpath, dirnames, filenames in os.walk(src):
            dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
            for fn in filenames:
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, ROOT).replace('\\', '/')
                if not want(rel):
                    continue
                z.write(full, rel)
                count += 1

size = os.path.getsize(OUT)
md5 = hashlib.md5(open(OUT, 'rb').read()).hexdigest()
print('打包完成：', OUT)
print('条目数：', count)
print('大小：', round(size / 1024 / 1024, 2), 'MB')
print('md5：', md5)
