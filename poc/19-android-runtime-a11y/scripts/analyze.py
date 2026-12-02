#!/usr/bin/env python3
"""PoC 19: turn raw.json + uiautomator dumps into results.json and RESULTS.md.
Usage: analyze.py <results_dir>   |   analyze.py --selftest
ATF-like rules applied on the dumps (not Google's ATF itself): touch target >= 48dp,
missing label (EditText: hint or content-desc only, its value is not a label), duplicate labels,
content-desc on an editable field."""
import json, os, re, sys
import xml.etree.ElementTree as ET

EXPECT = {  # strings the app must show, per locale
    'en': {'main': ['Settings', 'Enable workflow'], 'settings': ['Server URL', 'Save the server address']},
    'fr': {'main': ['Réglages', 'Activer le workflow'], 'settings': ['Adresse du serveur', "Enregistrer l'adresse du serveur"]},
}
ROW_MAX_DP = 120  # ponytail: a focused node counts as "reaching" a control if it contains it and is at most a row tall


def parse(xml):
    try:
        root = ET.fromstring(xml)
    except ET.ParseError:
        return []
    out, parent = [], {}
    for p in root.iter():
        for c in p:
            parent[c] = p
    for n in root.iter('node'):
        x1, y1, x2, y2 = map(int, re.findall(r'-?\d+', n.get('bounds', '[0,0][0,0]')))
        d = dict(n.attrib)
        d.update(_el=n, x1=x1, y1=y1, x2=x2, y2=y2)
        out.append(d)
    return out


def load(rdir, fw, name):
    p = f'{rdir}/dumps/{fw}/{name}.xml'
    return parse(open(p).read()) if os.path.exists(p) else None


def t(n, k):
    return (n.get(k) or '').strip()


def is_edit(n):
    return 'EditText' in n.get('class', '')


def actionable(n):
    return is_edit(n) or any(n.get(k) == 'true' for k in ('clickable', 'checkable', 'long-clickable'))


def interactive_any(n):
    return any(n.get(k) == 'true' for k in ('clickable', 'checkable', 'focusable'))


def label(n):
    """What a screen reader can say for this node (own text/desc, else descendants' text/desc)."""
    kids = [' '.join(x for x in (c.get('content-desc', ''), c.get('text', '')) if x.strip())
            for c in n['_el'].iter('node') if c is not n['_el']]
    if is_edit(n):  # the value is not a label; a child text (Compose label) is
        return t(n, 'hint') or t(n, 'content-desc') or ' '.join(k for k in kids if k).strip()
    own = ' '.join(x for x in (t(n, 'content-desc'), t(n, 'text')) if x)
    if own:
        return own
    return ' '.join(k for k in kids if k).strip()


def dp(px, dens):
    return round(px / (dens / 160), 1)


def screen_stats(N, dens):
    if N is None:
        return None
    act = [n for n in N if actionable(n)]
    anyi = [n for n in N if interactive_any(n)]
    labels = [label(n) for n in act if label(n)]
    small = [{'label': label(n) or n['class'], 'w_dp': dp(n['x2'] - n['x1'], dens), 'h_dp': dp(n['y2'] - n['y1'], dens)}
             for n in act if (n.get('clickable') == 'true' or n.get('checkable') == 'true')
             and min(n['x2'] - n['x1'], n['y2'] - n['y1']) < 48 * dens / 160]
    return {
        'nodes': len(N),
        'interactive_any': len(anyi), 'interactive_any_labelled': sum(1 for n in anyi if label(n)),
        'actionable': len(act), 'actionable_own_label': sum(1 for n in act if t(n, 'text') or t(n, 'content-desc') or t(n, 'hint')),
        'actionable_labelled': len(labels),
        'atf_small_targets': small,
        'atf_missing_label': [{'class': n['class'], 'bounds': n['bounds']} for n in act if not label(n)],
        'atf_duplicate_labels': sorted({l for l in labels if labels.count(l) > 1}),
        'atf_editable_content_desc': sum(1 for n in act if is_edit(n) and t(n, 'content-desc')),
        'webviews': [{'text': t(n, 'text'), 'content-desc': t(n, 'content-desc'), 'children_nodes': sum(1 for _ in n['_el'].iter('node')) - 1}
                     for n in N if n.get('class') == 'android.webkit.WebView'],
    }


def is_toggle(n):  # Chromium exposes role=switch as a non-checkable ToggleButton
    return n.get('checkable') == 'true' or n.get('class', '').endswith(('ToggleButton', 'Switch', 'CheckBox'))


