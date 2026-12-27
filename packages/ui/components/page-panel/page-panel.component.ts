import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    computed,
    inject,
    input,
    model,
    signal,
    viewChild,
} from '@angular/core';
import { UI_LAYOUT, uiContentWidth } from '../../core/behavior/layout';
import { UiButtonComponent } from '../button';
import {
    UiDrawerComponent,
    UiDrawerContentComponent,
    UiDrawerHeaderComponent,
    UiDrawerTitleComponent,
    UiDrawerTriggerDirective,
} from '../drawer';
import type { UiDrawerSwipeDirection } from '../drawer';

/**
 * Filters stay in the page until the mobile threshold. Details can use a side sheet
 * between the mobile and desktop thresholds.
 */
export type UiPagePanelKind = 'filters' | 'details';

/**
 * Describes the active host for the single projected view.
 */
type Presentation = 'inline' | 'drawer' | 'sheet' | 'fullscreen';

/**
 * Moves the consumer's projected nodes between an inline section and a real Drawer portal.
 * The same editor survives changes to the host width. The server renders inline content and
 * the first measurement runs after hydration.
 */
@Component({
    selector: 'ui-page-panel',
    imports: [
        NgTemplateOutlet,
        UiButtonComponent,
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerHeaderComponent,
        UiDrawerTitleComponent,
        UiDrawerTriggerDirective,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '[attr.data-presentation]': 'presentation()',
        '[attr.title]': 'null',
    },
    template: `
        <ng-template #body>
            <div
                class="content"
                [class.overlay]="presentation() !== 'inline'"
                (focusin)="rememberFocus($event)"
                (focusout)="releaseFocus($event)"
            >
                <ng-content />
            </div>
        </ng-template>
        @if (presentation() === 'inline') {
            <section [attr.aria-label]="title()">
                <h2>{{ title() }}</h2>
                <ng-container [ngTemplateOutlet]="body" />
            </section>
        } @else {
            <ui-drawer
                [open]="open()"
                (openChange)="open.set($event === true)"
                [swipeDirection]="direction()"
                variant="default"
            >
                <button #trigger type="button" uiButton uiDrawerTrigger variant="outline">
                    {{ title() }}
                </button>
                <ui-drawer-content
                    [bodyTemplate]="body"
                    [initialFocus]="entryTarget()"
                    [showCloseButton]="true"
                    [swipeToClose]="!fullscreen()"
                    [class]="fullscreen() ? 'ui-adaptive-fullscreen' : ''"
                    [panelMaxHeight]="fullscreen() ? viewportHeight : null"
                    [panelHeight]="fullscreen() ? viewportHeight : null"
                    [panelWidth]="presentation() === 'sheet' ? 'min(90%, 30rem)' : null"
                >
                    <ui-drawer-header>
                        <ui-drawer-title>{{ title() }}</ui-drawer-title>
                    </ui-drawer-header>
                </ui-drawer-content>
            </ui-drawer>
        }
    `,
    styles: `
        :host(:not([hidden])) {
            display: block;
            min-inline-size: 0;
        }
        h2 {
            margin: 0 0 var(--ui-page-panel-gap, 0.75rem);
            font-size: 1rem;
            font-weight: 500;
            overflow-wrap: anywhere;
        }
        .content {
            min-inline-size: 0;
            min-block-size: 0;
            overflow-wrap: anywhere;
        }
        .content.overlay {
            overflow-y: auto;
            overscroll-behavior: contain;
            padding: var(--ui-page-panel-padding, 1rem);
        }
    `,
})
export class UiPagePanelComponent {
    private readonly layout = inject(UI_LAYOUT);
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly width = uiContentWidth();
    private readonly rtl = signal(false);
    private readonly trigger = viewChild('trigger', { read: ElementRef<HTMLButtonElement> });
    private rendered: Presentation | undefined;
    private focused: HTMLElement | null = null;

    /**
     * Required, localized heading and compact trigger label. Provide a nonempty, descriptive name.
     */
    readonly title = input.required<string>();
    /**
     * Selects the breakpoint policy. Defaults to details.
     */
    readonly kind = input<UiPagePanelKind>('details');
    /**
     * Controls the overlay, initially closed. The trigger and Drawer dismissal update this model.
     * The inline view stays visible and retains the choice for the next compact presentation.
     */
    readonly open = model(false);

    protected readonly entryTarget = signal<HTMLElement | undefined>(undefined);
    protected readonly viewportHeight = 'var(--drawer-viewport-height, 100dvh)';
    protected readonly presentation = computed<Presentation>(() => {
        const width = this.width();
        if (width === null) {
            return 'inline';
        }
        if (width < (this.layout.mobile ?? 640)) {
            return this.kind() === 'filters' ? 'drawer' : 'fullscreen';
        }
        if (this.kind() === 'details' && width < (this.layout.desktop ?? 1024)) {
            return 'sheet';
        }
        return 'inline';
    });
    protected readonly fullscreen = computed(() => this.presentation() === 'fullscreen');
    protected readonly direction = computed<UiDrawerSwipeDirection>(() => {
        if (this.presentation() !== 'sheet') {
            return 'down';
        }
        return this.rtl() ? 'left' : 'right';
    });

    /**
     * Query the local writing direction when opening a side sheet or entering its width range.
     * Drawer swipe coordinates use physical edges while page layouts use the logical end.
     */
    constructor() {
        afterRenderEffect(() => this.transferFocus());
        afterRenderEffect(() => {
            if (this.presentation() !== 'sheet' || !this.open()) {
                return;
            }
            const view = this.element.ownerDocument.defaultView;
            this.rtl.set(view?.getComputedStyle(this.element).direction === 'rtl');
        });
    }

    /**
     * Preserve the native control, including a text selection, across projection changes.
     */
    protected rememberFocus(event: FocusEvent): void {
        this.focused = event.target instanceof HTMLElement ? event.target : null;
    }

    /**
     * A control detached during a mode switch can blur without a replacement. All other
     * blurs release ownership so resizing cannot pull focus back from another component.
     */
    protected releaseFocus(event: FocusEvent): void {
        if (event.relatedTarget || this.rendered === this.presentation()) {
            this.focused = null;
        }
    }

    /**
     * Hand a focused control to the opening Drawer or focus its trigger if it stays closed.
     * When the editor returns inline, restore its focus only if the browser lost the target.
     */
    private transferFocus(): void {
        const previous = this.rendered;
        const current = this.presentation();
        this.rendered = current;
        if (current === 'inline' || !this.open()) {
            this.entryTarget.set(undefined);
        }
        // A close action can remove its own button before the browser dispatches focusout.
        // Do not let that stale control claim focus on a later resize of a sibling panel.
        if (current !== 'inline' && previous !== 'inline' && !this.open()) {
            this.focused = null;
        }
        if (!previous || previous === current || !this.focused) {
            return;
        }
        if (current === 'inline' && !this.element.contains(this.focused)) {
            this.focused = null;
            return;
        }
        const owner = this.element.ownerDocument;
        if (owner.activeElement !== owner.body) {
            return;
        }
        if (current === 'inline') {
            this.focused.focus({ preventScroll: true });
        } else if (previous === 'inline' && this.open()) {
            this.entryTarget.set(this.focused);
        } else if (previous === 'inline') {
            this.focused = null;
            this.trigger()?.nativeElement.focus({ preventScroll: true });
        }
    }
}
