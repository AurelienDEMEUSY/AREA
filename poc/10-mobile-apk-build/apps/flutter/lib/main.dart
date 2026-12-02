import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'l10n/app_localizations.dart';

const workflows = ['GitHub → Discord', 'Gmail → Slack', 'Timer → Webhook'];

void main() => runApp(const MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Home(),
    ));

class Home extends StatefulWidget {
  const Home({super.key});
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  bool settings = false;
  final enabled = <String, bool>{};
  final url = TextEditingController();
  bool saved = false;

  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance()
        .then((p) => url.text = p.getString('serverUrl') ?? 'http://10.0.2.2:8080');
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context)!;
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
            TextButton(onPressed: () => setState(() => settings = false), child: Text(t.workflows)),
            TextButton(onPressed: () => setState(() => settings = true), child: Text(t.settings)),
          ]),
          if (!settings)
            for (final w in workflows)
              Semantics(
                label: t.toggleA11y(w),
                child: SwitchListTile(
                  title: Text(w),
                  value: enabled[w] ?? false,
                  onChanged: (v) => setState(() => enabled[w] = v),
                ),
              )
          else
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(children: [
                TextField(
                  controller: url,
                  keyboardType: TextInputType.url,
                  decoration: InputDecoration(labelText: t.serverUrl),
                  onChanged: (_) => setState(() => saved = false),
                ),
                const SizedBox(height: 12),
                Semantics(
                  label: t.saveA11y,
                  excludeSemantics: true,
                  button: true,
                  child: ElevatedButton(
                    onPressed: () async {
                      await (await SharedPreferences.getInstance()).setString('serverUrl', url.text);
                      setState(() => saved = true);
                    },
                    child: Text(t.save),
                  ),
                ),
                if (saved) Semantics(liveRegion: true, child: Text(t.saved)),
              ]),
            ),
        ]),
      ),
    );
  }
}