def toggles(N):
    return [{'class': n['class'], 'checkable': n.get('checkable'), 'checked': n.get('checked'), 'label': label(n),
             'text': t(n, 'text'), 'content-desc': t(n, 'content-desc'), 'clickable': n.get('clickable')}
            for n in (N or []) if is_toggle(n)]


def settings_checks(N):
    if N is None:
        return None
    edits = [n for n in N if is_edit(n)]
    save = [n for n in N if 'Save the server address' in (t(n, 'content-desc') + ' ' + t(n, 'text'))]
    e = edits[0] if edits else None
    src = None
    if e is not None:
        src = 'hint' if 'Server URL' in t(e, 'hint') else 'content-desc' if 'Server URL' in t(e, 'content-desc') \
            else 'child-text' if 'Server URL' in label(e) else 'sibling-text-only' if any('Server URL' in t(n, 'text') for n in N) else 'none'
    return {
        'edit_fields': len(edits),
        'url_field': {k: t(e, k) for k in ('class', 'text', 'hint', 'content-desc', 'focusable')} if e is not None else None,
        'url_field_label_source': src,
        'save_button_explicit_label': bool(save),
        'save_button': {k: t(save[0], k) for k in ('class', 'text', 'content-desc', 'clickable')} if save else None,
        # Compose puts the description on a child of the clickable node: look for an actionable node whose label has it.
        'save_button_actionable': any(actionable(n) and 'Save the server address' in label(n) for n in N),
    }


def contains_all(N, wanted):
    b = ' | '.join(f"{n.get('text', '')} {n.get('content-desc', '')} {n.get('hint', '')}" for n in (N or []))
    return {w: w.lower() in b.lower() for w in wanted}  # RN <Button> upper-cases titles


def keyboard(rdir, fw, key, dens):
    start = load(rdir, fw, f'nav-{key}-00')
    if start is None:
        return None
    targets = sorted([n for n in start if actionable(n)], key=lambda n: (n['y1'], n['x1']))
    seq, reached = [], []
    for i in range(0, 11):  # 00 = initial focus before any key press
        N = load(rdir, fw, f'nav-{key}-{i:02d}')
        if N is None:
            seq.append('dump-failed')
            continue
        f = [n for n in N if n.get('focused') == 'true']
        if not f:
            seq.append('(aucun)' if i == 0 else None)
            continue
        n = f[-1]  # deepest focused node
        seq.append(('[initial] ' if i == 0 else '') + (label(n) or n['class']))
        for j, a in enumerate(targets):
            cx, cy = (a['x1'] + a['x2']) / 2, (a['y1'] + a['y2']) / 2
            if n['x1'] <= cx <= n['x2'] and n['y1'] <= cy <= n['y2'] and dp(n['y2'] - n['y1'], dens) <= ROW_MAX_DP and j not in reached:
                reached.append(j)
    return {'focus_sequence': seq, 'targets': len(targets), 'reached': len(reached),
            'reached_in_visual_order': reached == sorted(reached) and len(reached) > 0,
            'target_labels': [label(a) for a in targets]}


def analyze(rdir):
    raw = json.load(open(f'{rdir}/raw.json'))
    dens = raw['device'].get('density_dpi') or 420
    out = {'date': raw['date'], 'device': raw['device'], 'locale_switch': raw.get('locale'),
           'talkback': raw.get('talkback'), 'apps': {}}
    for fw, r in raw['apps'].items():
        a = {k: r.get(k) for k in ('pkg', 'apk_bytes', 'install', 'cold_start_median_ms', 'pss_median_kb',
                                   'installed_code_kb', 'data_kb', 'alive_after_start', 'error', 'package_dump')}
        a['cold_start_ms'] = [s['total_ms'] for s in r.get('cold_starts', [])]
        a['launch_states'] = [s['launch_state'] for s in r.get('cold_starts', [])]
        a['pss_kb'] = r.get('pss_kb')
        a['crashed'] = bool(r.get('crash_log'))
        main, tog, sett = load(rdir, fw, 'en-main'), load(rdir, fw, 'en-main-toggled'), load(rdir, fw, 'en-settings')
        tb, ta = toggles(main), toggles(tog)
        a['a11y'] = {
            'main': screen_stats(main, dens), 'settings': screen_stats(sett, dens),
            'toggles': tb, 'toggle_nodes': len(tb), 'toggles_checkable': sum(1 for x in tb if x['checkable'] == 'true'),
            'toggle_state_change_exposed': bool(tb and ta and tb[0]['checked'] == 'false' and ta[0]['checked'] == 'true'),
            'toggle_explicit_label': sum(1 for x in tb if 'Enable workflow' in x['label']),
            'settings_checks': settings_checks(sett),
            'talkback_main': screen_stats(load(rdir, fw, 'talkback-main'), dens),
        }
        a['locale'] = {}
        for prefix, lang in (('en', 'en'), ('fr', 'fr'), ('en2', 'en')):
            res = {}
            for scr in ('main', 'settings'):
                N = load(rdir, fw, f'{prefix}-{scr}')
                res[scr] = contains_all(N, EXPECT[lang][scr]) if N is not None else 'no-dump'
            a['locale'][prefix] = res
        a['locale_ok'] = {p: all(isinstance(v, dict) and all(v.values()) for v in a['locale'][p].values()) for p in a['locale']}
        a['keyboard'] = {k: keyboard(rdir, fw, k, dens) for k in ('DPAD_DOWN', 'TAB')}
        lp = f'{rdir}/dumps/{fw}/talkback-logcat.txt'
        log = open(lp).read() if os.path.exists(lp) else None
        a['talkback_log_lines'] = sum(1 for l in log.splitlines() if l.strip() and not l.startswith('-----')) if log else None
        a['talkback_tts_not_ready'] = ('TTS is not ready' in log) if log else None
        out['apps'][fw] = a
    return out


