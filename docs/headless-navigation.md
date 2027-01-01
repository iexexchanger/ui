# Build a single-choice list with custom markup

Use `behavior-listbox` to let someone pick one item from a visible list. You supply the
labels and styles. The directives manage focus, keyboard navigation and a selected string key.
Choose `select` or `combobox` when the field also needs a popup, forms integration or a
virtual viewport.

## Install the standalone directives

Run these commands from the Angular workspace root. Skip the first if the
[CLI is installed locally](installation-and-contracts.md#install-from-npm).
Skip `init` if you already have `iex-ui.config.json`, including after a one-off setup.

```sh
npm install --save-dev @iexexchanger/ui-cli
npm exec -- iex-ui init
```

Preview the files, then add the directives and install their dependencies.

```sh
npm exec -- iex-ui add behavior-listbox --save-base --dry-run
npm exec -- iex-ui add behavior-listbox --save-base
npm install
```

## Connect the selection to a signal

Create `city-choice.component.ts` next to the component that will display the list.
The example uses the default `@ui` alias. If you installed the full `behavior` item,
you can also import both directives from `@ui/core/behavior`.

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiListboxDirective, UiListboxOptionDirective } from '@ui/core/behavior/listbox';

/**
 * Keep the chosen city when filtering temporarily hides it. The parent supplies the layout
 * and selection styles while the list owns focus, keyboard input and accessible option IDs.
 */
@Component({
    selector: 'app-city-choice',
    imports: [UiListboxDirective, UiListboxOptionDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div uiListbox aria-label="City" [(value)]="city" class="cities">
            @for (item of cities(); track item.code) {
                <div [uiListboxOption]="item.code" [label]="item.name" [disabled]="item.disabled">
                    {{ item.name }}
                </div>
            }
        </div>
        <p>Selected city code: {{ city() }}</p>
    `,
    styles: `
        .cities {
            margin: 0.5rem;
        }
        .cities:focus-visible {
            outline: 2px solid var(--ring, currentColor);
            outline-offset: 3px;
        }
        [data-slot='listbox-option'] {
            padding: 0.75rem;
        }
        [data-highlighted] {
            outline: 1px dashed currentColor;
            outline-offset: -2px;
        }
        [aria-selected='true'] {
            font-weight: 600;
            text-decoration: underline;
        }
        [aria-disabled='true'] {
            text-decoration: line-through;
        }
    `,
})
export class CityChoiceComponent {
    protected readonly city = signal<string | null>('OSL');
    protected readonly cities = signal([
        { code: 'LIM', name: 'Lima', disabled: false },
        { code: 'PAR', name: 'Paris', disabled: true },
        { code: 'OSL', name: 'Oslo', disabled: false },
    ]);
}
```

Import `CityChoiceComponent` in the parent, add it to the parent's `imports` array and
place `<app-city-choice />` in its template. Run `npm start` and open that page.

## Verify the interaction

1. Tab into the list. The focus outline stays on the container. Oslo is selected and highlighted.
2. Press Arrow Up. The highlight skips Paris and moves to Lima. The selected code stays `OSL`.
3. Press Arrow Up again. The default stops at Lima. To wrap to Oslo, add `loop` on the list.
4. Press Enter on Lima. The selected code changes to `LIM`. Type `o` to highlight Oslo,
   then press Space to select it. Clicking Paris should leave `OSL` selected.
5. If you add filtering, hide the selected row while the list has focus. The first enabled option becomes active.
   The selected key survives a temporary absence. Restore the row to highlight it again if the
   user has made no other navigation choice.

Keep keys unique and stable across reordering. Use plain option content and place search fields,
links or row actions outside the list. The directives leave Tab and Escape to their container.
See [keyboard behavior and typeahead](angular-configuration.md#compose-an-unstyled-listbox).
