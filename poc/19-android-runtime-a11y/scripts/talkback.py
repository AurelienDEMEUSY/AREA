#!/usr/bin/env python3
"""PoC 19 extension, inside the emulator container: record what TalkBack SPEAKS in each app.
TTS = eSpeak NG (pinned APK). Speech is read from TalkBack's own verbose log
("SpeechControllerImpl: Speaking fragment text=...") once pref_log_level is set to VERBOSE (2).
Navigation = TalkBack keyboard shortcuts (Alt+Right next item, Alt+Enter click), written as kernel events with
`sendevent` on the emulator keyboard: events injected with `input` (keyevent, keycombination, swipe, tap) never reach
TalkBack on this image (checked: no TalkBack log line at all), kernel events do.
Writes /results/talkback.json, /results/TALKBACK.md, /results/logs/*.txt, /results/dumps/<fw>/*.xml."""
import json, os, re, sys, time
from measure import adb, sh, dump, nodes, start, set_locale, wait_dump, is_settings, is_toggle, RES

APPS = sys.argv[1:] or ['expo', 'rncli', 'flutter', 'kotlin', 'capacitor']
TB = 'com.google.android.marvin.talkback'
TB_SVC = f'{TB}/com.google.android.marvin.talkback.TalkBackService'
TB_PREFS = f'/data/user_de/0/{TB}/shared_prefs/{TB}_preferences.xml'
ESPEAK, ESPEAK_APK = 'com.reecedunn.espeak', '/results/tts/espeak-1.52.0-signed.apk'
SPEAK = re.compile(r'Speaking fragment text="(.*?)", utteranceId=')  # ponytail: one log line per fragment; a fragment containing a newline would be cut (none seen here)
NOT_READY = 'TTS is not ready'
KEY_ALT, KEY_RIGHT, KEY_ENTER = 56, 106, 28  # linux input codes
QUIET_S, MAX_WAIT_S = 2.5, 25  # a step ends once the speech queue is idle for QUIET_S (covers the delayed usage hint)
SILENT_S = 6  # a step with no speech at all is declared silent after this
MAX_STOPS = 14
os.makedirs(f'{RES}/logs', exist_ok=True)


def tb_log():
    keep = ('SpeechController', 'TextToSpeech', 'KEY_COMBO', 'PerformActionUtils')  # verbose TalkBack is ~100 lines/step
    return '\n'.join(l for l in sh('logcat -d').splitlines() if 'talkback' in l and any(k in l for k in keep))


KBD = None


def combo(*codes):
    """Press codes in order, release in reverse: one shell call, so the chord is held as a real keyboard would."""
    ev = [f'sendevent {KBD} 1 {c} 1; sendevent {KBD} 0 0 0' for c in codes]
    ev += [f'sendevent {KBD} 1 {c} 0; sendevent {KBD} 0 0 0' for c in reversed(codes)]
    return '; '.join(ev)


def keyboard():
    out = sh('getevent -pl')
    dev = re.findall(r'add device \d+: (\S+)\s+name:\s+"([^"]+)"', out)
    return next(d for d, name in dev if 'keyboard' in name.lower())


def said(log):
    return SPEAK.findall(log)


NEXT, CLICK = (KEY_ALT, KEY_RIGHT), (KEY_ALT, KEY_ENTER)


def settle(t0=None):
    """Wait until TalkBack has spoken everything (queue idle and log unchanged for QUIET_S), return its log."""
    t0, last, since = t0 or time.time(), None, time.time()
    while time.time() - t0 < MAX_WAIT_S:
        time.sleep(0.5)
        log = tb_log()
        if log != last:
            last, since = log, time.time()
        if 'Speaking fragment' in log:
            idle = log.rfind('stopping speech queue') > log.rfind('Speaking fragment')
        else:
            idle = time.time() - t0 > SILENT_S
        if idle and time.time() - since >= QUIET_S:
            break
    return last or ''


