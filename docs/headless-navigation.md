# Build a single-choice list with custom markup

Install `behavior-listbox` for an inline choice of one string value. Use `select` or
`combobox` when the field also needs a popup, forms integration or a virtual viewport.
All three use the same arrow navigation rules while each control owns its focus behavior.

## Install the standalone directives

Run these commands in the iEX UI checkout for an [initialized Angular app](installation-and-contracts.md).
Replace `../my-app` with the project directory and install any dependencies the CLI adds.

```sh
pnpm run cli add behavior-listbox --cwd ../my-app --dry-run
pnpm run cli add behavior-listbox --cwd ../my-app
```

The narrow import below works with the default alias. An app that already installs
`behavior` can use the same directives from `@ui/core/behavior`.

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

## Verify the interaction

1. Tab into the list. The focus outline stays on the container. Oslo is selected and highlighted.
2. Press Arrow Up. The highlight skips Paris and moves to Lima. Oslo stays selected until you press
   Enter, Space or click another enabled option.
3. Press Arrow Up again. The default stops at Lima. To wrap to Oslo, add `loop` on the list.
4. Filter out the selected row while the list has focus. The first enabled option becomes active.
   The selected key survives a temporary absence. Restore the row to highlight it again if the
   user has made no other navigation choice.

Keep keys unique and stable across reordering. Use plain option content and place search fields,
links or row actions outside the list. The directives leave Tab and Escape to their container.
See [keyboard behavior and typeahead](angular-configuration.md#compose-an-unstyled-listbox).
