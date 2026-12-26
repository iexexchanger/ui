import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    model,
    numberAttribute,
    output,
    untracked,
} from '@angular/core';

import { UiIdGenerator } from '../../utils/id-generator';
import { clampNumber } from '../../utils/number';
import type { UiResizableOrientation } from './resizable.types';

/**
 * Captures geometry on pointerdown so movement uses coordinate deltas without recalculating the
 * grid on every frame. The original model can exceed the displayed range. The last gesture write
 * distinguishes independent size updates from the application.
 */
interface ResizeGesture {
    readonly handle: HTMLElement;
    readonly pointerId: number;
    readonly start: number;
    readonly initialSize: number;
    readonly initialModel: number;
    readonly minimum: number;
    readonly maximum: number;
    lastModel: number;
    readonly extent: number;
    readonly direction: number;
    readonly vertical: boolean;
}

/**
 * Places two panels on adjacent CSS Grid tracks. Mark their content with `uiResizablePrimary` and
 * `uiResizableSecondary`. Horizontal movement follows text direction. For vertical layouts, give
 * the container a height so the separator has room to move.
 */
@Component({
    selector: 'ui-resizable',
    exportAs: 'uiResizable',
    template: `
        <div [id]="panelId" class="min-h-0 min-w-0 overflow-auto" data-slot="resizable-primary">
            <ng-content select="[uiResizablePrimary]" />
        </div>
        <div
            #handle
            role="separator"
            data-slot="resizable-handle"
            class="relative grid touch-none select-none place-items-center text-muted-foreground
                focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring
                hover:text-foreground"
            [attr.tabindex]="disabled() ? -1 : 0"
            [attr.aria-disabled]="disabled() ? 'true' : null"
            [attr.aria-label]="localizedLabel()"
            [attr.aria-controls]="panelId"
            [attr.aria-orientation]="vertical() ? 'horizontal' : 'vertical'"
            [attr.aria-valuenow]="percentage()"
            [attr.aria-valuemin]="minimum()"
            [attr.aria-valuemax]="maximum()"
            [attr.aria-valuetext]="percentage() + '%'"
            (keydown)="onKeydown($event)"
            (pointerdown)="startDrag($event, handle)"
            (pointermove)="moveDrag($event)"
            (pointerup)="moveDrag($event); finishDrag(true, $event.pointerId)"
            (pointercancel)="finishDrag(false, $event.pointerId)"
            (lostpointercapture)="finishDrag(false, $event.pointerId)"
        >
            <span aria-hidden="true" class="rounded-full bg-current"></span>
        </div>
        <div class="min-h-0 min-w-0 overflow-auto" data-slot="resizable-secondary">
            <ng-content select="[uiResizableSecondary]" />
        </div>
    `,
    styles: [
        `
            :host {
                display: grid;
                min-width: 0;
                min-height: 0;
            }
            [role='separator'] {
                cursor: col-resize;
            }
            [role='separator']::before {
                content: '';
                position: absolute;
                width: 1px;
                height: 100%;
                background: var(--border);
            }
            [role='separator'] span {
                z-index: 1;
                width: 3px;
                height: 1.5rem;
            }
            [aria-orientation='horizontal'] {
                cursor: row-resize;
            }
            [aria-orientation='horizontal']::before {
                height: 1px;
                width: 100%;
            }
            [aria-orientation='horizontal'] span {
                width: 1.5rem;
                height: 3px;
            }
            [aria-disabled='true'] {
                cursor: default;
                opacity: 0.5;
                touch-action: auto;
            }
        `,
    ],
    host: {
        'data-slot': 'resizable',
        '[attr.data-orientation]': 'orientation()',
        '[style.grid-template-columns]': 'vertical() ? "minmax(0, 1fr)" : tracks()',
        '[style.grid-template-rows]': 'vertical() ? tracks() : "minmax(0, 1fr)"',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiResizableComponent {
    /**
     * Accessible name of the first panel for the resize control.
     */
    readonly label = input($localize`:@@uiResizable.label:Размер первой панели`);
    protected readonly localizedLabel = uiLabel(this.label, 'uiResizable.label', 'First panel size');

    /**
     * First panel's percentage of available space, excluding the separator. Clamps out-of-range
     * external values for display only.
     */
    readonly size = model(50);

    /**
     * Minimum percentage for the first panel.
     */
    readonly minSize = input(10, { transform: numberAttribute });

    /**
     * Maximum percentage for the first panel. `minSize` takes precedence if the limits conflict.
     */
    readonly maxSize = input(90, { transform: numberAttribute });

    /**
     * Arrow key increment in percentage points. Use steps as small as 0.01 for finer control.
     */
    readonly step = input(5, { transform: numberAttribute });

    /**
     * Direction of movement, perpendicular to the separator.
     */
    readonly orientation = input<UiResizableOrientation>('horizontal');

    /**
     * Disables resizing and cancels any drag in progress.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Emits a completed resize without intermediate drag updates.
     */
    readonly resizeEnd = output<number>();

    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private gesture: ResizeGesture | null = null;
    private undo: { readonly previous: number; readonly applied: number } | null = null;
    protected readonly panelId = inject(UiIdGenerator).getId('ui-resizable-primary-');
    protected readonly vertical = computed(() => this.orientation() === 'vertical');
    protected readonly minimum = computed(() => {
        const value = this.minSize();
        return Number.isFinite(value) ? clampNumber(value, 0, 100) : 10;
    });
    protected readonly maximum = computed(() => {
        const value = this.maxSize();
        return clampNumber(Number.isFinite(value) ? value : 90, this.minimum(), 100);
    });
    protected readonly percentage = computed(() => this.normalize(this.size()));
    protected readonly tracks = computed(() => {
        const primary = this.percentage();
        return `minmax(0, ${primary}fr) 1.5rem minmax(0, ${100 - primary}fr)`;
    });

    /**
     * Changing the axis or limits cancels the gesture. An independent size update preserves the
     * parent's new value and discards old coordinates. An interrupted drag preserves the previous
     * committed edit for undo. Destruction releases pointer capture without emitting to the parent.
     */
    constructor() {
        effect(() => {
            const disabled = this.disabled();
            const vertical = this.vertical();
            const model = this.size();
            const minimum = this.minimum();
            const maximum = this.maximum();
            const gesture = this.gesture;
            // Intermediate pointer positions remain reversible until the gesture commits.
            // A replacement from the owner must invalidate the earlier undo target.
            const localDrag = gesture && Object.is(model, gesture.lastModel);
            if (!localDrag && this.undo && !Object.is(model, this.undo.applied)) this.undo = null;
            if (!gesture) return;
            if (!localDrag) {
                this.releaseCapture();
            } else if (
                disabled ||
                gesture.vertical !== vertical ||
                gesture.minimum !== minimum ||
                gesture.maximum !== maximum
            ) {
                untracked(() => this.finishDrag(false));
            }
        });
        inject(DestroyRef).onDestroy(() => this.releaseCapture());
    }

    /**
     * Handles arrow keys on the active axis. Shift requests the finest supported step.
     * Ctrl/Cmd+Z reverts one committed local change.
     * External size writes invalidate the previous undo target. Leaves IME selection to the browser,
     * including transitional key code 229. Escape cancels a gesture so the next press can reach the
     * enclosing dialog.
     */
    protected onKeydown(event: KeyboardEvent): void {
        if (
            this.disabled() ||
            event.defaultPrevented ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.altKey
        ) {
            return;
        }
        if (event.ctrlKey || event.metaKey) {
            if (
                this.undo &&
                !this.gesture &&
                !event.shiftKey &&
                event.ctrlKey !== event.metaKey &&
                event.key.toLowerCase() === 'z' &&
                Object.is(this.size(), this.undo.applied)
            ) {
                event.preventDefault();
                const previous = this.undo.previous;
                this.undo = null;
                this.size.set(previous);
                this.resizeEnd.emit(this.percentage());
            }
            return;
        }
        if (this.gesture) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                this.finishDrag(false);
            }
            return;
        }

        const next = this.keyboardSize(event.key, event.shiftKey);
        if (next === null) {
            return;
        }
        event.preventDefault();
        const value = this.normalize(next);
        if (value !== this.percentage()) {
            this.undo = { previous: this.size(), applied: value };
            this.size.set(value);
            this.resizeEnd.emit(value);
        }
    }

    /**
     * Captures the primary pointer so dragging can continue outside the handle. Measures the grid
     * inside its borders, converts to screen scale, then subtracts the separator. Later movement
     * needs no measurements.
     * @param handle Focusable separator between grid tracks.
     */
    protected startDrag(event: PointerEvent, handle: HTMLElement): void {
        if (this.disabled() || this.gesture || !event.isPrimary || event.button !== 0) {
            return;
        }
        const vertical = this.vertical();
        const bounds = this.element.getBoundingClientRect();
        const divider = handle.getBoundingClientRect();
        const offset = vertical ? this.element.offsetHeight : this.element.offsetWidth;
        const client = vertical ? this.element.clientHeight : this.element.clientWidth;
        const visible = vertical ? bounds.height : bounds.width;
        const inner = offset > 0 ? (visible * client) / offset : visible;
        const extent = inner - (vertical ? divider.height : divider.width);
        if (extent <= 0) {
            return;
        }
        event.preventDefault();
        handle.focus({ preventScroll: true });
        handle.setPointerCapture?.(event.pointerId);
        this.gesture = {
            handle,
            pointerId: event.pointerId,
            vertical,
            start: vertical ? event.clientY : event.clientX,
            initialSize: this.percentage(),
            initialModel: this.size(),
            lastModel: this.size(),
            minimum: this.minimum(),
            maximum: this.maximum(),
            extent,
            direction: vertical ? 1 : this.inlineDirection(),
        };
    }

    /**
     * Converts movement on the original axis to a fraction of the available length. Includes the
     * release position if the last move event was missed.
     */
    protected moveDrag(event: PointerEvent): void {
        const gesture = this.gesture;
        if (!gesture || gesture.pointerId !== event.pointerId || this.disabled()) {
            return;
        }
        const current = gesture.vertical ? event.clientY : event.clientX;
        const delta = ((current - gesture.start) * gesture.direction * 100) / gesture.extent;
        const value = this.normalize(gesture.initialSize + delta);
        if (value !== this.percentage()) {
            gesture.lastModel = value === gesture.initialSize ? gesture.initialModel : value;
            this.size.set(gesture.lastModel);
        }
    }

    /**
     * Restores the original unclamped model on cancellation. Emits completion only for a drag that
     * changed the size. Duplicate lost capture events are harmless.
     */
    protected finishDrag(commit: boolean, pointerId?: number): void {
        const gesture = this.gesture;
        if (!gesture || (pointerId !== undefined && pointerId !== gesture.pointerId)) {
            return;
        }
        this.releaseCapture();
        if (Object.is(gesture.initialModel, gesture.lastModel)) {
            return;
        }
        if (commit) {
            this.undo = { previous: gesture.initialModel, applied: gesture.lastModel };
            this.resizeEnd.emit(this.percentage());
        } else {
            this.size.set(gesture.initialModel);
        }
    }

    /**
     * Clear gesture state before `releasePointerCapture` because it may dispatch another event.
     */
    private releaseCapture(): void {
        const gesture = this.gesture;
        this.gesture = null;
        if (gesture?.handle.hasPointerCapture?.(gesture.pointerId)) {
            gesture.handle.releasePointerCapture(gesture.pointerId);
        }
    }

    /**
     * @param precise Uses the same 0.01 point resolution as the pointer.
     * @returns Requested size before clamping, or null for an unrelated key.
     */
    private keyboardSize(key: string, precise: boolean): number | null {
        const value = precise ? 0.01 : this.step();
        const step = Number.isFinite(value) && value >= 0.01 ? value : 5;
        const current = this.percentage();
        switch (key) {
            case 'Home':
                return this.minimum();
            case 'End':
                return this.maximum();
            case 'ArrowUp':
                return this.vertical() ? current - step : null;
            case 'ArrowDown':
                return this.vertical() ? current + step : null;
            case 'ArrowLeft':
                return this.vertical() ? null : current - step * this.inlineDirection();
            case 'ArrowRight':
                return this.vertical() ? null : current + step * this.inlineDirection();
            default:
                return null;
        }
    }

    /**
     * Reads the axis direction from the nearest CSS context at interaction time.
     */
    private inlineDirection(): number {
        const view = this.element.ownerDocument.defaultView;
        return view?.getComputedStyle(this.element).direction === 'rtl' ? -1 : 1;
    }

    /**
     * Removes floating-point noise while retaining caller-defined bounds.
     */
    private normalize(value: number): number {
        const rounded = Number.isFinite(value) ? Math.round(value * 100) / 100 : 50;
        return clampNumber(rounded, this.minimum(), this.maximum());
    }
}
