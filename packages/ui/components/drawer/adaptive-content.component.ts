import { injectUiText } from '../../utils/locale';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    computed,
    input,
    signal,
    viewChild,
} from '@angular/core';
import { X } from '@lucide/icons';
import { UiControlGlyphComponent } from '../../utils/control-glyph.component';
import type { UiAdaptiveOptions, UiPanelOptions } from '../../core/overlay/adaptive';
import { pickerSnapPoints } from './adaptive-layout';
import type { UiDrawerSnapPoint } from './drawer.types';
import { UiDrawerComponent } from './drawer.component';
import { UiDrawerContentComponent } from './drawer-content.component';

/**
 * Describes the current presentation without taking ownership of the consumer's open model.
 */
export interface DrawerSession {
    readonly id: string;
    readonly title: string;
    readonly action: () => string;
    readonly policy: UiAdaptiveOptions;
    readonly fullscreen: boolean;
    readonly touch: boolean;
    readonly panel: UiPanelOptions;
    readonly mount: (element: HTMLElement) => void;
}

/**
 * Hosts the original content template inside a single real Drawer. The header remains
 * reachable while the results scroll and the keyboard changes the visible viewport.
 * When space is tight, the title yields room to the selection count and dismissal action.
 * @internal
 */
@Component({
    selector: 'ui-adaptive-content',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiControlGlyphComponent,
        UiDrawerComponent,
        UiDrawerContentComponent,
        NgTemplateOutlet,
    ],
    host: { style: 'display: contents' },
    template: `
        @if (session(); as model) {
            <ui-drawer
                [id]="model.id"
                [open]="true"
                [snapPoints]="points()"
                [showSwipeHandle]="adjustable()"
                [snapPoint]="point()"
                (snapPointChange)="setPoint($event)"
                [variant]="fullHeight() ? 'default' : 'inset'"
                (openChange)="!$event && model.panel.dismiss()"
            >
                <ui-drawer-content
                    [aria-label]="model.title"
                    [finalFocus]="false"
                    [class]="panelClass()"
                    [swipeToClose]="!model.fullscreen && model.panel.closeOnOutside !== false"
                    [closeOnEscape]="model.panel.closeOnEscape ?? true"
                    [closeOnOutsideClick]="model.panel.closeOnOutside ?? true"
                    [panelHeight]="
                        fullHeight() ? 'var(--drawer-viewport-height, 100dvh)' : null
                    "
                    [panelMaxHeight]="maxHeight()"
                >
                    <section
                        #body
                        [class.flexible]="adjustable()"
                        [class.maximized]="fullHeight()"
                        [class.searchable]="searchable()"
                        [attr.data-ui-task]="model.touch ? 'touch' : null"
                        [attr.data-ui-presentation]="model.fullscreen ? 'fullscreen' : 'drawer'"
                    >
                        <header #heading>
                            <span>{{ model.title }}</span>
                            @if (model.panel.selectedCount !== undefined) {
                                <output>{{ model.panel.selectedCount }}</output>
                            }
                            @if (adjustable()) {
                                <button type="button" (click)="resize()">
                                    {{ resizeLabel() }}
                                </button>
                            }
                            <button
                                type="button"
                                [attr.aria-label]="model.action()"
                                (click)="model.panel.dismiss()"
                            >
                                @if (
                                    model.panel.nested || model.panel.selectedCount !== undefined
                                ) {
                                    {{ model.action() }}
                                } @else {
                                    <svg [uiControlGlyph]="closeIcon" width="18" height="18"></svg>
                                }
                            </button>
                        </header>
                        <div class="results">
                            <ng-container [ngTemplateOutlet]="model.panel.template" />
                        </div>
                    </section>
                </ui-drawer-content>
            </ui-drawer>
        }
    `,
    styles: [
        `
            section,
            .results {
                display: flex;
                flex-direction: column;
                min-block-size: 0;
                min-inline-size: 0;
                --anchor-width: 100%;
                --available-width: 100%;
                --available-height: 100%;
            }
            section.flexible,
            section.maximized,
            .results {
                flex: 1 1 auto;
            }
            .results {
                overflow-y: auto;
                overscroll-behavior: contain;
            }
            header {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 0 0.625rem;
                padding-inline: 1rem 0.5rem;
                border-block-end: 1px solid var(--border);
                font-weight: 500;
                overflow-wrap: anywhere;
                max-block-size: 35dvh;
                overflow-y: auto;
                flex: none;
            }
            button {
                display: inline-flex;
                justify-content: center;
                align-items: center;
                flex: none;
                border-radius: var(--radius);
                margin-inline-start: auto;
                min-block-size: clamp(44px, 3rem, 56px);
                max-inline-size: 100%;
                min-inline-size: 44px;
                padding-inline: 0.5rem;
                color: var(--primary);
            }
            button:hover,
            button:focus-visible {
                background: var(--muted);
            }
            header > span {
                min-inline-size: 0;
                max-inline-size: 100%;
                padding-block: 0.25rem;
            }
            header > span:nth-last-child(2) {
                flex: 1 1 0;
            }
            /* A short screen needs both the wrapped title and the full touch target. */
            @media (max-height: 35rem) {
                header > span {
                    line-height: 1.25;
                    padding-block: 0.125rem;
                }
                button {
                    min-block-size: clamp(44px, 3rem, 52px);
                }
            }
            /* Inset drawers still need their content height. Only full-height pickers
               have a definite block size for queries about the software keyboard. */
            section.searchable {
                container: ui-picker / inline-size;
            }
            section.maximized.searchable {
                container-type: size;
            }
            /* Leave room for the editor and a touch row when the keyboard covers the page.
               The title can scroll while the count and dismissal action share its row. */
            @container ui-picker (max-height: 12rem) {
                header {
                    max-block-size: max(45px, 100cqh - 6.5rem);
                }
                header:has(output) {
                    column-gap: 0.25rem;
                }
                header > span {
                    flex: 1 1 0;
                    max-block-size: inherit;
                    overflow-y: auto;
                    padding-block: 0;
                }
                button {
                    min-block-size: 44px;
                }
            }
            /* Preserve the space around the focus ring even with a keyboard and safe insets. */
            @container ui-picker (max-height: 7.5rem) {
                .results {
                    --input-control-height: max(44px, 2.25rem);
                }
            }
            button + button {
                margin-inline-start: 0;
            }
            button:focus-visible {
                outline-offset: -3px;
            }
        `,
    ],
})
export class UiAdaptiveContentComponent {
    /**
     * Current header labels, options and transition callbacks supplied by the panel owner.
     */
    readonly session = input.required<DrawerSession>();
    protected readonly closeIcon = X;
    private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
    protected readonly searchable = computed(() => this.session().panel.search === true);
    private readonly minimum = signal(0.3);
    private readonly heights = computed(() => pickerSnapPoints(this.minimum()));
    private readonly choice = signal(1);
    private readonly keyboard = signal(false);
    /**
     * Give search the visible viewport while the keyboard is open. The existing template stays
     * mounted so the browser retains its selection range, composition and focus.
     */
    protected readonly fullHeight = computed(
        () => this.session().fullscreen || (this.searchable() && this.keyboard()),
    );
    protected readonly adjustable = computed(() => {
        const current = this.session();
        return (
            !this.fullHeight() &&
            current.policy.expandable !== false &&
            (current.panel.itemCount ?? 0) >= 9
        );
    });
    protected readonly points = computed(() => (this.adjustable() ? this.heights() : []));
    protected readonly point = computed(() => this.heights()[this.keyboard() ? 2 : this.choice()]);
    protected readonly panelClass = computed(() => {
        if (this.fullHeight()) return 'ui-adaptive-fullscreen';
        return this.adjustable() ? 'ui-adaptive-snaps' : '';
    });
    protected readonly maxHeight = computed(() => {
        if (this.fullHeight()) return '100dvh';
        return this.adjustable() ? '95dvh' : '88dvh';
    });
    private readonly text = injectUiText();
    protected readonly resizeLabel = computed(() => {
        const labels = this.session()?.policy;
        return this.choice() < 2
            ? (labels?.expandLabel ?? this.text('ui.panel.expand', 'Expand', 'Expand', 'Развернуть'))
            : (labels?.collapseLabel ?? this.text('ui.panel.collapse', 'Collapse', 'Collapse', 'Свернуть'));
    });

