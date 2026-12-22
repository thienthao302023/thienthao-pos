"""Chỉnh dự án Android sau khi chạy `npx cap add android` (chạy trên GitHub Actions).
- Chép bộ in (TtPrinterPlugin) và MainActivity vào dự án
- Thêm quyền Bluetooth / camera vào AndroidManifest
- Đảm bảo có FileProvider để chia sẻ file
- Đặt số phiên bản, ký app bằng khóa cố định (nếu có), đặt biểu tượng app
"""
import os, re, shutil, glob

ROOT = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(ROOT, 'android', 'app')
MAIN = os.path.join(APP, 'src', 'main')
PKG_DIR = os.path.join(MAIN, 'java', 'vn', 'thienthao', 'pos')


def rd(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def wr(p, s):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)


# 1. Mã nguồn bộ in
os.makedirs(PKG_DIR, exist_ok=True)
for fn in ('TtPrinterPlugin.java', 'MainActivity.java'):
    shutil.copy(os.path.join(ROOT, 'native', fn), os.path.join(PKG_DIR, fn))

# 2. Quyền trong AndroidManifest
mf = os.path.join(MAIN, 'AndroidManifest.xml')
m = rd(mf)
perms = [
    '<uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
    '<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />',
    '<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />',
    '<uses-permission android:name="android.permission.CAMERA" />',
    '<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />',
    '<uses-feature android:name="android.hardware.camera" android:required="false" />',
    '<uses-feature android:name="android.hardware.bluetooth" android:required="false" />',
]
add = '\n    '.join(p for p in perms if p.split('"')[1] not in m)
if add:
    m = m.replace('<application', '    ' + add + '\n\n    <application', 1)

# 3. FileProvider (mẫu Capacitor thường đã có; nếu thiếu thì thêm)
xml_dir = os.path.join(MAIN, 'res', 'xml')
os.makedirs(xml_dir, exist_ok=True)
fp = os.path.join(xml_dir, 'file_paths.xml')
if 'fileprovider' not in m:
    m = m.replace('</application>', '''    <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/file_paths" />
        </provider>
    </application>''', 1)
    wr(fp, '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <cache-path name="cache" path="." />\n</paths>\n')
else:
    # tìm file đường dẫn mà provider đang dùng và đảm bảo có thư mục cache
    res = re.search(r'FILE_PROVIDER_PATHS"\s+android:resource="@xml/([\w]+)"', m)
    p = os.path.join(xml_dir, (res.group(1) if res else 'file_paths') + '.xml')
    if os.path.exists(p):
        x = rd(p)
        if 'cache-path' not in x:
            wr(p, x.replace('</paths>', '    <cache-path name="cache" path="." />\n</paths>'))
    else:
        wr(p, '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <cache-path name="cache" path="." />\n</paths>\n')
wr(mf, m)

# 4. Số phiên bản + ký app
bg = os.path.join(APP, 'build.gradle')
g = rd(bg)
run = int(os.environ.get('RUN_NUMBER', '1'))
g = re.sub(r'versionCode\s+\d+', f'versionCode {run}', g, count=1)
g = re.sub(r'versionName\s+"[^"]*"', f'versionName "1.0.{run}"', g, count=1)
if os.environ.get('TT_KEYSTORE') and os.path.exists(os.environ['TT_KEYSTORE']):
    sign = '''
    signingConfigs {
        release {
            storeFile file(System.getenv("TT_KEYSTORE"))
            storePassword System.getenv("TT_KEY_PASS")
            keyAlias System.getenv("TT_KEY_ALIAS")
            keyPassword System.getenv("TT_KEY_PASS")
        }
    }
'''
    g = re.sub(r'(android\s*\{)', r'\1' + sign.replace('\\', '\\\\'), g, count=1)
    g = re.sub(r'(buildTypes\s*\{\s*release\s*\{)', r'\1\n            signingConfig signingConfigs.release', g, count=1)
wr(bg, g)

# 5. Biểu tượng app (dùng icon của trang web)
icon = os.path.join(ROOT, '..', 'icon-512.png')
if os.path.exists(icon):
    for d in glob.glob(os.path.join(MAIN, 'res', 'mipmap-*')):
        if d.endswith('anydpi-v26'):
            shutil.rmtree(d)
            continue
        for n in ('ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'):
            shutil.copy(icon, os.path.join(d, n))

print('setup_android: xong')
