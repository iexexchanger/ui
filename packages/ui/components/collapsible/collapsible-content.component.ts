import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    Renderer2,
    TemplateRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    contentChild,
    inject,
    input,
    signal,
    untracked,
} from '@angular/core';
import type { OnInit } from '@angular/core';
import { cn } from '../../utils';
import { UiCollapsibleComponent } from './collapsible.component';
import {
    measureExpandedPanel,
    overridePanelStyles,
    panelMotionDuration,
    waitForPanelMotion,
} from './collapsible-motion';
import type { UiCollapsibleDimensions } from './collapsible-motion';
import type { UiCollapsibleTransitionStatus } from './collapsible.types';

/**
 * Renders collapsible content on the host itself. Transitions are instant by default. Use
 * `ui-collapsible-animated` for a height transition or supply custom CSS. Wrap content in
 * `ng-template` to defer Angular component creation. The model owner still approves opening for
 * find-in-page matches.
 */
@Component({
    selector: 'ui-collapsible-content, [uiCollapsibleContent]',
    imports: [NgTemplateOutlet],
    template: `
        @if (shouldRender()) {
            @if (lazyContent(); as content) {
                <ng-container [ngTemplateOutlet]="content" />
            } @else {
                <ng-content />
            }
        }
    `,
    styleUrl: './collapsible-content.component.scss',
    host: {
        'data-slot': 'collapsible-content',
        '[attr.id]': 'panelId()',
        '[class]': 'hostClass()',
        '[attr.hidden]': 'hiddenAttribute()',
        '[attr.aria-hidden]': 'blocked() ? "true" : null',
        '[attr.inert]': 'blocked() ? "" : null',
        '[attr.data-state]': 'visualOpen() ? "open" : "closed"',
        '[attr.data-open]': 'visualOpen() ? "" : null',
        '[attr.data-closed]': 'visualOpen() ? null : ""',
        '[attr.data-disabled]': 'collapsible.disabled() ? "" : null',
        '[attr.data-starting-style]': 'phase() === "starting" ? "" : null',
        '[attr.data-ending-style]': 'phase() === "ending" ? "" : null',
        '(beforematch)': 'onBeforeMatch($event)',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCollapsibleContentComponent implements OnInit {
    protected readonly collapsible = inject(UiCollapsibleComponent);
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly renderer = inject(Renderer2);
    private readonly destroyRef = inject(DestroyRef);

    readonly id = input<string | null>(null);
    readonly className = input<string>('', { alias: 'class' });
    readonly keepMounted = input(false, { transform: booleanAttribute });
    readonly hiddenUntilFound = input(false, { transform: booleanAttribute });
    protected readonly lazyContent = contentChild<TemplateRef<unknown>>(TemplateRef, {
        descendants: false,
    });
    protected readonly panelId = computed<string>(
        () => this.id() ?? this.collapsible.getDefaultContentId(),
    );
    protected readonly hostClass = computed<string>(() => cn('block', this.className()));
    protected readonly visualOpen = signal(false);
    protected readonly phase = signal<UiCollapsibleTransitionStatus>('idle');
    private readonly mounted = signal(false);
    private readonly skipMotion = signal(false);
    protected readonly shouldRender = computed<boolean>(() => {
        return (
            this.collapsible.isOpen() ||
            this.mounted() ||
            this.keepMounted() ||
            this.hiddenUntilFound()
        );
    });
    protected readonly hiddenAttribute = computed<'' | 'until-found' | null>(() => {
        if (this.collapsible.isOpen() || this.mounted()) {
            return null;
        }
        return this.hiddenUntilFound() ? 'until-found' : '';
    });

    /**
     * During exit the panel remains visible but no longer interactive. Browser search resumes once
     * `hidden="until-found"` is restored.
     */
    protected readonly blocked = computed(
        () => !this.visualOpen() && this.hiddenAttribute() !== 'until-found',
    );

    private lastOpen: boolean | null = null;
    private generation = 0;
    private frame: number | null = null;
    private stopWaiting: (() => void) | null = null;
    private restoreInitialMotion: (() => void) | null = null;

    /**
     * Synchronizes the DOM after Angular creates the nested view. Measure only when `open` changes
     * so expanded content can resize naturally without an observer and layout loop. SSR skips
     * `afterRenderEffect` and uses the initial host bindings.
     */
    constructor() {
        afterRenderEffect({
            mixedReadWrite: (): void => {
                const open = this.collapsible.isOpen();
                const skip = this.skipMotion();
                untracked(() => this.synchronize(open, skip));
            },
        });
        this.destroyRef.onDestroy((): void => {
            this.cancelPending();
            this.restoreInitialMotion?.();
        });
    }

    /**
     * Sets the initial state before the first paint, including SSR. Detaches this panel from its
     * root on destruction.
     */
    ngOnInit(): void {
        const open = this.collapsible.isOpen();
        this.visualOpen.set(open);
        this.mounted.set(open);
        this.destroyRef.onDestroy(this.collapsible.registerPanel(this.panelId));
    }

    /**
     * Handles matches only in this closed panel. Browsers remove `hidden` after the event, so even
     * canceled requests require a check after the next render when the `open` owner has responded.
     *
     * @param event A `beforematch` event that may bubble from a nested panel.
     */
    protected onBeforeMatch(event: Event): void {
        if (
            event.target !== this.element ||
            !this.hiddenUntilFound() ||
            this.collapsible.isOpen()
        ) {
            return;
        }
        this.skipMotion.set(true);
        if (!this.collapsible.disabled()) {
            this.collapsible.requestOpenChange(true, 'none', event);
        }
    }

    /**
     * Starts a transition only when the root's state changes. Measure the current height before
     * setting exit attributes. Reversing an unfinished exit skips the initial zero so the
     * transition continues from the current height.
     *
     * @param open Panel visibility confirmed by the root.
     * @param skip Whether a search match should bypass the entrance animation.
     */
    private synchronize(open: boolean, skip: boolean): void {
        if (this.lastOpen === null) {
            this.lastOpen = open;
            if (open) {
                this.restoreInitialMotion = overridePanelStyles(this.element, {
                    animation: 'none',
                    transition: 'none',
                });
            }
            this.clearDimensions();
            return;
        }
        if (open === this.lastOpen) {
            if (skip && !open) {
                // Angular already saw this value and will not restore the attribute the browser
                // removed after `beforematch`.
                if (this.hiddenAttribute() === 'until-found') {
                    this.renderer.setAttribute(this.element, 'hidden', 'until-found');
                }
                this.skipMotion.set(false);
            }
            return;
        }

        const interrupted =
            this.phase() !== 'idle' || this.stopWaiting !== null || this.frame !== null;
        const view = this.element.ownerDocument.defaultView;
        const reducedMotion =
            view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        const currentBox = !open && !reducedMotion ? this.element.getBoundingClientRect() : null;
        this.cancelPending();
        this.restoreInitialMotion?.();
        this.restoreInitialMotion = null;
        this.lastOpen = open;
        this.mounted.set(true);
        const generation = this.generation;

        if (!open) {
            this.collapsible.restoreFocus(this.element);
            if (!currentBox) {
                this.finish(false, generation);
                return;
            }
            this.setDimensions({ height: currentBox.height, width: currentBox.width });
            /*
             * Force a separate style calculation to commit the pixel height before setting
             * `data-closed`. Otherwise the browser jumps from `auto` to zero without interpolating.
             */
            this.element.getBoundingClientRect();
            this.applyState(false, 'ending');
            this.waitForCompletion(false, generation);
            return;
        }

        if (skip || reducedMotion) {
            const restore = overridePanelStyles(this.element, {
                animation: 'none',
                transition: 'none',
            });
            this.applyState(true, 'idle');
            this.element.getBoundingClientRect();
            this.finish(true, generation);
            this.skipMotion.set(false);
            /*
             * Restore CSS after committing the open state. As with `defaultOpen`, a search match
             * suppresses entrance motion until the next close.
             */
            this.restoreInitialMotion = restore;
            return;
        }

        this.setDimensions(measureExpandedPanel(this.element, interrupted));
        this.applyState(true, interrupted ? 'idle' : 'starting');
        this.element.getBoundingClientRect();
        if (!view || panelMotionDuration(this.element) <= 0) {
            this.finish(true, generation);
            return;
        }
        this.frame = view.requestAnimationFrame((): void => {
            this.frame = null;
            if (generation !== this.generation || this.destroyRef.destroyed) {
                return;
            }
            this.applyState(true, 'idle');
            this.waitForCompletion(true, generation);
        });
    }

    /**
     * Writes the phase to signals and the DOM before reading geometry. Write immediately only at
     * transition boundaries to keep Angular from coalescing the initial and final styles into one
     * frame. Host bindings retain the same values on later renders and during SSR.
     */
    private applyState(open: boolean, phase: UiCollapsibleTransitionStatus): void {
        this.visualOpen.set(open);
        this.phase.set(phase);
        this.collapsible.setTransitionStatus(phase);
        this.renderer.setAttribute(this.element, 'data-state', open ? 'open' : 'closed');
        this.toggleAttribute('data-open', open);
        this.toggleAttribute('data-closed', !open);
        this.toggleAttribute('data-starting-style', phase === 'starting');
        this.toggleAttribute('data-ending-style', phase === 'ending');
    }

    /**
     * Toggles a boolean data attribute by presence. State selectors rely on its presence rather
     * than the strings `true` or `false`.
     */
    private toggleAttribute(name: string, present: boolean): void {
        if (present) {
            this.renderer.setAttribute(this.element, name, '');
        } else {
            this.renderer.removeAttribute(this.element, name);
        }
    }

    /**
     * Exposes measured dimensions to custom transitions and keyframes. Retains the old height
     * variable for existing styles.
     */
    private setDimensions(dimensions: UiCollapsibleDimensions): void {
        this.element.style.setProperty('--collapsible-panel-height', `${dimensions.height}px`);
        this.element.style.setProperty('--collapsible-panel-width', `${dimensions.width}px`);
        this.element.style.setProperty('--ui-collapsible-content-height', `${dimensions.height}px`);
    }

    /**
     * Restores natural sizing after expansion so nested panels, images, and dynamic rows can grow
     * without clipping.
     */
    private clearDimensions(): void {
        for (const property of [
            '--collapsible-panel-height',
            '--collapsible-panel-width',
            '--ui-collapsible-content-height',
        ]) {
            this.element.style.setProperty(property, 'auto');
        }
    }

    /**
     * Tracks the panel's own CSS animations after styles apply. A generation counter prevents stale
     * exit callbacks from closing a reopened panel.
     */
    private waitForCompletion(open: boolean, generation: number): void {
        this.element.getBoundingClientRect();
        let completed = false;
        const cleanup = waitForPanelMotion(this.element, (): void => {
            completed = true;
            this.finish(open, generation);
        });
        if (!completed && generation === this.generation) {
            this.stopWaiting = cleanup;
        } else {
            cleanup();
        }
    }

    /**
     * Completes only the current transition and releases closed content. `keepMounted` and
     * `hiddenUntilFound` retain the view through `shouldRender`.
     */
    private finish(open: boolean, generation: number): void {
        if (
            generation !== this.generation ||
            this.destroyRef.destroyed ||
            open !== this.collapsible.isOpen()
        ) {
            return;
        }
        this.stopWaiting = null;
        this.applyState(open, 'idle');
        if (open) {
            this.clearDimensions();
        } else {
            this.mounted.set(false);
        }
    }

    /**
     * Cancels pending completion callbacks without interrupting CSS interpolation. Rapid reversals
     * can continue without resetting the height to zero.
     */
    private cancelPending(): void {
        this.generation += 1;
        this.stopWaiting?.();
        this.stopWaiting = null;
        if (this.frame !== null) {
            this.element.ownerDocument.defaultView?.cancelAnimationFrame(this.frame);
            this.frame = null;
        }
    }
}
