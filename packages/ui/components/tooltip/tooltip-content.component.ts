import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    effect,
    inject,
    input,
    signal,
    viewChild,
    booleanAttribute,
} from '@angular/core';
import type { AfterViewInit, TemplateRef } from '@angular/core';
import { UiAnchoredOverlay } from '../../core/overlay/anchored-overlay';
import { cn } from '../../utils';
import { excludeTooltipTabStops } from './tooltip-tab-stops';
import { UiTooltipComponent } from './tooltip.component';
import type { UiTooltipAlign, UiTooltipSide } from './tooltip.types';

/**
 * Displays a high-contrast tooltip with compact text, a small arrow, and matching entrance and exit
 * transitions without blur. The shared CDK controller handles portal geometry, lifetime and
 * reduced motion. Keep the button's accessible name independent of the tooltip and show essential
 * instructions directly in the interface.
 */
@Component({
    selector: 'ui-tooltip-content',
    template: `
        <ng-template #contentTemplate>
            <div
                [id]="tooltip.getContentId()"
                [class]="contentClass()"
                data-slot="tooltip-content"
                data-ui-tooltip-overlay="true"
                aria-hidden="true"
                [attr.data-state]="tooltip.isOpen() ? 'open' : 'closed'"
                [attr.data-open]="tooltip.isOpen() ? '' : null"
                [attr.data-closed]="tooltip.isOpen() ? null : ''"
                [attr.data-side]="floating.placedSide()"
                [attr.data-align]="align()"
                [attr.dir]="floating.direction()"
                [attr.inert]="tooltip.isOpen() ? null : ''"
                [style.pointer-events]="tooltip.hoverable() ? null : 'none'"
                (pointerenter)="tooltip.onContentPointerEnter()"
                (pointerleave)="tooltip.onContentPointerLeave($event)"
            >
                <div class="ui-tooltip-body"><ng-content /></div>
                @if (showArrow()) {
                    <span class="ui-tooltip-arrow" data-slot="tooltip-arrow" aria-hidden="true"></span>
                }
            </div>
        </ng-template>
    `,
    styles: [
        `
            :host {
                display: contents;
            }
            .ui-tooltip-content {
                position: relative;
                max-width: min(20rem, var(--available-width));
                max-height: var(--available-height);
                transform-origin: var(--ui-tooltip-transform-origin, var(--transform-origin));
                --ui-tooltip-x: 0px;
                --ui-tooltip-y: 0px;
            }
            .ui-tooltip-body {
                display: flex;
                align-items: center;
                gap: 0.375rem;
                min-width: 0;
                max-height: max(0px, calc(var(--available-height) - 0.75rem));
                overflow: auto;
                overflow-wrap: anywhere;
                overscroll-behavior: contain;
            }
            .ui-tooltip-content:has([data-slot='kbd']) {
                padding-inline-end: 0.375rem;
            }
            .ui-tooltip-content[data-side='top'] {
                --ui-tooltip-y: 8px;
            }
            .ui-tooltip-content[data-side='bottom'] {
                --ui-tooltip-y: -8px;
            }
            .ui-tooltip-content[data-side='left'] {
                --ui-tooltip-x: 8px;
            }
            .ui-tooltip-content[data-side='right'] {
                --ui-tooltip-x: -8px;
            }
            .ui-tooltip-content[data-state='open'] {
                animation: ui-tooltip-enter 150ms ease-out;
            }
            .ui-tooltip-content[data-state='closed'] {
                animation: ui-tooltip-exit 150ms ease-in forwards;
                pointer-events: none;
            }
            .ui-tooltip-arrow {
                position: absolute;
                z-index: -1;
                width: 10px;
                height: 10px;
                border-radius: 2px;
                background: inherit;
                pointer-events: none;
                transform: rotate(45deg);
            }
            .ui-tooltip-content[data-side='top'] .ui-tooltip-arrow {
                bottom: -4px;
                left: var(--ui-tooltip-arrow-offset, 50%);
                translate: -50% 0;
            }
            .ui-tooltip-content[data-side='bottom'] .ui-tooltip-arrow {
                top: -4px;
                left: var(--ui-tooltip-arrow-offset, 50%);
                translate: -50% 0;
            }
            .ui-tooltip-content[data-side='left'] .ui-tooltip-arrow {
                right: -4px;
                top: var(--ui-tooltip-arrow-offset, 50%);
                translate: 0 -50%;
            }
            .ui-tooltip-content[data-side='right'] .ui-tooltip-arrow {
                left: -4px;
                top: var(--ui-tooltip-arrow-offset, 50%);
                translate: 0 -50%;
            }
            @keyframes ui-tooltip-enter {
                from {
                    opacity: 0;
                    transform: translate(var(--ui-tooltip-x), var(--ui-tooltip-y)) scale(0.95);
                }
                to {
                    opacity: 1;
                    transform: translate(0, 0) scale(1);
                }
            }
            @keyframes ui-tooltip-exit {
                from {
                    opacity: 1;
                    transform: scale(1);
                }
                to {
                    opacity: 0;
                    transform: scale(0.95);
                }
            }
            .ui-tooltip-content[data-ui-no-animation] {
                animation: none;
            }
            @media (prefers-reduced-motion: reduce) {
                .ui-tooltip-content[data-state] {
                    animation: none;
                }
            }
        `,
    ],
    host: { 'data-slot': 'tooltip-content-host' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTooltipContentComponent implements AfterViewInit {
    protected readonly tooltip = inject(UiTooltipComponent);
    protected readonly floating = new UiAnchoredOverlay();
    private readonly template = viewChild.required<TemplateRef<unknown>>('contentTemplate');
    private readonly ready = signal(false);
    private stopTabStops: (() => void) | null = null;

    /**
     * Defaults to centered above the button with a four-pixel gap. Logical sides follow the text
     * direction in RTL.
     */
    readonly side = input<UiTooltipSide>('top');
    readonly align = input<UiTooltipAlign>('center');
    readonly sideOffset = input(4);
    readonly alignOffset = input(0);
    readonly collisionPadding = input(8);
    readonly showArrow = input(true, { transform: booleanAttribute });
    readonly className = input<string>('', { alias: 'class' });

    protected readonly contentClass = computed(() =>
        cn(
            'ui-anchored-overlay ui-tooltip-content isolate z-50 inline-flex w-fit items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs text-background',
            '**:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm',
            this.className(),
        ),
    );

    /**
     * Updates the portal when inputs change. The arrow reuses measurements from the shared
     * controller without extra observers or animation loops.
     */
    constructor() {
        effect(() => {
            if (!this.ready()) {
                return;
            }
            this.floating.synchronize({
                open: this.tooltip.isOpen(),
                acceptsKeydown: this.tooltip.isOpen,
                anchor: this.tooltip.getTriggerElement(),
                template: this.template(),
                side: this.side(),
                align: this.align(),
                sideOffset: this.sideOffset(),
                alignOffset: this.alignOffset(),
                collisionPadding: this.collisionPadding(),
                exitDuration: 150,
                onPosition: (anchor, pane) => this.positionArrow(anchor, pane),
                onOpen: (panel) => {
                    this.stopTabStops = excludeTooltipTabStops(panel);
                },
                onPanelChange: (panel) => {
                    this.tooltip.registerPanel(panel);
                    if (!panel) {
                        this.stopTabStops?.();
                        this.stopTabStops = null;
                    }
                },
                onOutside: (event) => {
                    if (this.tooltip.shouldCloseFromOutsidePointer(event)) {
                        this.tooltip.forceClose();
                    }
                },
                onKeydown: (event) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        this.tooltip.forceClose();
                    }
                },
                onDetach: () => this.tooltip.forceClose(),
            });
        });
        inject(DestroyRef).onDestroy(() => this.stopTabStops?.());
    }

    /**
     * Allows portal creation once the content template is available.
     */
    ngAfterViewInit(): void {
        this.ready.set(true);
    }

    /**
     * Aligns the arrow with the button's center after a viewport collision. Measure the stationary
     * CDK container to avoid distortion from the panel's entrance scale. An eight-pixel inset keeps
     * the arrow clear of rounded corners.
     */
    private positionArrow(anchor: HTMLElement, pane: HTMLElement): void {
        const anchorRect = anchor.getBoundingClientRect();
        const paneRect = pane.getBoundingClientRect();
        const side = this.floating.placedSide();
        const horizontal = side === 'top' || side === 'bottom';
        const size = horizontal ? paneRect.width : paneRect.height;
        const center = horizontal
            ? anchorRect.left + anchorRect.width / 2 - paneRect.left
            : anchorRect.top + anchorRect.height / 2 - paneRect.top;
        const padding = Math.min(8, size / 2);
        const offset = Math.max(padding, Math.min(center, size - padding));
        pane.style.setProperty('--ui-tooltip-arrow-offset', `${offset}px`);
        const origin = horizontal
            ? `${offset}px ${side === 'top' ? 'bottom' : 'top'}`
            : `${side === 'left' ? 'right' : 'left'} ${offset}px`;
        pane.style.setProperty('--ui-tooltip-transform-origin', origin);
    }
}
