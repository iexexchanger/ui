import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    booleanAttribute,
    computed,
    contentChildren,
    afterRenderEffect,
    effect,
    forwardRef,
    inject,
    input,
    output,
    signal,
    untracked,
    viewChild,
} from '@angular/core';
import type { AfterContentInit, OnInit } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import { UI_LAYOUT, uiContentWidth } from '../../core/behavior/layout';
import { cn } from '../../utils';
import { UI_TABS_PANEL, UI_TABS_TRIGGER } from './tabs.tokens';
import type { UiTabsTriggerContext } from './tabs.tokens';
import { UiTabsChangeEvent } from './tabs.types';
import type {
    UiTabsActivationDirection,
    UiTabsChangeReason,
    UiTabsNavigation,
    UiTabsOrientation,
    UiTabsValue,
} from './tabs.types';

/**
 * Coordinates tabs, selection, and accessibility relationships in the reference layout.
 *
 * The root manages selection when `value` is omitted. An explicit value, including `null`,
 * gives control to the parent. Angular Forms uses a separate internal value, and `writeValue`
 * never calls `onChange` in return. Nested sets are isolated by owner.
 */
@Component({
    selector: 'ui-tabs, [uiTabs]',
    template: `
        @if (compact()) {
            <select
                #compactPicker
                (focus)="rememberPicker(compactPicker)"
                [attr.aria-label]="localizedCompactLabel()"
                [disabled]="isDisabled()"
                (change)="pick($event)"
                class="min-h-11 w-full min-w-0 max-w-full rounded-md border bg-background px-2"
            >
                @for (trigger of triggers(); track trigger; let index = $index) {
                    <option [value]="index" [disabled]="trigger.isDisabled()">
                        {{ labels()[index] }}
                    </option>
                }
            </select>
        }
        <ng-content />
    `,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UiTabsComponent),
            multi: true,
        },
    ],
    host: {
        'data-slot': 'tabs',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '[attr.data-activation-direction]': 'activationDirection()',
        '[class]': 'hostClass()',
        '(focusout)': 'onFocusOut($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabsComponent implements OnInit, AfterContentInit, ControlValueAccessor {
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly layout = inject(UI_LAYOUT);
    /** Choose a native picker for constrained horizontal tabs, or preserve a scrollable list. */
    readonly compactMode = input(this.layout.tabs ?? 'scroll');
    /** Accessible name of the compact picker. */
    readonly compactLabel = input('Sections');
    protected readonly localizedCompactLabel = uiLabel(
        this.compactLabel, 'ui.tabs.compactLabel', 'Sections', 'Разделы',
    );
    private readonly width = uiContentWidth(() => this.compactMode() !== 'scroll');
    protected readonly labels = signal<readonly string[]>([]);
    private readonly picker = viewChild<ElementRef<HTMLSelectElement>>('compactPicker');
    private focusedControl: HTMLElement | null = null;
    private readonly selectedIndex = computed(() =>
        this.triggers().findIndex((item) => item.value() === this.selectedValue()),
    );
    private readonly needsPicker = computed(() => {
        const width = this.width();
        if (this.isVertical() || !width || this.compactMode() === 'scroll') return false;
        if (
            this.compactMode() === 'auto' &&
            width >= Math.min(this.layout.mobile ?? 640, this.triggers().length * 112)
        )
            return false;
        // An option cannot preserve native link navigation or router bindings.
        return (
            this.triggers().length > 0 &&
            this.triggers().every((trigger) => trigger.element.localName !== 'a')
        );
    });

    /** True only after every registered button has a usable text alternative. */
    readonly compact = computed(() => {
        return (
            this.needsPicker() &&
            this.labels().length === this.triggers().length &&
            this.labels().length > 0 &&
            this.labels().every(Boolean)
        );
    });
    /**
     * Map a native option index back to the original typed value. Restore a controlled or
     * canceled selection before the next frame.
     */
    protected pick(event: Event): void {
        const select = event.target;
        if (!(select instanceof HTMLSelectElement)) return;
        const trigger = this.triggers()[select.selectedIndex];
        if (trigger) this.select(trigger.value(), event);
        select.selectedIndex = this.selectedIndex();
    }

    private readonly allTriggers = contentChildren(UI_TABS_TRIGGER, { descendants: true });
    private readonly allPanels = contentChildren(UI_TABS_PANEL, { descendants: true });
    private readonly ready = signal(false);
    private readonly internalValue = signal<UiTabsValue | undefined>(undefined);
    private readonly formValue = signal<UiTabsValue>(null);
    private readonly hasFormValue = signal(false);
    private readonly formDisabled = signal(false);
    private readonly focusedTrigger = signal<UiTabsTriggerContext | null>(null);
    private onChange: ((value: UiTabsValue) => void) | null = null;
    private onTouched: (() => void) | null = null;
    private autoCleared = false;
    private previousValue: UiTabsValue | undefined = undefined;

    readonly value = input<UiTabsValue | undefined>(undefined);
    readonly defaultValue = input<UiTabsValue | undefined>(undefined);
    readonly orientation = input<UiTabsOrientation>('horizontal');
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly animated = input(false, { transform: booleanAttribute });
    readonly className = input<string>('', { alias: 'class' });
    readonly valueChange = output<UiTabsValue>();
    readonly valueChangeDetails = output<UiTabsChangeEvent>();
    private readonly directionState = signal<UiTabsActivationDirection>('none');
    readonly activationDirection = this.directionState.asReadonly();

    /**
     * Separates this set's triggers from nested tab sets. The content query tracks insertions,
     * removals, and reordering in `@for`.
     */
    readonly triggers = computed(() => {
        return this.allTriggers().filter(
            (trigger) => trigger.tabs === this && trigger.initialized(),
        );
    });

    /**
     * Indexes reactive values once per change to membership or keys. Each button can then
     * resolve its ARIA association without scanning the list.
     */
    private readonly triggerByValue = computed(() => {
        return new Map(this.triggers().map((trigger) => [trigger.value(), trigger] as const));
    });

    /**
     * Indexes only initialized panels owned by this root, including hidden hosts.
     */
    private readonly panelByValue = computed(() => {
        const panels = this.allPanels().filter(
            (panel) => panel.tabs === this && panel.initialized(),
        );
        return new Map(panels.map((panel) => [panel.value(), panel] as const));
    });

    /**
     * Resolves the actual selection without applying a change rejected by the parent.
     */
    readonly selectedValue = computed<UiTabsValue | undefined>(() => {
        const controlled = this.value();
        if (controlled !== undefined) {
            return controlled;
        }
        return this.hasFormValue() ? this.formValue() : this.internalValue();
    });

    /**
     * Excludes disabled tabs from navigation and automatic selection.
     */
    private readonly enabledTriggers = computed(() => {
        return this.triggers().filter((trigger) => !trigger.isDisabled());
    });

    /**
     * Maintains one tab stop, preferring the focused tab, then the selected tab, then the first
     * enabled tab. In manual mode, focus and selection can belong to different tabs.
     */
    private readonly tabStop = computed(() => {
        const enabled = this.enabledTriggers();
        const focused = this.focusedTrigger();
        if (focused && enabled.includes(focused)) {
            return focused;
        }
        return enabled.find((trigger) => trigger.value() === this.selectedValue()) ?? enabled[0];
    });

    /**
     * Uses the same gap between the list and content in both orientations. The `min-width`
     * setting lets panels shrink inside responsive grids.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/tabs flex min-w-0 gap-2',
            this.isVertical() ? 'flex-row' : 'flex-col',
            this.className(),
        );
    });

    /**
     * Reconciles selection after membership changes and tracks transition direction. The effect
     * reacts to membership and state without polling the DOM.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            if (!this.needsPicker()) {
                this.labels.set([]);
                return;
            }
            const triggers = this.triggers();
            /**
             * Update translated labels in place, including text-only changes without a resize.
             */
            const read = (): void =>
                this.labels.set(
                    triggers.map((item) =>
                        (
                            item.element.getAttribute('aria-label') ??
                            item.element.textContent ??
                            ''
                        ).trim(),
                    ),
                );
            read();
            const Observer = this.element.ownerDocument.defaultView?.MutationObserver;
            if (!Observer) return;
            const observer = new Observer(read);
            for (const trigger of triggers)
                observer.observe(trigger.element, {
                    childList: true,
                    subtree: true,
                    characterData: true,
                    attributes: true,
                    attributeFilter: ['aria-label'],
                });
            cleanup(() => observer.disconnect());
        });
        afterRenderEffect(() => {
            const picker = this.picker()?.nativeElement;
            if (picker) {
                // A new native select otherwise chooses its first option even for a null value.
                const index = this.selectedIndex();
                if (picker.selectedIndex !== index) picker.selectedIndex = index;
            }
            untracked(() => this.restoreFocus(picker));
        });
        effect(() => {
            const current = this.selectedValue();
            const panels = this.panelByValue();
            const trigger = current == null ? undefined : this.triggerByValue().get(current);
            untracked(() => {
                const focused = this.element.ownerDocument.activeElement;
                const hidingFocusedPanel = [...panels.values()].some((panel) => {
                    return panel.value() !== current && panel.element.contains(focused);
                });
                if (hidingFocusedPanel && trigger && !trigger.isDisabled()) {
                    (this.picker()?.nativeElement ?? trigger.element).focus();
                }
            });
        });
        afterRenderEffect(() => {
            const ready = this.ready();
            const triggers = [...this.triggerByValue().values()];
            const enabled = this.enabledTriggers();
            const current = this.selectedValue();
            const controlled = this.value() !== undefined || this.hasFormValue();
            const disabled = this.isDisabled();
            untracked(() => {
                if (ready && !controlled && !disabled) {
                    this.reconcileSelection(current, triggers, enabled);
                }
                this.updateActivationDirection(this.selectedValue(), triggers);
            });
        });
    }

    /**
     * Applies `defaultValue` once. Subsequent changes to the default leave the current
     * selection intact.
     */
    ngOnInit(): void {
        this.internalValue.set(this.defaultValue());
    }

    /**
     * Enables automatic selection once the content of this tab set has registered.
     */
    ngAfterContentInit(): void {
        this.ready.set(true);
    }

    /**
     * Returns the combined disabled state from the component input and Angular Forms.
     */
    isDisabled(): boolean {
        return this.disabled() || this.formDisabled();
    }

    /**
     * Checks orientation for layout and keyboard navigation.
     */
    isVertical(): boolean {
        return this.orientation() === 'vertical';
    }

    /**
     * Preserves the existing API for checking whether content animation is enabled.
     */
    isAnimated(): boolean {
        return this.animated();
    }

    /**
     * Matches values without type coercion, case conversion, or transliteration.
     */
    isSelected(value: Exclude<UiTabsValue, null>): boolean {
        return this.selectedValue() === value;
    }

    /**
     * Returns the `tabindex` that keeps a single enabled trigger in the tab order.
     */
    getTabIndex(value: Exclude<UiTabsValue, null>): 0 | -1 {
        return !this.isDisabled() && this.tabStop()?.value() === value ? 0 : -1;
    }

    /**
     * Finds the actual trigger ID. IDs are independent of `value`, avoiding collisions for
     * Cyrillic labels, whitespace, and numeric values.
     */
    getTriggerId(value: Exclude<UiTabsValue, null>): string | null {
        return this.triggerByValue().get(value)?.id() ?? null;
    }

    /**
     * Links the button to the mounted host of the corresponding panel.
     */
    getContentId(value: Exclude<UiTabsValue, null>): string | null {
        return this.panelByValue().get(value)?.id() ?? null;
    }

    /**
     * Requests selection of an enabled tab. A controlled root waits for the parent to supply a
     * new `value`. Canceled requests reach neither `valueChange` nor Angular Forms.
     */
    select(value: UiTabsValue, event: Event | null = null): void {
        if (this.isDisabled()) {
            return;
        }
        if (
            value !== null &&
            !this.enabledTriggers().some((trigger) => trigger.value() === value)
        ) {
            return;
        }
        this.commitSelection(value, 'none', event);
    }

    /**
     * Remember the active control because removing a focused select does not fire blur
     * consistently across browsers.
     */
    protected rememberPicker(picker: HTMLSelectElement): void {
        this.focusedControl = picker;
        this.focusedTrigger.set(null);
    }

    /**
     * Transfer focus only when the focused representation disappears. Do not reclaim
     * focus from another field, a nested set of tabs or a newly opened overlay.
     */
    private restoreFocus(picker: HTMLSelectElement | undefined): void {
        const previous = this.focusedControl;
        if (!previous || (previous.localName === 'select') === Boolean(picker)) return;
        const owner = this.element.ownerDocument;
        const active = owner.activeElement;
        this.focusedControl = null;
        if (active && active !== previous && active !== owner.body) return;
        (picker ?? this.tabStop()?.element)?.focus({ preventScroll: true });
    }

    /**
     * Tracks focus independently of selection. The list controls automatic activation.
     */
    focusTrigger(trigger: UiTabsTriggerContext, event: FocusEvent): void {
        if (trigger.isDisabled()) {
            return;
        }
        this.focusedControl = trigger.element;
        this.focusedTrigger.set(trigger);
        if (trigger.activateOnFocus()) {
            this.select(trigger.value(), event);
        }
    }

    /**
     * Moves focus through enabled triggers in their current order. `loopFocus` controls
     * wrapping. Manual activation leaves the active panel unchanged.
     */
    moveSelection(currentValue: Exclude<UiTabsValue, null>, direction: UiTabsNavigation): void {
        if (this.isDisabled()) {
            return;
        }
        const enabled = this.enabledTriggers();
        const index = enabled.findIndex((trigger) => trigger.value() === currentValue);
        const current = enabled[index];
        if (!current || enabled.length === 0) {
            return;
        }
        let targetIndex: number;
        if (direction === 'first') {
            targetIndex = 0;
        } else if (direction === 'last') {
            targetIndex = enabled.length - 1;
        } else {
            targetIndex = index + (direction === 'next' ? 1 : -1);
            targetIndex = current.loopFocus()
                ? (targetIndex + enabled.length) % enabled.length
                : Math.max(0, Math.min(enabled.length - 1, targetIndex));
        }
        const target = enabled[targetIndex];
        if (target) {
            this.focusedTrigger.set(target);
            target.element.focus();
        }
    }

    /**
     * Reads the nearest effective DOM direction only during interaction. Native `dir="rtl"`
     * works without the CDK `Dir` directive.
     */
    isRtl(): boolean {
        return (
            this.element.ownerDocument.defaultView?.getComputedStyle(this.element).direction ===
            'rtl'
        );
    }

    /**
     * Writes a form value without notifying the form in return or automatically replacing
     * `null`.
     */
    writeValue(value: unknown): void {
        this.hasFormValue.set(true);
        this.formValue.set(typeof value === 'string' || typeof value === 'number' ? value : null);
    }

    /**
     * Stores the form callback for confirmed user changes.
     */
    registerOnChange(callback: (value: UiTabsValue) => void): void {
        this.onChange = callback;
    }

    /**
     * Stores the blur callback. Reporting each blur lets `form.reset()` restore pristine and
     * untouched states without an internal one-time flag.
     */
    registerOnTouched(callback: () => void): void {
        this.onTouched = callback;
    }

    /**
     * Disables all triggers when the associated `FormControl` is disabled.
     */
    setDisabledState(disabled: boolean): void {
        this.formDisabled.set(disabled);
    }

    /**
     * Restores the selected tab as the entry point when focus leaves the list. Marks the form
     * touched only when focus leaves the entire component.
     */
    protected onFocusOut(event: FocusEvent): void {
        const next = event.relatedTarget;
        const view = this.element.ownerDocument.defaultView;
        const node = view && next instanceof view.Node ? next : null;
        if (event.target === this.focusedControl && this.focusedControl) {
            const replacing = (this.focusedControl.localName === 'select') !== this.compact();
            if (!node && replacing) return;
            this.focusedControl = null;
        }
        if (!node || !this.triggers().some((trigger) => trigger.element.contains(node))) {
            this.focusedTrigger.set(null);
        }
        if (!node || !this.element.contains(node)) {
            this.onTouched?.();
        }
    }

    /**
     * Restores uncontrolled selection after a tab is removed or disabled. An explicit `null`
     * keeps the selection empty. Omitting `defaultValue` selects the first enabled tab.
     */
    private reconcileSelection(
        current: UiTabsValue | undefined,
        triggers: readonly UiTabsTriggerContext[],
        enabled: readonly UiTabsTriggerContext[],
    ): void {
        if (
            (current === null && !this.autoCleared) ||
            enabled.some((trigger) => trigger.value() === current)
        ) {
            return;
        }
        const reason: UiTabsChangeReason =
            current === undefined || this.autoCleared
                ? 'initial'
                : triggers.some((trigger) => trigger.value() === current)
                  ? 'disabled'
                  : 'missing';
        this.autoCleared = enabled.length === 0;
        this.commitSelection(enabled[0]?.value() ?? null, reason, null);
    }

    /**
     * Publishes change details before updating state, then reports the accepted value. External
     * `writeValue` calls and input bindings bypass this path.
     */
    private commitSelection(
        value: UiTabsValue,
        reason: UiTabsChangeReason,
        event: Event | null,
    ): void {
        if (this.selectedValue() === value) {
            return;
        }
        const details = new UiTabsChangeEvent(value, reason, event);
        this.valueChangeDetails.emit(details);
        if (details.isCanceled) {
            return;
        }
        if (reason === 'none') {
            this.autoCleared = false;
        }
        if (this.value() === undefined) {
            if (this.hasFormValue()) {
                this.formValue.set(value);
            } else {
                this.internalValue.set(value);
            }
        }
        this.valueChange.emit(value);
        if (reason === 'none') {
            this.onChange?.(value);
        }
    }

    /**
     * Updates direction only when the selected value actually changes. Initial selection and
     * clearing produce no spurious sideways animation.
     */
    private updateActivationDirection(
        value: UiTabsValue | undefined,
        triggers: readonly UiTabsTriggerContext[],
    ): void {
        if (value === this.previousValue) {
            return;
        }
        const previousIndex = triggers.findIndex(
            (trigger) => trigger.value() === this.previousValue,
        );
        const nextIndex = triggers.findIndex((trigger) => trigger.value() === value);
        let direction: UiTabsActivationDirection = 'none';
        if (previousIndex >= 0 && nextIndex >= 0) {
            const forward = nextIndex > previousIndex;
            direction = this.isVertical()
                ? forward
                    ? 'down'
                    : 'up'
                : forward !== this.isRtl()
                  ? 'right'
                  : 'left';
        }
        this.directionState.set(direction);
        this.previousValue = value;
    }
}
