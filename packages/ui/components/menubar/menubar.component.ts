import { preventUiDefault } from '../../utils/activation';
import { UiPanelTarget } from '../../core/overlay/adaptive';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChildren,
    effect,
    forwardRef,
    inject,
    input,
    linkedSignal,
    signal,
    untracked,
    viewChild,
    type AfterViewInit,
} from '@angular/core';
import { cn } from '../../utils/cn';
import { UiIdGenerator } from '../../utils/id-generator';
import { ownsContainerNavigation } from '../../utils/keyboard';
import { UI_TYPEAHEAD_FACTORY, isUiTypeaheadKey } from '../../utils/typeahead';
import {
    UI_DROPDOWN_MENU_CONTEXT,
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    type UiDropdownMenuAlign,
    type UiDropdownMenuOpenFocusMode,
} from '../dropdown-menu';

/**
 * Section of a horizontal menubar. The native button handles Enter and Space. Dropdown Menu manages
 * the panel, commands, and submenus. Sections are nonmodal by default so other buttons remain
 * available.
 */
@Component({
    selector: 'ui-menubar-menu',
    imports: [UiDropdownMenuContentComponent],
    providers: [
        UiPanelTarget,
        { provide: UI_DROPDOWN_MENU_CONTEXT, useExisting: forwardRef(() => UiMenubarMenuComponent) },
        { provide: UiDropdownMenuComponent, useExisting: forwardRef(() => UiMenubarMenuComponent) },
    ],
    template: `
        <button
            #trigger
            type="button"
            role="menuitem"
            [attr.aria-haspopup]="panelTarget.dialogId() ? 'dialog' : 'menu'"
            data-slot="menubar-trigger"
            [id]="triggerId"
            [class]="triggerClass()"
            [disabled]="disabled()"
            [attr.aria-controls]="isOpen() ? panelTarget.dialogId() ?? getContentId() : null"
            [attr.aria-expanded]="isOpen()"
            [tabIndex]="bar.current() === this ? 0 : -1"
            (focus)="bar.activate(this); bar.trackFocus(this, $event)"
            (blur)="bar.trackFocus(this, $event)"
            (click)="toggleSection()"
            (pointerenter)="bar.hover(this, $event)"
            (keydown)="handleTriggerKey($event)"
        >{{ label() }}</button>
        <ui-dropdown-menu-content [align]="align()" [class]="panelClass()">
            <ng-content />
        </ui-dropdown-menu-content>
    `,
    host: { 'data-slot': 'menubar-menu', style: 'display: contents' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMenubarMenuComponent extends UiDropdownMenuComponent implements AfterViewInit {
    protected readonly bar = inject(UiMenubarComponent);
    protected readonly triggerId = inject(UiIdGenerator).getId('ui-menubar-trigger-');
    private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

    /**
     * The visible button label also names the panel and supplies typeahead text.
     */
    readonly label = input.required<string>();
    readonly align = input<UiDropdownMenuAlign>('start');
    readonly panelClass = input('min-w-44');
    readonly className = input('', { alias: 'class' });
    override readonly modal = input(false, { transform: booleanAttribute });

    protected readonly triggerClass = computed(() => cn(
        'inline-flex min-h-8 shrink-0 items-center justify-center rounded-md px-2.5 text-sm font-medium',
        'hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground',
        'focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
        this.className(),
    ));

    /**
     * Coordinates model-driven opening with other sections. Reading sibling state does not
     * subscribe the effect to later changes in those sections.
     */
    constructor() {
        super();
        inject(DestroyRef).onDestroy(() => this.detachPanel(this.getPanelElement()));
        effect(() => {
            if (this.isOpen()) {
                untracked(() => this.bar.activate(this));
            }
        });
    }

    /**
     * Anchors positioning and focus restoration to the native button. The underlying root
     * unregisters it on destruction.
     */
    ngAfterViewInit(): void {
        this.registerTrigger(this.trigger().nativeElement);
    }

    /**
     * Binds arrow keys directly to the open panel. During hydration, the `ng-content` wrapper has
     * no command children because the closed portal was absent from the server tree.
     * @param panel Active panel or null on close.
     * @param focus One-time focus target for built-in navigation.
     */
    override registerPanel(panel: HTMLElement | null, focus: UiDropdownMenuOpenFocusMode = 'none'): void {
        const previous = this.getPanelElement();
        if (previous !== panel) {
            this.detachPanel(previous);
            panel?.addEventListener('keydown', this.panelKeydown);
            panel?.addEventListener('focusin', this.panelFocus);
            panel?.addEventListener('focusout', this.panelFocus);
        }
        super.registerPanel(panel, focus);
    }

    /**
     * Removes native listeners on portal replacement or section destruction.
     */
    private detachPanel(panel: HTMLElement | null): void {
        panel?.removeEventListener('keydown', this.panelKeydown);
        panel?.removeEventListener('focusin', this.panelFocus);
        panel?.removeEventListener('focusout', this.panelFocus);
    }

    /**
     * Events bubbling from a panel outside the menubar belong to its owning section.
     */
    private readonly panelFocus = (event: FocusEvent): void => this.bar.trackFocus(this, event);

    /**
     * Checks whether the previously focused command in the open section is still available. Reads
     * signals only for that command, leaving embedded forms and editors under application control.
     * @param target Last actual focus target in the section.
     */
    lostMenuItem(target: HTMLElement): boolean {
        if (!this.isOpen() || target === this.getTriggerElement() ||
            !target.matches('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]')) {
            return false;
        }
        const command = this.items().find((entry) => entry.element === target);
        return !command || command.disabled();
    }

    /**
     * Forwards portal events to the menubar using a stable listener reference for cleanup.
     */
    private readonly panelKeydown = (event: KeyboardEvent): void => this.bar.navigate(this, event, true);

    /**
     * Focuses the button during arrow navigation while preserving horizontal scroll position.
     */
    focusTrigger(): void {
        const element = this.trigger().nativeElement;
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    /**
     * Allows a second click on the active section to close its panel.
     */
    protected toggleSection(): void {
        if (this.isOpen()) {
            this.closeMenu();
        } else {
            this.openMenu({ focus: 'first' });
        }
    }

    /**
     * Uses vertical arrows to open at the first or last item. Enter and Space already produce a
     * native button click. Queued arrows can move between triggers after registration.
     */
    protected handleTriggerKey(event: KeyboardEvent): void {
        if (!ownsContainerNavigation(event, this.trigger().nativeElement)) return;
        switch (event.key) {
            case 'ArrowDown':
            case 'ArrowUp':
                preventUiDefault(event);
                this.openMenu({ focus: event.key === 'ArrowDown' ? 'first' : 'last' });
                break;
            case 'Escape':
                if (this.isOpen()) {
                    preventUiDefault(event);
                    this.closeMenu();
                }
                break;
            default:
                this.bar.navigate(this, event, false);
        }
    }
}

/**
 * Coordinates open commands and top-level keyboard navigation. Exactly one enabled section
 * participates in the tab order. Search, arrows, and hover skip omitted or disabled items.
 */
@Component({
    selector: 'ui-menubar',
    template: '<ng-content />',
    host: {
        'data-slot': 'menubar',
        role: 'menubar',
        'aria-orientation': 'horizontal',
        '[attr.aria-label]': 'ariaLabel()',
        '[attr.dir]': 'dir()',
        '[class]': 'barClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMenubarComponent {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly sections = contentChildren(UiMenubarMenuComponent);
    private readonly enabled = computed(() => this.sections().filter((menu) => !menu.disabled()));
    private readonly typeahead = inject(UI_TYPEAHEAD_FACTORY)();
    private readonly focused = signal<{
        section: UiMenubarMenuComponent;
        target: HTMLElement;
        blurred: boolean;
    } | null>(null);

    readonly ariaLabel = input.required<string>();
    readonly dir = input<'ltr' | 'rtl' | null>(null);
    readonly loop = input(true, { transform: booleanAttribute });
    readonly className = input('', { alias: 'class' });
    protected readonly barClass = computed(() => cn(
        'inline-flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-border',
        'bg-background p-1 text-foreground shadow-xs',
        this.className(),
    ));

    /**
     * Preserves keyboard position across reordering and chooses the first enabled button if the
     * current one is removed.
     */
    readonly current = linkedSignal<readonly UiMenubarMenuComponent[], UiMenubarMenuComponent | null>({
        source: this.enabled,
        computation: (available, previous) => {
            const prior = previous?.value;
            return prior && available.includes(prior) ? prior : available[0] ?? null;
        },
    });

    /**
     * Clears typeahead state when the menu is destroyed. After sections change, restores actual
     * focus together with the new single tab stop.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => this.typeahead.reset());
        afterRenderEffect(() => this.restoreFocus());
    }

    /**
     * Moves focus to an available neighbor when a section disappears. If only a command disappears,
     * keeps focus in the panel, falling back to the empty container so Escape still works.
     */
    private restoreFocus(): void {
        const previous = this.focused();
        if (!previous) return;
        const { section, target } = previous;
        const available = this.enabled().includes(section);
        if (available && !section.lostMenuItem(target)) {
            // The portal disappears after its animation. Release the old command reference on close
            // instead of waiting for a blur that may never fire.
            const closedPanel = !section.isOpen() && target !== section.getTriggerElement();
            if (previous.blurred || closedPanel) this.focused.set(null);
            return;
        }
        this.focused.set(null);
        const owner = this.host.ownerDocument;
        if (owner.activeElement !== target && owner.activeElement !== owner.body) return;

        untracked(() => {
            const panel = available ? section.getPanelElement() : null;
            if (panel) {
                section.registerPanel(panel, 'first');
            } else {
                this.current()?.focusTrigger();
            }
        });
    }

    /**
     * Distinguishes actual menu focus from a remembered tab stop. Leaving for another target
     * cancels restoration, including inside a portal.
     * @param section Section owning the button or open panel.
     * @param event Focus transition in the original tree or portal.
     */
    trackFocus(section: UiMenubarMenuComponent, event: FocusEvent): void {
        const view = this.host.ownerDocument.defaultView;
        if (!view || !(event.target instanceof view.HTMLElement)) return;
        if (event.type === 'focus' || event.type === 'focusin') {
            this.focused.set({ section, target: event.target, blurred: false });
        } else if (this.focused()?.target === event.target) {
            this.focused.set(event.relatedTarget ? null : { section, target: event.target, blurred: true });
        }
    }

    /**
     * Makes this section the sole tab stop. Closes other panels without returning focus to their
     * former buttons.
     */
    activate(section: UiMenubarMenuComponent): void {
        if (section.disabled()) return;
        for (const menu of this.sections()) {
            if (menu !== section && menu.isOpen()) {
                menu.closeMenu({ restoreFocus: false });
            }
        }
        this.current.set(section);
    }

    /**
     * Mouse hover switches an already open menu. Touch and pointer movement past a closed menu
     * leave focus unchanged.
     */
    hover(section: UiMenubarMenuComponent, event: PointerEvent): void {
        if (event.pointerType !== 'mouse' || section.disabled() || section.isOpen()) return;
        if (this.sections().some((menu) => menu.isOpen())) {
            this.activate(section);
            section.openMenu({ focus: 'first' });
        }
    }

    /**
     * Moves between adjacent buttons according to text direction and list boundaries. Inside a
     * panel, handles only horizontal arrows, preserving vertical navigation, submenus, and Escape.
     * The same focus rules apply when a trigger key predates hydration.
     */
    navigate(section: UiMenubarMenuComponent, event: KeyboardEvent, fromPanel: boolean): void {
        const element = this.host.ownerDocument.defaultView?.HTMLElement;
        if (!element || !(event.currentTarget instanceof element) ||
            !ownsContainerNavigation(event, event.currentTarget)) return;
        const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
        if (fromPanel && !horizontal) return;
        const sections = this.enabled();
        const index = sections.indexOf(section);
        if (index < 0) return;

        let destination: number;
        if (horizontal) {
            const rtl = this.directionIsRtl();
            const step = (event.key === 'ArrowRight') === rtl ? -1 : 1;
            destination = this.loop() ? (index + step + sections.length) % sections.length : index + step;
        } else if (event.key === 'Home' || event.key === 'End') {
            destination = event.key === 'Home' ? 0 : sections.length - 1;
        } else if (isUiTypeaheadKey(event)) {
            destination = this.typeahead(event.key, sections.map((menu) => menu.label()), index);
            if (destination < 0) return;
        } else {
            return;
        }

        preventUiDefault(event);
        const next = sections[destination];
        if (!next || next === section) return;
        const reopen = section.isOpen();
        this.activate(next);
        next.focusTrigger();
        if (reopen) next.openMenu({ focus: 'first' });
    }

    /**
     * Reads inherited text direction only for a horizontal move.
     */
    private directionIsRtl(): boolean {
        const direction = this.dir() || this.host.ownerDocument.defaultView?.getComputedStyle(this.host).direction ||
            this.host.closest('[dir]')?.getAttribute('dir');
        return direction === 'rtl';
    }
}
