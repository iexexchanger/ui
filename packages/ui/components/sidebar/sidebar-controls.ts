import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    Directive,
    ElementRef,
    HostAttributeToken,
    Renderer2,
    computed,
    contentChild,
    effect,
    inject,
    input,
} from '@angular/core';
import type { AfterViewInit } from '@angular/core';
import { bindUiAction } from '../../utils/activation';
import { UiSidebarComponent } from './sidebar.component';

/**
 * Connects a sidebar, external triggers, and the page's main region through shared state. For
 * independent sidebars, bind each trigger to its target explicitly instead of relying on the
 * provider's first sidebar.
 */
@Component({
    selector: 'ui-sidebar-provider, [uiSidebarProvider]',
    exportAs: 'uiSidebarProvider',
    template: '<ng-content />',
    host: {
        'data-slot': 'sidebar-wrapper',
        '[attr.data-variant]': 'sidebar()?.variant()',
        class: 'group/sidebar-wrapper flex min-h-0 w-full min-w-0 data-[variant=inset]:bg-[var(--sidebar,var(--muted))]',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSidebarProviderComponent {
    readonly sidebar = contentChild(UiSidebarComponent);

    /**
     * Toggles the associated sidebar across desktop and mobile Sheet layouts. Does nothing until
     * the sidebar mounts.
     */
    toggleSidebar(): void {
        this.sidebar()?.toggleSidebar();
    }
}

/**
 * Marks the main page region. In `inset` mode, this region gets its own background and spacing
 * while the sidebar stays on the shared surface.
 */
@Directive({
    selector: '[uiSidebarInset]',
    host: {
        'data-slot': 'sidebar-inset',
        class: 'relative flex min-h-0 min-w-0 flex-1 flex-col bg-background group-data-[variant=inset]/sidebar-wrapper:m-2 group-data-[variant=inset]/sidebar-wrapper:rounded-xl group-data-[variant=inset]/sidebar-wrapper:shadow-xs',
    },
})
export class UiSidebarInsetDirective {}

/**
 * Binds a native button to the current sidebar. An explicit template reference in
 * `uiSidebarTrigger` takes precedence over the nearest root and provider. On mobile,
 * `aria-controls` points to the dialog inside the portal.
 */
@Directive({
    selector: 'button[uiSidebarTrigger]',
    host: {
        'data-sidebar': 'trigger',
        'data-slot': 'sidebar-trigger',
        type: 'button',
        '[attr.aria-haspopup]': 'panel()?.mobile() ? "dialog" : null',
        '[attr.aria-controls]': 'panel()?.controlsId()',
        '[attr.aria-expanded]': 'panel()?.expanded()',
        '[attr.aria-label]': 'panel()?.triggerLabel()',
        '[attr.aria-keyshortcuts]': 'shortcut()',
        '[hidden]': '!panel()?.canToggle()',
    },
})
export class UiSidebarTriggerDirective implements AfterViewInit {
    private readonly renderer = inject(Renderer2);
    private readonly lifetime = inject(DestroyRef);
    private readonly provider = inject(UiSidebarProviderComponent, { optional: true });
    private readonly parent = inject(UiSidebarComponent, { optional: true });
    private readonly element = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    private readonly rail =
        inject(new HostAttributeToken('uiSidebarRail'), { optional: true }) !== null;

    readonly target = input<UiSidebarComponent | ''>('', { alias: 'uiSidebarTrigger' });
    protected readonly panel = computed(
        () => this.target() || this.parent || this.provider?.sidebar(),
    );
    protected readonly shortcut = computed(() => {
        const key = this.panel()?.keyboardShortcut();
        return key && !this.rail ? 'Control+' + key + ' Meta+' + key : null;
    });

    /**
     * Updates mobile dialog registration when the target sidebar changes. The rail disappears when
     * Sheet opens, so it cannot serve as a focus restoration target.
     */
    constructor() {
        effect((onCleanup) => {
            const panel = this.panel();
            if (panel && !this.rail) onCleanup(panel.registerTrigger(this.element));
        });
    }

    /**
     * Runs after the caller's click handler so `preventDefault()` can cancel the toggle. The
     * native button handles Enter and Space.
     */
    ngAfterViewInit(): void {
        bindUiAction(
            this.element,
            this.renderer,
            this.lifetime,
            false,
            () =>
                !this.panel()?.canToggle() ||
                this.element.disabled ||
                this.element.getAttribute('aria-disabled') === 'true',
            (event) => this.panel()?.toggleSidebar(this.element, event),
        );
    }
}

/**
 * Extends the pointer target along the sidebar's inner edge. The regular button handles keyboard
 * access, avoiding another tab stop.
 */
@Directive({
    selector: 'button[uiSidebarRail]',
    hostDirectives: [UiSidebarTriggerDirective],
    host: {
        'data-sidebar': 'rail',
        'data-slot': 'sidebar-rail',
        tabindex: '-1',
        class: 'absolute inset-y-0 z-10 w-2 cursor-ew-resize hover:bg-border/60 group-data-[position=left]/sidebar:right-0 group-data-[position=right]/sidebar:left-0 group-data-[collapsible=offcanvas]/sidebar:hidden',
    },
})
export class UiSidebarRailDirective {}