def step(keys):
    """Press one TalkBack shortcut, return what TalkBack spoke because of it (log cleared before)."""
    sh('logcat -c')
    t0 = time.time()
    sh(combo(*keys))
    log = settle(t0)
    return {'action': 'Alt+Right' if keys == NEXT else 'Alt+Enter', 'said': said(log), 'not_ready': NOT_READY in log, 'log': log}


def talkback(on):
    sh(f'settings put secure enabled_accessibility_services {TB_SVC if on else chr(34) * 2}')
    sh(f'settings put secure accessibility_enabled {1 if on else 0}')
    time.sleep(6 if on else 3)


def voices(xml):
    """Number shown under "Voices installed" in the eSpeak app (0 until its data is unpacked, asynchronously)."""
    texts = [n.get('text', '') for n in nodes(xml) if n.get('text')]
    i = texts.index('Voices installed') if 'Voices installed' in texts else -1
    return int(texts[i + 1]) if 0 <= i < len(texts) - 1 and texts[i + 1].isdigit() else 0


def setup(raw):
    """eSpeak NG as default TTS, TalkBack verbose log, then prove speech on a known string ("TalkBack on")."""
    global KBD
    s = raw['setup'] = {}
    KBD = s['keyboard_device'] = keyboard()
    sh('logcat -G 16M')
    s['install'] = adb('install', '-r', '-g', '--bypass-low-target-sdk-block', ESPEAK_APK, timeout=300).strip()[-300:]
    s['espeak_package'] = re.findall(r'(versionName=\S+|targetSdk=\d+)', sh(f'dumpsys package {ESPEAK}'))[:2]
    # Voice data ships inside the APK (no network) but is only unpacked by its installer activity; launching the app
    # alone did not trigger it in the scripted run (0 voices, "TTS is not ready"). Start the installer, wait for the
    # data, then read "Voices installed" in the app as evidence.
    sh(f'am start -W -a android.speech.tts.engine.INSTALL_TTS_DATA -n {ESPEAK}/.DownloadVoiceData')
    for _ in range(60):
        if 'ok' in sh(f'test -f /data/user_de/0/{ESPEAK}/app_voices/espeak-ng-data/phondata && echo ok'):
            break
        time.sleep(2)
    time.sleep(5)
    s['espeak_data_size'] = sh(f'du -sh /data/user_de/0/{ESPEAK}/app_voices').split('\t')[0].strip()
    sh(f'am start -W -S -n {ESPEAK}/.eSpeakActivity')
    s['espeak_voices'] = voices(wait_dump('espeak', 'espeak', lambda x: voices(x) > 0, timeout=60))
    sh('input keyevent HOME')
    s['tts_default_synth_before'] = sh('settings get secure tts_default_synth').strip()
    sh(f'settings put secure tts_default_synth {ESPEAK}')
    s['tts_default_synth'] = sh('settings get secure tts_default_synth').strip()
    sh(f'pm grant {TB} android.permission.POST_NOTIFICATIONS')  # else a permission dialog covers the app
    # First enable creates TalkBack's prefs file; then set VERBOSE (2) log level while it is off.
    talkback(True)
    talkback(False)
    sh(f'am force-stop {TB}')
    sh(f"sed -e '/pref_log_level/d' -e 's#<map>#<map>\\n    <string name=\"pref_log_level\">2</string>#' {TB_PREFS}"
       f' > /data/local/tmp/p.xml && cat /data/local/tmp/p.xml > {TB_PREFS}')  # cat keeps owner and SELinux label
    s['pref_log_level'] = re.findall(r'pref_log_level">(\d+)', sh(f'cat {TB_PREFS}'))
    # Known-string check: enabling TalkBack must now log 'Speaking fragment text="TalkBack on"'.
    sh('logcat -c')
    talkback(True)
    log = tb_log()
    open(f'{RES}/logs/verify-enable.txt', 'w').write(log)
    synth = [l for l in sh('logcat -d').splitlines() if 'nativeSynthesize' in l or 'utterance completed' in l]
    s['verify'] = {'said': said(log), 'not_ready_seen': NOT_READY in log,
                   'espeak_synthesize_calls': sum('nativeSynthesize' in l for l in synth),
                   'utterances_completed': sum('utterance completed' in l for l in synth)}
    # "TTS is not ready" can appear for the very first item while the engine binds; what counts is that it is spoken.
    s['speech_ok'] = 'TalkBack on' in s['verify']['said'] and s['verify']['espeak_synthesize_calls'] > 0