def md(o):
    d = o['device']
    L = ['# Résultats PoC 19 (mesurés)', '',
         f"Date : {o['date']} · Android {d.get('android_release')} (API {d.get('api_level')}, {d.get('build_type')}) · "
         f"{d.get('model')} {d.get('abi')} · {d.get('density_dpi')} dpi · {d.get('size')}",
         f"Image : `system-images;android-{d.get('sysimg_source_properties', {}).get('AndroidVersion.ApiLevel')};{d.get('sysimg_source_properties', {}).get('SystemImage.TagId')};{d.get('sysimg_source_properties', {}).get('SystemImage.Abi')}` rév. {d.get('sysimg_source_properties', {}).get('Pkg.Revision')} · "
         f"{d.get('emulator_version')} · WebView {d.get('webview')} · {d.get('boot')}",
         f"TalkBack présent : {(o.get('talkback') or {}).get('present')} ({(o.get('talkback') or {}).get('accessibility_packages')})", '',
         '## Exécution', '',
         '| Candidat | Install | Démarrage à froid médiane (5) | PSS médiane (3) | Taille installée (code) | Données | Vivant après lancement | Crash |',
         '|---|---|---|---|---|---|---|---|']
    for fw, a in o['apps'].items():
        ins = a.get('install') or {}
        L.append(f"| {fw} | {'ok' if ins.get('ok') else 'ÉCHEC ' + str(ins.get('out') or a.get('error'))[:80]} ({ins.get('seconds')} s) | "
                 f"{a.get('cold_start_median_ms')} ms {a.get('cold_start_ms')} | "
                 f"{round(a['pss_median_kb'] / 1024, 1) if a.get('pss_median_kb') else None} MB | "
                 f"{round(a['installed_code_kb'] / 1024, 1) if a.get('installed_code_kb') else None} MB | "
                 f"{a.get('data_kb')} kB | {a.get('alive_after_start')} | {a.get('crashed')} |")
    L += ['', '## Arbre d\'accessibilité (en-US)', '',
          '| Candidat | Nœuds (accueil/réglages) | Interactifs* étiquetés (accueil) | Actionnables étiquetés (accueil/réglages) | Interrupteurs (nœuds / checkable) | État coché change après tap | Libellé explicite sur le nœud interrupteur | Bouton : libellé explicite (nœud actionnable) | Champ URL : source du libellé | Cibles < 48 dp | Sans libellé | Doublons | WebView |',
          '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
    for fw, a in o['apps'].items():
        x = a['a11y']
        m, s, sc = x['main'] or {}, x['settings'] or {}, x['settings_checks'] or {}
        small = len(m.get('atf_small_targets', [])) + len(s.get('atf_small_targets', []))
        miss = len(m.get('atf_missing_label', [])) + len(s.get('atf_missing_label', []))
        dup = m.get('atf_duplicate_labels', []) + s.get('atf_duplicate_labels', [])
        wv = ' / '.join(f"« {w['text'] or w['content-desc']} » ({w['children_nodes']} enfants)" for w in m.get('webviews') or []) or '-'
        L.append(f"| {fw} | {m.get('nodes')}/{s.get('nodes')} | {m.get('interactive_any_labelled')}/{m.get('interactive_any')} | "
                 f"{m.get('actionable_labelled')}/{m.get('actionable')} · {s.get('actionable_labelled')}/{s.get('actionable')} | "
                 f"{x['toggle_nodes']} / {x['toggles_checkable']} | {x['toggle_state_change_exposed']} | {x['toggle_explicit_label']}/3 | "
                 f"{sc.get('save_button_explicit_label')} ({sc.get('save_button_actionable')}) | {sc.get('url_field_label_source')} | {small} | {miss} | {len(dup)} | "
                 f"{wv} |")
    L += ['', '\\* interactifs = clickable, checkable ou focusable ; actionnables = clickable, checkable, long-clickable ou EditText.', '',
          '## Langue et clavier', '',
          '| Candidat | en-US | fr-FR | retour en-US | DPAD_DOWN : atteints / ordre | TAB : atteints / ordre |', '|---|---|---|---|---|---|']
    for fw, a in o['apps'].items():
        k = a['keyboard']
        f = lambda v: f"{v['reached']}/{v['targets']} / {'oui' if v['reached_in_visual_order'] else 'non'}" if v else 'pas de dump'
        lo = a['locale_ok']
        L.append(f"| {fw} | {lo.get('en')} | {lo.get('fr')} | {lo.get('en2')} | {f(k['DPAD_DOWN'])} | {f(k['TAB'])} |")
    tb = o.get('talkback') or {}
    L += ['', '## TalkBack et cibles tactiles', '',
          f"Service activé : `{tb.get('enabled_services')}`", '',
          '| Candidat | Démarrage à froid avec TalkBack (3 runs) | Actionnables étiquetés avec TalkBack actif | Log TalkBack : lignes / « TTS is not ready » | Cibles < 48 dp (libellé : l × h dp) |', '|---|---|---|---|---|']
    for fw, a in o['apps'].items():
        tm = a['a11y'].get('talkback_main') or {}
        small = [f"{x['label'][:28]} : {x['w_dp']}×{x['h_dp']}" for scr in ('main', 'settings') for x in ((a['a11y'].get(scr) or {}).get('atf_small_targets') or [])]
        L.append(f"| {fw} | {(tb.get('cold_start_ms_with_talkback') or {}).get(fw)} | {tm.get('actionable_labelled')}/{tm.get('actionable')} | "
                 f"{a.get('talkback_log_lines')} / {a.get('talkback_tts_not_ready')} | {'; '.join(small) or '-'} |")
    L += ['', '## Séquences de focus (état initial + 10 appuis)', '']
    for fw, a in o['apps'].items():
        for key, v in a['keyboard'].items():
            if v:
                L.append(f"- **{fw} {key}** : " + ' → '.join(str(s) for s in v['focus_sequence']))
    L.append('')
    return '\n'.join(L)


def selftest():
    xml = ('<?xml version="1.0"?><hierarchy><node class="android.widget.FrameLayout" bounds="[0,0][1080,2400]" '
           'clickable="false" checkable="false" focusable="false" text="" content-desc="">'
           '<node class="android.widget.Switch" bounds="[900,300][1000,340]" clickable="true" checkable="true" checked="false" '
           'focusable="true" text="" content-desc="Enable workflow A"/>'
           '<node class="android.widget.EditText" bounds="[0,500][1080,700]" clickable="true" checkable="false" focusable="true" '
           'text="http://x" hint="" content-desc=""/>'
           '<node class="android.view.View" bounds="[0,800][1080,1000]" clickable="true" checkable="false" focusable="true" text="" content-desc="">'
           '<node class="android.widget.TextView" bounds="[0,800][500,1000]" clickable="false" checkable="false" focusable="false" text="Save" content-desc=""/>'
           '</node></node></hierarchy>')
    s = screen_stats(parse(xml), 420)
    assert s['actionable'] == 3 and s['actionable_labelled'] == 2, s  # EditText value is not a label
    assert len(s['atf_small_targets']) == 1 and s['atf_small_targets'][0]['h_dp'] == 15.2, s
    assert len(s['atf_missing_label']) == 1 and s['atf_missing_label'][0]['class'].endswith('EditText'), s
    assert toggles(parse(xml))[0]['label'] == 'Enable workflow A'
    print('selftest ok')


if __name__ == '__main__':
    if sys.argv[1:] == ['--selftest']:
        selftest()
    else:
        rdir = sys.argv[1] if len(sys.argv) > 1 else 'results'
        o = analyze(rdir)
        json.dump(o, open(f'{rdir}/results.json', 'w'), indent=1, ensure_ascii=False)
        open(f'{rdir}/RESULTS.md', 'w').write(md(o))
        print(md(o))
