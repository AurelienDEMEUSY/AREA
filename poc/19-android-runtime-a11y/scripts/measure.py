#!/usr/bin/env python3
"""PoC 19, inside the emulator container: install each APK, time it, dump the accessibility tree.
Writes /results/raw.json and /results/dumps/<fw>/*.xml. A failing app is recorded, never fatal."""
import json, os, re, statistics, subprocess, sys, time
import xml.etree.ElementTree as ET

RES, APKS = '/results', '/apks'
APPS = sys.argv[1:] or ['expo', 'rncli', 'flutter', 'kotlin', 'capacitor']
TALKBACK = 'com.google.android.marvin.talkback'
NAV_KEYS = ('DPAD_DOWN', 'TAB')
NAV_PRESSES = 10


def adb(*args, timeout=180):
    try:
        p = subprocess.run(['adb', *args], capture_output=True, text=True, timeout=timeout)
        return (p.stdout + p.stderr).replace('\r', '')
    except subprocess.TimeoutExpired:
        return 'TIMEOUT'


def sh(cmd, timeout=180):
    return adb('shell', cmd, timeout=timeout)


def nodes(xml):
    try:
        return list(ET.fromstring(xml).iter('node'))
    except ET.ParseError:
        return []


def blob(xml):  # every visible string of a dump, to look for expected labels
    return ' | '.join(f"{n.get('text', '')} {n.get('content-desc', '')} {n.get('hint', '')}" for n in nodes(xml))


def tap(n):
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', n.get('bounds')))
    sh(f'input tap {(x1 + x2) // 2} {(y1 + y2) // 2}')


def dump(fw, name):
    os.makedirs(f'{RES}/dumps/{fw}', exist_ok=True)
    out = ''
    for _ in range(4):
        sh('rm -f /sdcard/d.xml')
        out = sh('uiautomator dump /sdcard/d.xml', timeout=60)
        xml = sh('cat /sdcard/d.xml')
        if xml.lstrip().startswith('<?xml'):
            open(f'{RES}/dumps/{fw}/{name}.xml', 'w').write(xml)
            return xml
        time.sleep(2)
    open(f'{RES}/dumps/{fw}/{name}.error.txt', 'w').write(out)
    return ''


def is_toggle(n):  # Chromium exposes role=switch as a non-checkable ToggleButton
    return n.get('checkable') == 'true' or n.get('class', '').endswith(('ToggleButton', 'Switch', 'CheckBox'))


def is_main(xml):
    return 'Discord' in blob(xml)


def is_settings(xml):
    return any('EditText' in n.get('class', '') for n in nodes(xml))


def wait_dump(fw, name, pred, timeout=30):
    t, xml = time.time(), ''
    while time.time() - t < timeout:
        xml = dump(fw, name)
        if pred(xml):
            return xml
        time.sleep(1.5)
    return xml


def start(comp):
    out = sh(f'am start -W -S -n {comp}', timeout=120)
    m = re.search(r'TotalTime:\s*(\d+)', out)
    s = re.search(r'LaunchState:\s*(\w+)', out)
    return {'total_ms': int(m.group(1)) if m else None, 'launch_state': s.group(1) if s else None,
            'ok': 'Status: ok' in out, 'raw': out.strip()[-400:]}


def settings_button(xml):
    # Case-insensitive: React Native's <Button> upper-cases its title ("SETTINGS").
    names = ('settings', 'réglages')
    for n in nodes(xml):
        if (n.get('text', '').lower() in names or n.get('content-desc', '').lower() in names) \
                and n.get('clickable') == 'true':
            return n
    # Flutter/Compose may put the text on a non-clickable child: tap the text node itself.
    return next((n for n in nodes(xml) if n.get('text', '').lower() in names), None)


def median(xs):
    xs = [x for x in xs if x is not None]
    return statistics.median(xs) if xs else None


def open_screens(fw, comp, prefix):
    start(comp)
    main = wait_dump(fw, f'{prefix}-main', is_main)
    nav = settings_button(main)
    if nav is not None:
        tap(nav)
        wait_dump(fw, f'{prefix}-settings', is_settings)
    return main