def relaunch(comp):
    sh('logcat -c')
    start(comp)
    return said(settle())


def save(tag, steps):
    with open(f'{RES}/logs/{tag}.txt', 'w') as f:
        for i, s in enumerate(steps):
            f.write(f'### step {i + 1}: {s["action"]} -> {s["said"]}\n{s["log"]}\n')


def slim(s):
    return {k: s[k] for k in ('action', 'said', 'not_ready')}


def checked(fw, name):
    """Checked state of every toggle on screen, top to bottom (the GitHub row is the first)."""
    return [(n.get('class', '').split('.')[-1], n.get('checkable'), n.get('checked')) for n in nodes(dump(fw, name)) if is_toggle(n)]


def walk(tag, first):
    """Alt+Right until TalkBack comes back to an already spoken stop (wrap) or stays silent twice.
    first = what TalkBack said when the screen appeared (it puts focus on the first item by itself)."""
    steps, seen, silent = [], [first], 0
    for _ in range(MAX_STOPS):
        s = step(NEXT)
        steps.append(s)
        silent = 0 if s['said'] else silent + 1
        if silent >= 2 or (s['said'] and s['said'] in seen):
            break
        seen.append(s['said'])
    save(tag, steps)
    return [slim(s) for s in steps]


def focus(comp, pattern, nth=1, restart=True):
    """(Relaunch, then) Alt+Right until the nth stop whose utterance matches `pattern`; return that utterance.
    restart=False keeps the app state; it relies on the uiautomator dump just before having reset TalkBack's focus."""
    if restart:
        relaunch(comp)
    hits = 0
    for _ in range(MAX_STOPS):
        s = step(NEXT)
        hits += bool(re.search(pattern, ' '.join(s['said']), re.I))
        if hits == nth:
            return s['said']
    return None


def run_app(fw, r, loc, screens):
    comp, out, lang = f"{r['pkg']}/{r['activity']}", {}, loc[:2]
    out['launch_said'] = relaunch(comp)
    out['main'] = walk(f'{fw}-{lang}-main', out['launch_said'])
    # Toggle: the switch is the last stop of the GitHub row in every app. Focus it, click, read the state from a dump,
    # twice (on, then back off without restarting the app, so focus2 shows how the NEW state is spoken).
    # No dump between focus and click: uiautomator reconnects TalkBack and resets its focus.
    n = sum('GitHub' in ' '.join(s['said']) for s in out['main'])
    if n:
        t, clicks = {'checked_before': checked(fw, f'{lang}-tb-toggle-0')}, []
        for k in (1, 2):
            t[f'focus{k}_said'] = focus(comp, 'GitHub', n, restart=k == 1)
            c = step(CLICK)
            clicks.append(c)
            t[f'click{k}_said'], t[f'checked_after_click{k}'] = c['said'], checked(fw, f'{lang}-tb-toggle-{k}')
        out['toggle'] = t
        save(f'{fw}-{lang}-toggle', clicks)
    if 'settings' in screens:  # reach the Settings tab the TalkBack way: next item until it is spoken, then click
        f = focus(comp, 'settings|réglages')
        if f:
            out['open_settings'] = {'focused_said': f, 'click_said': step(CLICK)['said']}
        xml = wait_dump(fw, f'{lang}-tb-settings', is_settings, timeout=10)
        out['settings_screen_ok'] = is_settings(xml)
        if out['settings_screen_ok']:
            out['settings'] = walk(f'{fw}-{lang}-settings', out['open_settings']['click_said'])
    sh(f"am force-stop {r['pkg']}")
    return out


