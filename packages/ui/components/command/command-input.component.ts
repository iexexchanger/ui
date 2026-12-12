import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { inputSizeVariants } from '../input/input.variants';
import type { UiInputSize } from '../input/input.types';
import { UiCommandComponent } from './command.component';

/**
 * Provides combobox semantics and keyboard selection for command search. A decorative magnifier
 * inherits the input's size and color without loading an icon library and renderer into a lazy
 * palette. An empty result reports a collapsed combobox with no reference to an empty listbox.
 */
@Component({
    selector: 'ui-command-input',
    template: `
        <span
            class="flex size-4 shrink-0 items-center justify-center text-muted-foreground"
            aria-hidden="true"
        >
            <svg
                class="size-[var(--ui-input-icon-size)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                focusable="false"
            >
                <circle cx="10.5" cy="10.5" r="7.5" />
                <path d="m16 16 5 5" />
            </svg>
        </span>

        <input
            #searchInput
            [attr.aria-label]="ariaLabel() ?? placeholder()"
            [value]="command.getSearchValue()"
            [attr.placeholder]="placeholder()"
            [disabled]="disabled()"
            [class]="inputClass()"
            autocomplete="off"
            autocorrect="off"
            spellcheck="false"
            type="text"
            role="combobox"
            [attr.aria-expanded]="command.getAriaControls() ? 'true' : 'false'"
            aria-autocomplete="list"
            [attr.aria-controls]="command.getAriaControls()"
            [attr.aria-activedescendant]="command.getActiveDescendantId()"
            (input)="command.setSearchValue(searchInput.value)"
            (keydown)="command.onInputKeydown($event)"
        />
    `,
    styles: [`
        :host {
            display: flex;
        }
    `],
    host: {
        'data-slot': 'command-input',
        '[attr.data-size]': 'size()',
        '[attr.aria-label]': 'null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandInputComponent {
    /**
     * Root command palette.
     */
    protected readonly command = inject(UiCommandComponent);

    /**
     * Placeholder shown when the input is empty.
     */
    readonly placeholder = input<string>($localize`:@@uiCommand.searchPlaceholder:Введите команду или поисковый запрос`);

    /**
     * Whether the input is disabled.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Sizes the search row and icon using the shared Input scale. The default height is 40 px. Use
     * a compact size explicitly.
     */
    readonly size = input<UiInputSize>('default');

    /**
     * Names the native search field. Prefer a visible label to a placeholder for a persistent
     * accessible name.
     */
    readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });

    /**
     * Wrapper classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex h-[var(--ui-input-control-height)] items-center gap-2 border-b px-[var(--ui-input-padding-x)]',
            inputSizeVariants(this.size()),
            this.className(),
        );
    });

    /**
     * Native input classes.
     */
    protected readonly inputClass = computed<string>(() => {
        return cn(
            'h-full w-full min-w-0 bg-transparent py-0 text-base outline-none md:text-[length:var(--ui-input-font-size)]',
            'placeholder:text-muted-foreground',
            'disabled:cursor-not-allowed disabled:opacity-50',
        );
    });

}
