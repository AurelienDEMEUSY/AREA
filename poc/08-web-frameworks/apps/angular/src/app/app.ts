import { Component, computed, effect, inject, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Reaction } from './reaction';
import { en, fr } from './i18n';
import { TRIGGER_KEYS, keyOf, type Step } from './model';

@Component({
  selector: 'app-root',
  imports: [TranslatePipe, Reaction],
  template: `
    <main>
      <header>
        <h1>{{ 'title' | translate }}</h1>
        <button type="button" [lang]="lang() === 'en' ? 'fr' : 'en'" (click)="toggle()">{{ 'switchLang' | translate }}</button>
      </header>
      <form novalidate (submit)="save($event)">
        <div class="row">
          <label for="wf-name">{{ 'name' | translate }}</label>
          <input id="wf-name" [value]="name()" (input)="name.set($any($event.target).value)" required
            [attr.aria-invalid]="invalid() ? 'true' : null" [attr.aria-describedby]="invalid() ? 'wf-name-error' : null" />
          <button type="submit">{{ 'save' | translate }}</button>
        </div>
        @if (invalid()) { <p id="wf-name-error" class="error">{{ 'nameRequired' | translate }}</p> }
      </form>
      <section class="card" aria-labelledby="trigger-title">
        <h2 id="trigger-title">{{ 'trigger' | translate }} — {{ 'triggerDesc' | translate }}</h2>
        <p>{{ 'publishes' | translate }} @for (k of triggerKeys; track k) { <code>{{ k }} </code> }</p>
      </section>
      <ol data-testid="chain">
        @for (s of chain(); track s.id; let i = $index) {
          <li app-reaction [step]="s" [n]="i + 1" [value]="map()[s.id]" [upstream]="upstreamOf(i)"
            (map)="setMap(s.id, $event)" (remove)="remove(chain, s)"></li>
        }
      </ol>
      <div class="row">
        <button type="button" (click)="add(chain)">{{ 'addReaction' | translate }}</button>
        @if (!cond()) { <button type="button" (click)="cond.set({ yes: [], no: [] })">{{ 'addCondition' | translate }}</button> }
      </div>
      @if (cond(); as c) {
        <section class="card" aria-labelledby="cond-title">
          <h3 id="cond-title">{{ 'condition' | translate }}</h3>
          <div class="branches">
            @for (b of branches; track b.key) {
              <section class="branch" role="group" [attr.aria-labelledby]="'b-' + b.key">
                <h4 [id]="'b-' + b.key">{{ b.label | translate }}</h4>
                @if (c[b.key].length) {
                  <ol>
                    @for (s of c[b.key]; track s.id; let i = $index) {
                      <li app-reaction [step]="s" [n]="i + 1" [value]="map()[s.id]" [upstream]="mainKeys()"
                        (map)="setMap(s.id, $event)" (remove)="removeFromBranch(b.key, s)"></li>
                    }
                  </ol>
                } @else { <p>{{ 'emptyBranch' | translate }}</p> }
                <button type="button" (click)="addToBranch(b.key)">{{ b.add | translate }}</button>
              </section>
            }
          </div>
          <button type="button" (click)="cond.set(null)">{{ 'removeCondition' | translate }}</button>
        </section>
      }
      <p role="status" class="sr-only">{{ status() }}</p>
    </main>
  `,
})
export class App {
  private i18n = inject(TranslateService);
  triggerKeys = TRIGGER_KEYS;
  branches = [{ key: 'yes', label: 'ifTrue', add: 'addToTrue' }, { key: 'no', label: 'ifFalse', add: 'addToFalse' }] as const;
  lang = signal<'en' | 'fr'>('en');
  name = signal('');
  chain = signal<Step[]>([{ id: 1 }]);
  cond = signal<{ yes: Step[]; no: Step[] } | null>(null);
  map = signal<Record<number, string>>({});
  submitted = signal(false);
  status = signal('');
  invalid = computed(() => this.submitted() && !this.name().trim());
  mainKeys = computed(() => [...TRIGGER_KEYS, ...this.chain().map(keyOf)]);
  private nextId = 2;

  constructor() {
    this.i18n.setTranslation('en', en);
    this.i18n.setTranslation('fr', fr);
    effect(() => { document.documentElement.lang = this.lang(); this.i18n.use(this.lang()); });
  }
  toggle() { this.lang.set(this.lang() === 'en' ? 'fr' : 'en'); }
  upstreamOf(i: number) { return [...TRIGGER_KEYS, ...this.chain().slice(0, i).map(keyOf)]; }
  setMap(id: number, k: string) { this.map.update((m) => ({ ...m, [id]: k })); }
  add(list = this.chain) {
    list.update((s) => [...s, { id: this.nextId++ }]);
    this.status.set(this.i18n.instant('added', { n: list().length }));
  }
  remove(list = this.chain, s: Step) { list.update((l) => l.filter((x) => x !== s)); this.status.set(this.i18n.instant('removed')); }
  addToBranch(b: 'yes' | 'no') {
    const c = this.cond()!;
    this.cond.set({ ...c, [b]: [...c[b], { id: this.nextId++ }] });
    this.status.set(this.i18n.instant('added', { n: c[b].length + 1 }));
  }
  removeFromBranch(b: 'yes' | 'no', s: Step) {
    const c = this.cond()!;
    this.cond.set({ ...c, [b]: c[b].filter((x) => x !== s) });
    this.status.set(this.i18n.instant('removed'));
  }
  save(e: Event) {
    e.preventDefault();
    this.submitted.set(true);
    this.status.set(this.name().trim() ? this.i18n.instant('saved') : '');
  }
}
