import {
    DestroyRef,
    Directive,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChildren,
    inject,
    input,
    linkedSignal,
    model,
    signal,
} from '@angular/core';
import type { OnInit } from '@angular/core';
import { UiIdGenerator } from '../../utils/id-generator';
import { ownsContainerNavigation } from '../../utils/keyboard';
import { revealListItem } from '../../utils/scroll-list-item';
import { UI_TYPEAHEAD_FACTORY, isUiTypeaheadKey } from '../../utils/typeahead';
import { adjacentOptionIndex } from '../../utils/virtual-list';

/**
 * Unstyled, single-selection listbox. Focus stays on the host while aria-activedescendant points
 * to an enabled option. Navigation changes only the highlight. The application owns the option
 * markup and must give the listbox a name and visible focus style. A temporarily filtered
 * selection stays in the model until the user commits another option.
 */
@Directive({
    selector: '[uiListbox]',
    host: {
        role: 'listbox',
        'data-slot': 'listbox',
        '[attr.tabindex]': 'disabled() ? -1 : 0',
        '[attr.aria-disabled]': 'disabled() ? "true" : null',
        '[attr.aria-activedescendant]': 'active()?.optionId() ?? null',
        '(focus)': 'onFocus()',
        '(blur)': 'onBlur()',
        '(keydown)': 'onKeydown($event)',
    },
})
export class UiListboxDirective {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly typeahead = inject(UI_TYPEAHEAD_FACTORY)();
    private readonly children = contentChildren(UiListboxOptionDirective, { descendants: true });

    /**
     * The selected option key, or null for no selection. Two-way binding emits only when the user
     * commits a different option by clicking or pressing Enter or Space.
     */
    readonly value = model<string | null>(null);

    /**
     * Excludes the list from sequential navigation and blocks selection. Off by default.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Wrap arrow navigation at the first and last available options. Off by default.
     */
    readonly loop = input(false, { transform: booleanAttribute });

    private readonly focused = signal(false);
    private readonly highlight = linkedSignal(() => this.value());
    private readonly enabled = computed(() => {
        const keys = new Set<string>();
        return this.children().filter((option) => {
            if (option.owner !== this || !option.initialized()) {
                return false;
            }
            const value = option.value();
            if (keys.has(value)) {
                throw new Error('Listbox option values must be unique within a list.');
            }
            keys.add(value);
            return !option.disabled();
        });
    });

    /**
     * A selected value can temporarily be absent during filtering. Use the first available
     * descendant for keyboard navigation without rewriting the external model.
     */
    readonly active = computed(() => {
        if (!this.focused() || this.disabled()) {
            return null;
        }
        const items = this.enabled();
        const key = this.highlight();
        return items.find((item) => item.value() === key) ?? items[0] ?? null;
    });

    /**
     * Reveal only the active row inside the list itself. The after-render callback is browser-only.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.typeahead.reset());
        afterRenderEffect(() => {
            if (this.disabled()) {
                this.typeahead.reset();
                return;
            }
            const item = this.active();
            if (item) {
                revealListItem(item.element, 'listbox');
            }
        });
    }

    /**
     * On each entry restore the selected option before starting a new search sequence.
     */
    protected onFocus(): void {
        this.highlight.set(this.value());
        this.focused.set(true);
    }

    /**
     * Discard the uncommitted navigation position and pending typeahead timeout.
     */
    protected onBlur(): void {
        this.focused.set(false);
        this.typeahead.reset();
    }

    /**
     * Commit a pointer or keyboard choice. Ignore disabled and removed items, including an event
     * dispatched from an outdated projected view.
     */
    choose(option: UiListboxOptionDirective): void {
        if (this.disabled() || !this.enabled().includes(option)) {
            return;
        }
        this.host.focus({ preventScroll: true });
        this.typeahead.reset();
        this.highlight.set(option.value());
        this.value.set(option.value());
    }

    /**
     * Handle only committed, unmodified navigation keys and printable typeahead keys. Unmatched
     * printable input, nested control shortcuts and IME composition keep their native behavior.
     * Hitting a blocked edge must leave a temporarily filtered highlight intact.
     */
    protected onKeydown(event: KeyboardEvent): void {
        const active = this.active();
        if (!active || event.target !== this.host || event.defaultPrevented) {
            return;
        }
        const enabled = this.enabled();
        const index = enabled.indexOf(active);
        const key = event.key;
        if (
            isUiTypeaheadKey(event) &&
            (key !== ' ' || (!event.shiftKey && this.typeahead.active()))
        ) {
            const match = this.typeahead(
                key,
                enabled.map((item) => item.label()),
                index,
            );
            if (match >= 0 && enabled[match]) {
                this.highlight.set(enabled[match].value());
                event.preventDefault();
                return;
            }
            // A space can continue a multiword prefix. Otherwise it selects the highlight.
            if (key !== ' ') return;
        }
        if (!ownsContainerNavigation(event, this.host)) {
            return;
        }
        if (key === 'Enter' || key === ' ') {
            event.preventDefault();
            this.choose(active);
            return;
        }
        let next: number | undefined;
        switch (key) {
            case 'ArrowDown':
            case 'ArrowUp':
                next = adjacentOptionIndex(
                    index,
                    enabled.length,
                    key === 'ArrowDown' ? 1 : -1,
                    this.loop(),
                );
                break;
            case 'Home':
                next = 0;
                break;
            case 'End':
                next = enabled.length - 1;
                break;
            default:
                return;
        }
        event.preventDefault();
        this.typeahead.reset();
        if (next !== undefined) {
            this.highlight.set(enabled[next].value());
        }
    }
}

/**
 * Projects a named option into the nearest uiListbox. Provide plain presentational content only.
 * The parent owns focus and selection, so each option stays out of the tab order. Dynamic
 * options join keyboard navigation once Angular has supplied their required inputs.
 */
@Directive({
    selector: '[uiListboxOption]',
    host: {
        role: 'option',
        'data-slot': 'listbox-option',
        '[id]': 'optionId()',
        '[attr.aria-label]': 'label()',
        '[attr.aria-disabled]': 'disabled() || owner.disabled() ? "true" : null',
        '[attr.aria-selected]': 'owner.value() === value()',
        '[attr.data-highlighted]': 'owner.active() === this ? "true" : null',
        '(click)': 'onClick($event)',
    },
})
export class UiListboxOptionDirective implements OnInit {
    readonly owner = inject(UiListboxDirective);
    readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-listbox-option-');
    private readonly initializedState = signal(false);
    readonly initialized = this.initializedState.asReadonly();

    /**
     * Unique option key. Keep it stable when translating or reordering options.
     */
    readonly value = input.required<string>({ alias: 'uiListboxOption' });

    /**
     * Accessible name and typeahead search text, including options with custom visual content.
     */
    readonly label = input.required<string>();

    /**
     * Explicit DOM ID. Omission generates an application-scoped fallback for hydration.
     */
    readonly id = input<string | null>(null);

    /**
     * Excludes an unavailable option from selection and keyboard navigation. Off by default.
     */
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly optionId = computed(() => this.id() || this.fallbackId);

    /**
     * A focused sibling can read the content query before Angular binds a newly inserted
     * option. Wake the owner's enabled list when this option is safe to read.
     */
    ngOnInit(): void {
        this.initializedState.set(true);
    }

    /**
     * Respect cancellation by a host handler before committing the selection.
     */
    protected onClick(event: MouseEvent): void {
        if (!event.defaultPrevented) {
            this.owner.choose(this);
        }
    }
}
