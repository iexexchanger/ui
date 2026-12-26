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
                [variant]="model.fullscreen ? 'default' : 'inset'"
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
                        model.fullscreen ? 'var(--drawer-viewport-height, 100dvh)' : null
                    "
                    [panelMaxHeight]="maxHeight()"
                >
                    <section
                        #body
                        [class.flexible]="adjustable()"
                        [attr.data-ui-task]="model.touch ? 'touch' : null"
                        [attr.data-ui-presentation]="model.fullscreen ? 'fullscreen' : 'drawer'"
                    >
                        <header>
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
            section[data-ui-presentation='fullscreen'],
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
                gap: 0.625rem;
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
                min-block-size: max(44px, 3rem);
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
    /** Current header labels, options and transition callbacks from the panel owner. */
    readonly session = input.required<DrawerSession>();
    protected readonly closeIcon = X;
    private readonly choice = signal(0.6);
    private readonly keyboard = signal(false);
    protected readonly adjustable = computed(() => {
        const current = this.session();
        return (
            !!current &&
            !current.fullscreen &&
            current.policy.expandable !== false &&
            (current.panel.itemCount ?? 0) >= 9
        );
    });
    protected readonly points = computed(() => (this.adjustable() ? [0.3, 0.6, 0.95] : []));
    protected readonly point = computed(() => (this.keyboard() ? 0.95 : this.choice()));
    protected readonly panelClass = computed(() => {
        if (this.session()?.fullscreen) return 'ui-adaptive-fullscreen';
        return this.adjustable() ? 'ui-adaptive-snaps' : '';
    });
    protected readonly maxHeight = computed(() => {
        if (this.session()?.fullscreen) return '100dvh';
        return this.adjustable() ? '95dvh' : '88dvh';
    });
    private readonly text = injectUiText();
    protected readonly resizeLabel = computed(() => {
        const labels = this.session()?.policy;
        return this.choice() < 0.95
            ? (labels?.expandLabel ?? this.text('ui.panel.expand', 'Expand', 'Expand', 'Развернуть'))
            : (labels?.collapseLabel ?? this.text('ui.panel.collapse', 'Collapse', 'Collapse', 'Свернуть'));
    });

    /**
     * Cycles through all heights with a keyboard or tap, independently of swiping.
     */
    protected resize(): void {
        const current = this.choice();
        this.choice.set(current < 0.6 ? 0.6 : current < 0.95 ? 0.95 : 0.3);
    }

    /**
     * Preserve the last explicit selection while the visual viewport is contracted.
     */
    protected setPoint(value: UiDrawerSnapPoint | null | undefined): void {
        if (!this.keyboard() && typeof value === 'number') this.choice.set(value);
    }

    private readonly body = viewChild<ElementRef<HTMLElement>>('body');

    /**
     * Waits for portal attachment before registering the active panel and moving focus.
     * Selection count changes do not trigger another initial focus request.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const body = this.body()?.nativeElement;
            const view = body?.ownerDocument.defaultView;
            if (!body || !view) return;
            const viewport = view.visualViewport;
            if (viewport && this.adjustable()) {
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
