import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiButtonComponent } from '@ui/components/button';
import { UiCardComponent } from '@ui/components/card';
import { UiSliderDirective } from '@ui/components/slider';
import { UiDraftValueDirective } from '@ui/utils/draft-value.directive';
import { UiIdGenerator } from '@ui/utils';

/**
 * Each day has one observation. The axis uses a short label, while keyboard navigation and
 * tooltips use the full day name.
 */
interface ActivityDay {
    readonly label: string;
    readonly day: string;
    readonly value: number;
}

const week: readonly ActivityDay[] = [
    { label: 'Mon', day: 'Monday', value: 12978 },
    { label: 'Tue', day: 'Tuesday', value: 19432 },
    { label: 'Wed', day: 'Wednesday', value: 25846 },
    { label: 'Thu', day: 'Thursday', value: 18385 },
    { label: 'Fri', day: 'Friday', value: 28221 },
    { label: 'Sat', day: 'Saturday', value: 34650 },
    { label: 'Sun', day: 'Sunday', value: 24309 },
];

const count = new Intl.NumberFormat('en-US');
const ceiling = 40_000;
const width = 360;
const height = 176;
const interval = width / (week.length - 1);

/**
 * Maps an observation to its SVG y-coordinate from the top. The fixed scale keeps each tick
 * interval at 10,000.
 * @param observation Observation for the selected day.
 */
function ordinate(observation: ActivityDay): number {
    return height * (1 - observation.value / ceiling);
}

/**
 * Draws a smooth line through seven observations. A shared tangent keeps each join smooth and
 * runs horizontally at local extrema.
 * @returns Open path shared by the stroke and the hatched area.
 */
function activityCurve(): string {
    const heights = week.map(ordinate);
    const slopes = heights.map((y, index) => {
        const left = heights[index - 1];
        const right = heights[index + 1];
        if (left === undefined) return right - y;
        if (right === undefined) return y - left;
        return (y - left) * (right - y) <= 0 ? 0 : (right - left) / 2;
    });
    const path = ['M', 0, heights[0]];
    for (let index = 1; index < heights.length; index++) {
        const x = interval * index;
        path.push(
            'C',
            x - (2 * interval) / 3,
            heights[index - 1] + slopes[index - 1] / 3,
            x - interval / 3,
            heights[index] - slopes[index] / 3,
            x,
            heights[index],
        );
    }
    return path.join(' ');
}

/**
 * Shows weekly activity on the home page. A single uiSlider handles mouse, touch, and keyboard
 * selection. The SVG adds a fixed scale and diagonal hatching. The summary always covers the
 * full week, even when the user inspects a single point.
 */
@Component({
    selector: 'iex-home-activity',
    imports: [
        UiDraftValueDirective,
        RouterLink,
        UiCardComponent,
        UiButtonComponent,
        UiSliderDirective,
    ],
    templateUrl: './home-activity.component.html',
    styleUrl: './home-activity.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeActivityComponent {
    protected readonly id = inject(UiIdGenerator).getId('home-activity-');
    protected readonly days = week;
    protected readonly ticks = ['40K', '30K', '20K', '10K', '0'] as const;
    protected readonly viewBox = '0 0 ' + width + ' ' + height;
    protected readonly curve = activityCurve();
    protected readonly area = this.curve + ' V ' + height + ' H 0 Z';
    protected readonly last = week.length - 1;
    protected readonly today = count.format(week[this.last].value);
    protected readonly total = count.format(week.reduce((sum, day) => sum + day.value, 0));

    protected readonly index = signal(this.last);
    protected readonly visible = signal(false);
    protected readonly selected = computed(() => {
        const index = this.index();
        const day = week[index];
        return {
            name: day.day,
            value: count.format(day.value),
            x: interval * index,
            y: ordinate(day),
            position: (index / this.last) * 100 + '%',
            high: day.value > ceiling / 2,
        };
    });

    /**
     * Supports hovering over the chart on desktop. The slider handles clicks, drags, and
     * touches through its input event.
     * @param event Pointer event over the transparent input.
     * @param field Field spanning exactly the interval between the first and last points.
     */
    protected hover(event: PointerEvent, field: HTMLInputElement): void {
        if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
        const extent = field.clientWidth;
        if (!extent) return;
        const fraction = Math.min(1, Math.max(0, event.offsetX / extent));
        const position = field.matches(':dir(rtl)') ? 1 - fraction : fraction;
        this.select(Math.round(position * this.last));
    }

    /**
     * Keeps tooltip text and the slider's accessible value in sync.
     * @param index Zero-based day of the week, from Monday (0) through Sunday (6).
     */
    protected select(index: number): void {
        this.index.set(index);
        this.visible.set(true);
    }

    /**
     * A touch can fire pointerleave immediately after a tap. Keep the text visible until blur
     * so the user has time to read it.
     * @param event Pointer event fired when leaving the chart field.
     */
    protected leave(event: PointerEvent): void {
        if (event.pointerType !== 'touch') this.visible.set(false);
    }
}
