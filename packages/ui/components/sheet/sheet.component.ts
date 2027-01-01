import { UiChanges } from '../../core/behavior/changes';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    forwardRef,
    input,
    signal,
} from '@angular/core';
import type { Signal } from '@angular/core';
import { UiDrawerComponent } from '../drawer';
import type { UiDrawerSwipeDirection, UiDrawerVariant } from '../drawer';
import type { UiSheetSide } from './sheet.types';

/**
 * Shares state and overlay management with the Drawer root.
 *
 * Inherits `open`, `defaultOpen`, `disabled`, `modal`, and cancelable Drawer events. The content
 * side takes precedence over the root direction. Nested sheets and drawers preserve their parent
 * relationship, accessibility, and SSR state isolation. Clearing the content side
 * restores the current root direction, including changes made while the panel was open.
 */
@Component({
    selector: 'ui-sheet',
    template: '<ng-content />',
    exportAs: 'uiSheet',
    providers: [UiChanges, { provide: UiDrawerComponent, useExisting: forwardRef(() => UiSheetComponent) }],
    host: { 'data-slot': 'sheet' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSheetComponent extends UiDrawerComponent {
    private readonly contentSide = signal<(() => UiSheetSide | null) | null>(null);

    /**
     * The sheet defaults to the right edge when the content omits its side.
     */
    override readonly swipeDirection = input<UiDrawerSwipeDirection>('right');
    /**
     * Align the default sheet flush with the edge, without the Drawer inset.
     */
    override readonly variant = input<UiDrawerVariant>('default');
    /**
     * Maps the content's physical side to a swipe direction. Read the root input directly
     * when no side is set. Capturing the overridden field during construction would read
     * it before initialization under native ES2022 class field semantics.
     */
    override readonly resolvedSwipeDirection: Signal<UiDrawerSwipeDirection> =
        computed<UiDrawerSwipeDirection>(() => {
            const side = this.contentSide()?.();
            if (!side) {
                return this.swipeDirection();
            }
            if (side === 'top') {
                return 'up';
            }
            return side === 'bottom' ? 'down' : side;
        });

    /**
     * Tracks the side of the single content instance without copying its input.
     *
     * @param readSide Reads the current side. A `null` value defers to the root.
     * @returns Cleanup that removes only this registration when the content changes or disappears.
     */
    registerContentSide(readSide: () => UiSheetSide | null): () => void {
        this.contentSide.set(readSide);
        return (): void => {
            if (this.contentSide() === readSide) {
                this.contentSide.set(null);
            }
        };
    }
}