def app_info(fw):
    b = open(f'/apks/{fw}.badging.txt').read()
    return {'pkg': re.search(r"package: name='([^']+)'", b).group(1),
            'activity': re.search(r"launchable-activity: name='([^']+)'", b).group(1)}


def report(raw):
    """TALKBACK.md: every utterance, in order, as measured (no interpretation)."""
    j = lambda said: ' / '.join(said) if said else '(silence)'
    s = raw['setup']
    L = [f"# TalkBack : énoncés mesurés (PoC 19)\n\nDate : {raw['date']} · TalkBack {raw.get('talkback_version')} · "
         f"TTS `{s.get('tts_default_synth')}` {s.get('espeak_package')} · voix eSpeak installées : {s.get('espeak_voices')}",
         f"\nVérification sur une chaîne connue (activation de TalkBack) : {s.get('verify')} → **speech_ok={s.get('speech_ok')}**",
         '\nUne ligne = un appui (Alt+→ élément suivant, Alt+Entrée activer) ; fragments séparés par « / ».']
    for key, r in raw['runs'].items():
        L.append(f'\n## {key}\n')
        if 'error' in r:
            L.append(f"Erreur : {r['error']}")
            continue
        L.append(f"- au lancement : {j(r.get('launch_said'))}")
        for i, st in enumerate(r.get('main', []), 1):
            L.append(f"- accueil {i} ({st['action']}) : {j(st['said'])}")
        t = r.get('toggle')
        if t:
            L.append(f"- interrupteur GitHub, état avant (classe, checkable, checked) : {t['checked_before']}")
            for k in (1, 2):
                L.append(f"- focus {k} : {j(t.get(f'focus{k}_said'))} → Alt+Entrée : {j(t.get(f'click{k}_said'))} "
                         f"→ état après : {t.get(f'checked_after_click{k}')}")
        if 'open_settings' in r:
            L.append(f"- ouverture des réglages : {j(r['open_settings']['focused_said'])} → Alt+Entrée : {j(r['open_settings']['click_said'])}")
        for i, st in enumerate(r.get('settings', []), 1):
            L.append(f"- réglages {i} ({st['action']}) : {j(st['said'])}")
    open(f'{RES}/TALKBACK.md', 'w').write('\n'.join(L) + '\n')


def main():
    raw = {'date': time.strftime('%Y-%m-%dT%H:%M:%S'), 'apps': {}, 'runs': {}}
    apps = {}
    for fw in APPS:
        apps[fw] = app_info(fw)
        apps[fw]['install'] = 'Success' in adb('install', '-r', '-g', f'/apks/{fw}.apk', timeout=600)
    raw['apps'] = apps
    raw['talkback_version'] = re.findall(r'versionName=\S+', sh(f'dumpsys package {TB}'))[:1]
    setup(raw)
    json.dump(raw, open(f'{RES}/talkback.json', 'w'), indent=1, ensure_ascii=False)
    if not raw['setup']['speech_ok']:
        print('speech capture not working, see talkback.json/setup', flush=True)
    for loc, screens in (('en-US', ('main', 'settings')), ('fr-FR', ('main',))):
        if loc != 'en-US':
            talkback(False)
            raw[f'locale_{loc}'] = set_locale(loc)
            talkback(True)
        for fw, r in apps.items():
            if not r['install']:
                continue
            print(f'=== {fw} {loc}', flush=True)
            try:
                raw['runs'][f'{fw}/{loc}'] = run_app(fw, r, loc, screens)
            except Exception as e:  # recorded, never fatal
                raw['runs'][f'{fw}/{loc}'] = {'error': repr(e)}
            json.dump(raw, open(f'{RES}/talkback.json', 'w'), indent=1, ensure_ascii=False)
    talkback(False)
    raw['end'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    json.dump(raw, open(f'{RES}/talkback.json', 'w'), indent=1, ensure_ascii=False)
    report(raw)


if __name__ == '__main__':
    main()