    /**
     * Cycles through all heights with a keyboard or tap, independently of swiping.
     */
    protected resize(): void {
        this.choice.update((index) => (index + 1) % this.heights().length);
    }

    /**
     * Remember which stop the user picked, even if text reflows or a keyboard changes its height.
     * Ignore a late swipe from a previous layout.
     */
    protected setPoint(value: UiDrawerSnapPoint | null | undefined): void {
        if (this.keyboard() || typeof value !== 'number') return;
        const index = this.heights().indexOf(value);
        if (index >= 0) this.choice.set(index);
    }

    private readonly body = viewChild<ElementRef<HTMLElement>>('body');

    /**
     * Waits for portal attachment before registering the active panel and moving focus.
     * Header measurements never move focus. Changing the selection count or resizing a
     * searchable panel keeps the original editor mounted.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const heading = this.heading()?.nativeElement;
            const view = heading?.ownerDocument.defaultView;
            if (!heading || !view || !this.adjustable()) return;
            const search = this.searchable();
            let frame = 0;

            /**
             * Reserve the handle, one touch row with padding, and the optional search field.
             * Measure the wrapping header independently of the translated results area so a
             * change in the drawer height cannot trigger a resize loop.
             */
            const measure = (): void => {
                frame = 0;
                if (!heading.isConnected || view.innerHeight <= 0) return;
                const root = heading.ownerDocument.documentElement;
                const rem = Number.parseFloat(view.getComputedStyle(root).fontSize) || 16;
                const handleAndBorder = 28;
                const results = (search ? 8.5 : 6) * rem;
                this.minimum.set(
                    (heading.offsetHeight + handleAndBorder + results) / view.innerHeight,
                );
            };

            /**
             * Coalesce orientation changes and text reflow into one measurement per frame.
             */
            const schedule = (): void => {
                if (!frame) frame = view.requestAnimationFrame(measure);
            };
            const observer = view.ResizeObserver ? new view.ResizeObserver(schedule) : null;
            observer?.observe(heading);
            view.addEventListener('resize', schedule);
            schedule();
            cleanup(() => {
                observer?.disconnect();
                view.removeEventListener('resize', schedule);
                view.cancelAnimationFrame(frame);
            });
        });

        afterRenderEffect((cleanup) => {
            const body = this.body()?.nativeElement;
            const view = body?.ownerDocument.defaultView;
            if (!body || !view) return;
            const viewport = view.visualViewport;
            if (viewport && (this.searchable() || this.adjustable())) {
                /**
                 * Ignore pinch zoom and chrome movement. Keep the user's snap position on blur.
                 */
                const update = (): void => {
                    this.keyboard.set(
                        viewport.scale === 1 && view.innerHeight - viewport.height > 110,
                    );
                };
                update();
                viewport.addEventListener('resize', update);
                cleanup(() => viewport.removeEventListener('resize', update));
            }
            // The deferred Angular view can exist one render before the drawer portal attaches.
            const frame = view.requestAnimationFrame(() => {
                if (body.isConnected) this.session()?.mount(body);
            });
            cleanup(() => view.cancelAnimationFrame(frame));
        });
    }
}