def measure(fw):
    r = {'fw': fw}
    badging = open(f'{APKS}/{fw}.badging.txt').read()
    pkg = re.search(r"package: name='([^']+)'", badging).group(1)
    act = re.search(r"launchable-activity: name='([^']+)'", badging).group(1)
    comp = f'{pkg}/{act}'
    r.update(pkg=pkg, activity=act, apk_bytes=os.path.getsize(f'{APKS}/{fw}.apk'))
    t = time.time()
    out = adb('install', '-r', '-g', f'{APKS}/{fw}.apk', timeout=600)
    r['install'] = {'ok': 'Success' in out, 'seconds': round(time.time() - t, 1), 'out': out.strip()[-400:]}
    if not r['install']['ok']:
        return r
    sh('logcat -b all -c')
    r['cold_starts'] = [start(comp) for _ in range(5)]
    r['cold_start_median_ms'] = median([s['total_ms'] for s in r['cold_starts']])
    pss = []
    for i in range(3):
        start(comp)
        time.sleep(6)
        m = sh(f'dumpsys meminfo {pkg}')
        open(f'{RES}/dumps/{fw}/meminfo-{i}.txt', 'w').write(m)
        v = re.search(r'TOTAL PSS:\s+(\d+)', m) or re.search(r'^\s*TOTAL\s+(\d+)', m, re.M)
        pss.append(int(v.group(1)) if v else None)
    r['pss_kb'], r['pss_median_kb'] = pss, median(pss)
    r['alive_after_start'] = bool(sh(f'pidof {pkg}').strip())
    r['crash_log'] = sh('logcat -d -b crash').strip()[-1500:]
    code = sh(f'pm path {pkg}').strip().splitlines()[0].split(':', 1)[1]
    r['installed_code_kb'] = int(sh(f'du -sk {os.path.dirname(code)}').split()[0])
    r['data_kb'] = int(sh(f'du -sk /data/data/{pkg}').split()[0])
    r['package_dump'] = re.findall(r'(versionName=\S+|minSdk=\d+|targetSdk=\d+)', sh(f'dumpsys package {pkg}'))[:3]
    # Accessibility tree, en-US: main screen, first toggle tapped, settings screen.
    start(comp)
    main = wait_dump(fw, 'en-main', is_main)
    toggles = [n for n in nodes(main) if is_toggle(n)]
    if toggles:
        tap(toggles[0])
        time.sleep(1.5)
        dump(fw, 'en-main-toggled')
    nav = settings_button(main)
    if nav is not None:
        tap(nav)
        wait_dump(fw, 'en-settings', is_settings)
    # Keyboard: from a fresh main screen, press the key N times and dump after each press.
    for key in NAV_KEYS:
        start(comp)
        wait_dump(fw, 'nav-pre', is_main)
        sh('input tap 540 2300')  # back to touch mode: the previous key presses leave the device in key mode
        time.sleep(1)
        dump(fw, f'nav-{key}-00')
        for i in range(1, NAV_PRESSES + 1):
            sh(f'input keyevent KEYCODE_{key}')
            time.sleep(0.8)
            dump(fw, f'nav-{key}-{i:02d}')
    sh(f'am force-stop {pkg}')
    return r


def set_locale(loc):
    """System-wide locale switch (needs adb root): persist.sys.locale + framework restart."""
    t = time.time()
    sh(f'setprop persist.sys.locale {loc}')
    sh('stop')
    time.sleep(3)
    sh('start')
    tag = loc.replace('-', '-r')
    ok = False
    while time.time() - t < 240:
        time.sleep(5)
        if tag in sh('am get-config', timeout=20) and 'package:' in sh('pm path android', timeout=20):
            ok = True
            break
    time.sleep(20)  # let launcher and system services settle
    sh('wm dismiss-keyguard')
    return {'locale': loc, 'ok': ok, 'seconds': round(time.time() - t, 1),
            'persist.sys.locale': sh('getprop persist.sys.locale').strip()}


