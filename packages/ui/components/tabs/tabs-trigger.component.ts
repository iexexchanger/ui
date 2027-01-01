import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Renderer2,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    input,
    signal,
} from '@angular/core';
import type { AfterViewInit, OnInit } from '@angular/core';
import { cn } from '../../utils';
import { isUiReplay } from '../../utils/activation';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiTabsComponent } from './tabs.component';
import { UiTabsListComponent } from './tabs-list.component';
import { UI_TABS_TRIGGER } from './tabs.tokens';
import type { UiTabsTriggerContext } from './tabs.tokens';
import type { UiTabsNavigation, UiTabsTriggerAlign, UiTabsValue } from './tabs.types';

/**
 * Renders a tab directly on its host without nesting a button.
 *
 * Native buttons retain browser keyboard handling. Links preserve navigation and support Space
 * activation. Angular can replay clicks made before hydration without repeating a live action.
 * IME composition and system shortcuts cancel a pending Space press.
 */
@Component({
    selector: 'button[uiTabsTrigger], a[uiTabsTrigger]',
    template: `
        <ng-content />
    `,
    providers: [
        { provide: UI_TABS_TRIGGER, useExisting: forwardRef(() => UiTabsTriggerComponent) },
    ],
    host: {
        'data-slot': 'tabs-trigger',
        role: 'tab',
        '[attr.id]': 'id()',
        '[attr.type]': 'nativeButton ? "button" : null',
        '[attr.disabled]': 'nativeButton && isDisabled() ? "" : null',
        '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
        '[attr.aria-selected]': 'isSelected()',
        '[attr.aria-controls]': 'tabs.getContentId(value())',
        '[attr.tabindex]': 'tabs.getTabIndex(value())',
        '[attr.data-state]': 'isSelected() ? "active" : "inactive"',
        '[attr.data-active]': 'isSelected() ? "" : null',
        '[attr.data-disabled]': 'isDisabled() ? "" : null',
        '[attr.data-orientation]': 'tabs.orientation()',
        '[attr.data-activation-direction]': 'tabs.activationDirection()',
        '[class]': 'hostClass()',
        '(click)': 'replayClick($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabsTriggerComponent implements AfterViewInit, OnInit, UiTabsTriggerContext {
    readonly tabs = inject(UiTabsComponent);
    private readonly list = inject(UiTabsListComponent);
    readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly nativeButton = this.element.tagName === 'BUTTON';
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-tabs-trigger-');
    private spacePressed = false;
    private readonly initializedState = signal(false);
    readonly initialized = this.initializedState.asReadonly();

    readonly value = input.required<Exclude<UiTabsValue, null>>();
    readonly id = input<string>(this.fallbackId);
    readonly disabled = input(false, { transform: booleanAttribute });
    readonly align = input<UiTabsTriggerAlign | undefined>(undefined);
    readonly className = input<string>('', { alias: 'class' });
    readonly activateOnFocus = this.list.activateOnFocus;
    readonly loopFocus = this.list.loopFocus;

    /**
     * Combines the trigger's disabled state with the state of the root or `FormControl`.
     */
    readonly isDisabled = computed<boolean>(() => {
        return this.disabled() || this.tabs.isDisabled();
    });

    /**
     * Uses the root's actual value even when the parent rejects a selection request.
     */
    protected readonly isSelected = computed<boolean>(() => {
        return this.tabs.isSelected(this.value());
    });

    /**
     * Matches Base Nova sizing and states, including the vertical line. Font Awesome artwork
     * measures 12 px and standard SVGs use a 16 px slot. Local dependency injection isolates
     * nested lists from the outer variant.
     */
    protected readonly hostClass = computed<string>(() => {
        const line = this.list.variant() === 'line';
        const vertical = this.tabs.isVertical();
        const align = this.align() ?? (vertical ? 'start' : 'center');
        return cn(
            'relative inline-flex h-[calc(100%-1px)] flex-1 items-center gap-1.5 rounded-md border border-transparent',
            'px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60',
            'transition-[color,background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none',
            'hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground',
            'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring',
            'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
            'has-data-[icon=inline-start]:ps-1 has-data-[icon=inline-end]:pe-1',
            '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4!',
            '[&_ui-icon]:inline-flex [&_ui-icon]:items-center [&_ui-icon]:justify-center',
            '[&_ui-icon_svg[data-provider=fontawesome]:not([class*=size-])]:size-3!',
            vertical && 'w-full',
            align === 'start'
                ? 'justify-start text-start'
                : align === 'end'
                  ? 'justify-end text-end'
                  : 'justify-center text-center',
            line
                ? 'bg-transparent data-active:bg-transparent data-active:text-foreground data-active:shadow-none dark:data-active:text-foreground'
                : 'data-active:bg-background data-active:text-foreground data-active:shadow-sm dark:data-active:border-input dark:data-active:bg-input/30 dark:data-active:text-foreground',
            line &&
                'after:absolute after:bg-foreground after:opacity-0 after:transition-opacity after:duration-150 motion-reduce:after:transition-none data-active:after:opacity-100',
            line &&
                (vertical
                    ? 'after:inset-y-0 after:-end-1 after:w-0.5'
                    : 'after:inset-x-0 after:bottom-[-5px] after:h-0.5'),
            this.className(),
        );
    });

    /**
     * Lets the root read the required `value` only once inputs are bound. This matters
     * especially for tabs created by a dynamic `@for` block.
     */
    ngOnInit(): void {
        this.initializedState.set(true);
    }

    /**
     * Installs listeners after template handlers so callers can cancel actions with
     * `preventDefault`. Disabled tabs block clicks during capture.
     */
    ngAfterViewInit(): void {
        for (const name of ['click', 'auxclick'] as const) {
            this.destroyRef.onDestroy(
                this.renderer.listen(
                    this.element,
                    name,
                    (event: MouseEvent): void => {
                        if (this.isDisabled()) {
                            event.preventDefault();
                            event.stopImmediatePropagation();
                        }
                    },
                    { capture: true },
                ),
            );
        }
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'click', (event: Event): void => {
                this.onClick(event);
            }),
        );
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'focus', (event: FocusEvent): void => {
                this.tabs.focusTrigger(this, event);
            }),
        );
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'keydown', (event: KeyboardEvent): void => {
                this.onKeydown(event);
            }),
        );
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'keyup', (event: KeyboardEvent): void => {
                this.onKeyup(event);
            }),
        );
        this.destroyRef.onDestroy(
            this.renderer.listen(this.element, 'blur', (): void => {
                this.spacePressed = false;
            }),
        );
    }

    /**
     * Angular replays only declarative listeners. Let the owner's synchronous handlers
     * finish before accepting a queued click. Live clicks use the late native listener.
     */
    protected replayClick(event: Event): void {
        if (isUiReplay(event) && !this.isDisabled()) {
            queueMicrotask(() => this.onClick(event));
        }
    }

    /**
     * Recheck the trigger after application handlers can cancel, disable or remove it.
     * Selecting a tab leaves a link's native navigation intact.
     */
    private onClick(event: Event): void {
        if (this.destroyRef.destroyed || event.defaultPrevented || this.isDisabled()) return;
        this.tabs.select(this.value(), event);
    }

    /**
     * Handles navigation according to the current orientation and text direction. IME input,
     * other arrow keys, and modified shortcuts retain browser behavior. An interrupted press
     * cancels pending Space activation so a late `keyup` cannot select a tab.
     *
     * @param event Key press on the focusable trigger itself.
     */
    private onKeydown(event: KeyboardEvent): void {
        if (
            event.defaultPrevented || event.target !== this.element || this.isDisabled() ||
            event.isComposing || event.keyCode === 229 ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        ) {
            this.spacePressed = false;
            return;
        }
        const direction = this.navigationDirection(event.key);
        if (direction) {
            event.preventDefault();
            this.tabs.moveSelection(this.value(), direction);
            return;
        }
        if (this.nativeButton) {
            return;
        }
        const nativeLink = this.element.tagName === 'A' && this.element.hasAttribute('href');
        if (event.key === 'Enter' && !nativeLink) {
            event.preventDefault();
            if (!event.repeat) {
                this.element.click();
            }
        } else if (event.key === ' ') {
            event.preventDefault();
            this.spacePressed = true;
        }
    }

    /**
     * Activates a link only on an uninterrupted Space release. Modifiers, IME
     * composition, event cancellation, and blur all prevent a delayed selection.
     *
     * @param event Key release on the trigger or one of its descendants.
     */
    private onKeyup(event: KeyboardEvent): void {
        if (event.key !== ' ' || this.nativeButton) {
            return;
        }
        const activate =
            this.spacePressed &&
            event.target === this.element &&
            !event.defaultPrevented &&
            !event.isComposing && event.keyCode !== 229 &&
            !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
            !this.isDisabled();
        this.spacePressed = false;
        if (activate) {
            event.preventDefault();
            this.element.click();
        }
    }

    /**
     * Maps a physical key to movement in tab DOM order. RTL reverses the horizontal arrows
     * while preserving vertical directions.
     */
    private navigationDirection(key: string): UiTabsNavigation | null {
        if (key === 'Home') {
            return 'first';
        }
        if (key === 'End') {
            return 'last';
        }
        if (this.tabs.isVertical()) {
            return key === 'ArrowDown' ? 'next' : key === 'ArrowUp' ? 'prev' : null;
        }
        if (key === 'ArrowRight') {
            return this.tabs.isRtl() ? 'prev' : 'next';
        }
        if (key === 'ArrowLeft') {
            return this.tabs.isRtl() ? 'next' : 'prev';
        }
        return null;
    }
}
