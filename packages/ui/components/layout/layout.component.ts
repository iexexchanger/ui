import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { clusterStyles, layoutHost, layoutStyles, stackStyles } from './layout-base';
import type { UiLayoutGap } from './layout.types';

/**
 * Arranges elements in a single column with consistent vertical spacing.
 */
@Component({
    selector: 'ui-stack',
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    styles: [layoutStyles, stackStyles],
})
export class UiStackComponent {
    /**
     * Spacing between stacked children. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}

/**
 * Subtract gaps before dividing the available width. The minimum track keeps the requested
 * count as an upper bound, while allowing the final column to shrink inside a narrow parent.
 */
const responsiveTracks = `
    :host(:not([hidden])) {
        display: grid;
        --ui-grid-share: calc(
            (100% + var(--ui-layout-spacing)) / var(--ui-grid-columns) - var(--ui-layout-spacing)
        );
        grid-template-columns: repeat(
            auto-fit,
            minmax(min(100%, max(var(--ui-grid-share), var(--ui-layout-track-min))), 1fr)
        );
    }
`;

/**
 * Normalize a track count once at the input boundary. CSS repeat() requires a positive
 * integer even when the caller derives the count from a fractional width.
 */
function gridColumns(value: number): number {
    if (!Number.isFinite(value)) return 1;
    return Math.max(1, Math.min(12, Math.floor(value)));
}

/**
 * Fits a bounded number of equal columns to the available inline size without a resize listener.
 */
@Component({
    selector: 'ui-grid',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    host: {
        ...layoutHost,
        '[style.--ui-grid-columns]': 'columns()',
        '[attr.data-responsive]': 'responsive() ? "" : null',
    },
    styles: [
        layoutStyles,
        responsiveTracks,
        `
            :host {
                --ui-layout-track-min: var(--ui-grid-min, 14rem);
            }
            :host(:not([hidden]):not([data-responsive])) {
                grid-template-columns: repeat(var(--ui-grid-columns), minmax(0, 1fr));
            }
        `,
    ],
})
export class UiGridComponent {
    /**
     * Spacing between adjacent rows and columns. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');

    /**
     * Maximum track count. Defaults to two. Fractions round down, values are limited to 1–12,
     * and non-finite numbers select a single column.
     */
    readonly columns = input(2, { transform: gridColumns });
    /**
     * Fits columns to the available space by default. Disable to keep exactly the requested
     * number of tracks, including empty ones.
     */
    readonly responsive = input(true, { transform: booleanAttribute });
}

/**
 * Places two panes side by side when both fit and stacks them in source order otherwise.
 * The default minimum for each pane is 20rem.
 */
@Component({
    selector: 'ui-split',
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    styles: [
        layoutStyles,
        responsiveTracks,
        `
            :host {
                --ui-grid-columns: 2;
                --ui-layout-track-min: var(--ui-split-min, 20rem);
            }
        `,
    ],
})
export class UiSplitComponent {
    /**
     * Spacing between the two panes, including when stacked. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}

/**
 * Provides explicit main and cross axis alignment while retaining logical RTL ordering.
 */
@Component({
    selector: 'ui-flex',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    host: {
        ...layoutHost,
        '[style.flex-direction]': 'direction()',
        '[style.flex-wrap]': 'wrap() ? "wrap" : "nowrap"',
        '[style.align-items]': 'align()',
        '[style.justify-content]': 'justify()',
    },
    styles: [layoutStyles, ':host(:not([hidden])) { display: flex; }'],
})
export class UiFlexComponent {
    /**
     * Spacing between flex items and wrapped lines. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');

    /**
     * Sets the main axis to a logical row by default.
     */
    readonly direction = input<'row' | 'column'>('row');
    /**
     * Allows items to wrap by default so actions stay reachable on narrow screens.
     */
    readonly wrap = input(true, { transform: booleanAttribute });
    /**
     * Controls cross-axis alignment. Defaults to stretch.
     */
    readonly align = input<'start' | 'center' | 'end' | 'stretch' | 'baseline'>('stretch');
    /**
     * Distributes items on the main axis, beginning at the logical start by default.
     */
    readonly justify = input<'start' | 'center' | 'end' | 'space-between' | 'space-around'>(
        'start',
    );
}

/**
 * Centers a column of content and limits its width without adding page gutters.
 */
@Component({
    selector: 'ui-container',
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    styles: [
        layoutStyles,
        stackStyles,
        `
            :host {
                inline-size: min(100%, var(--ui-container-max, 80rem));
                margin-inline: auto;
            }
        `,
    ],
})
export class UiContainerComponent {
    /**
     * Spacing between sections in the centered column. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}

/**
 * Groups related content. Supply an aria-label or aria-labelledby to name the region.
 */
@Component({
    selector: 'ui-section',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { ...layoutHost, role: 'group' },
    template: '<ng-content />',
    styles: [layoutStyles, stackStyles],
})
export class UiSectionComponent {
    /**
     * Spacing between related content groups. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}

/**
 * Keeps compact controls vertically centered and wraps on their intrinsic widths.
 */
@Component({
    selector: 'ui-cluster',
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    styles: [layoutStyles, clusterStyles],
})
export class UiClusterComponent {
    /**
     * Spacing between items and wrapped rows. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}

/**
 * Groups related content on a themed, bordered background with independent inner spacing.
 */
@Component({
    selector: 'ui-surface',
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    styles: [
        layoutStyles,
        stackStyles,
        `
            :host {
                border: 1px solid var(--border);
                border-radius: var(--radius);
                color: var(--card-foreground, var(--foreground));
                background: var(--card, var(--background));
                padding: var(--ui-surface-padding, 1rem);
            }
        `,
    ],
})
export class UiSurfaceComponent {
    /**
     * Spacing between elements inside the surface. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}