def device_info():
    g = lambda p: sh(f'getprop {p}').strip()
    srcprops = {}
    for root, _, files in os.walk('/opt/android-sdk/system-images'):
        if 'source.properties' in files:
            srcprops = dict(l.split('=', 1) for l in open(f'{root}/source.properties').read().splitlines() if '=' in l)
    emu = subprocess.run(['emulator', '-version'], capture_output=True, text=True).stdout.splitlines()
    wv = re.search(r'Current WebView package \(name, version\): \((.*?)\)', sh('dumpsys webviewupdate'))
    return {
        'android_release': g('ro.build.version.release'), 'api_level': g('ro.build.version.sdk'),
        'fingerprint': g('ro.build.fingerprint'), 'build_type': g('ro.build.type'),
        'model': g('ro.product.model'), 'abi': g('ro.product.cpu.abi'),
        'density_dpi': int(re.findall(r'\d+', sh('wm density'))[-1]), 'size': sh('wm size').strip(),
        'sysimg_source_properties': srcprops, 'emulator_version': emu[0] if emu else None,
        'webview': wv.group(1) if wv else None,
        'boot': open(f'{RES}/boot.txt').read().strip() if os.path.exists(f'{RES}/boot.txt') else None,
    }


def talkback_run(raw):
    pkgs = sh('pm list packages')
    open(f'{RES}/packages.txt', 'w').write(pkgs)
    raw['talkback'] = {'present': TALKBACK in pkgs,
                       'accessibility_packages': [l for l in pkgs.splitlines() if re.search(r'access|talkback|marvin', l, re.I)]}
    if not raw['talkback']['present']:
        return
    svc = f'{TALKBACK}/com.google.android.marvin.talkback.TalkBackService'
    sh(f'settings put secure enabled_accessibility_services {svc}')
    sh('settings put secure accessibility_enabled 1')
    time.sleep(5)
    raw['talkback']['enabled_services'] = sh('settings get secure enabled_accessibility_services').strip()
    runs = {}
    for fw, r in raw['apps'].items():
        if r.get('install', {}).get('ok'):
            comp = f"{r['pkg']}/{r['activity']}"
            runs[fw] = [start(comp)['total_ms'] for _ in range(3)]
            time.sleep(3)
            dump(fw, 'talkback-main')
            # Exploratory: TalkBack "next item" swipes, then keep TalkBack's own log lines (speech is not logged by default).
            sh('logcat -c')
            for _ in range(6):
                sh('input swipe 200 1200 900 1200 150')
                time.sleep(1.5)
            tb_pid = sh(f'pidof {TALKBACK}').strip()
            log = sh(f'logcat -d --pid={tb_pid}') if tb_pid else 'talkback not running'
            open(f"{RES}/dumps/{fw}/talkback-logcat.txt", 'w').write(log)
            sh(f"am force-stop {r['pkg']}")
    raw['talkback']['cold_start_ms_with_talkback'] = runs
    sh('settings put secure enabled_accessibility_services ""')
    sh('settings put secure accessibility_enabled 0')


def main():
    raw = {'date': time.strftime('%Y-%m-%dT%H:%M:%S'), 'device': device_info(), 'apps': {}, 'locale': {}}
    for fw in APPS:
        print(f'=== {fw}', flush=True)
        os.makedirs(f'{RES}/dumps/{fw}', exist_ok=True)
        try:
            raw['apps'][fw] = measure(fw)
        except Exception as e:  # recorded as a result
            raw['apps'][fw] = {'fw': fw, 'error': repr(e)}
        json.dump(raw, open(f'{RES}/raw.json', 'w'), indent=1, ensure_ascii=False)
    installed = {fw: r for fw, r in raw['apps'].items() if r.get('install', {}).get('ok')}
    for loc, prefix in (('fr-FR', 'fr'), ('en-US', 'en2')):
        print(f'=== locale {loc}', flush=True)
        raw['locale'][loc] = set_locale(loc)
        for fw, r in installed.items():
            try:
                open_screens(fw, f"{r['pkg']}/{r['activity']}", prefix)
                sh(f"am force-stop {r['pkg']}")
            except Exception as e:
                raw['locale'][loc][f'error_{fw}'] = repr(e)
        json.dump(raw, open(f'{RES}/raw.json', 'w'), indent=1, ensure_ascii=False)
    print('=== talkback', flush=True)
    talkback_run(raw)
    json.dump(raw, open(f'{RES}/raw.json', 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
