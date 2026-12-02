import { Component, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { keyOf, tpl, type Step } from './model';

@Component({
  selector: 'li[app-reaction]',
  imports: [TranslatePipe, Combobox, ComboboxPopup, ComboboxWidget, Listbox, Option],
  host: { class: 'card', 'data-testid': 'reaction' },
  template: `
    <h3>{{ 'reaction' | translate: { n: n() } }} — {{ 'reactionDesc' | translate }}</h3>
    <div class="row">
      <span [id]="'lbl-' + step().id">{{ 'source' | translate }}</span>
      <div ngCombobox #cb="ngCombobox" [(expanded)]="open" [attr.aria-labelledby]="'lbl-' + step().id">
        {{ value() ? tpl(value()!) : ('choose' | translate) }} <span aria-hidden="true">▾</span>
      </div>
      <ng-template ngComboboxPopup [combobox]="cb">
        <div ngComboboxWidget ngListbox #lb="ngListbox" focusMode="activedescendant" selectionMode="explicit"
          [activeDescendant]="lb.activeDescendant()"
          [value]="value() ? [value()!] : []" (valueChange)="pick($event)">
          @for (k of upstream(); track k) { <div ngOption [value]="k" [label]="tpl(k)">{{ tpl(k) }}</div> }
        </div>
      </ng-template>
      <button type="button" (click)="remove.emit()">{{ 'remove' | translate: { n: n() } }}</button>
    </div>
    @if (value()) { <p>→ <code class="preview" data-testid="mapping-preview">{{ tpl(value()!) }}</code></p> }
    <p>{{ 'publishes' | translate }} <code>{{ keyOf(step()) }}</code></p>
  `,
})
export class Reaction {
  step = input.required<Step>();
  n = input.required<number>();
  upstream = input.required<string[]>();
  value = input<string>();
  map = output<string>();
  remove = output<void>();
  open = signal(false);
  tpl = tpl;
  keyOf = keyOf;
  pick(v: string[]) { if (v[0]) this.map.emit(v[0]); this.open.set(false); }
}
