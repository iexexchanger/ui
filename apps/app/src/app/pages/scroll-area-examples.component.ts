import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

import { UiButtonComponent } from '@ui/components/button';
import {
    UiScrollAreaComponent,
    UiScrollAreaCornerComponent,
    UiScrollAreaScrollbarComponent,
    UiScrollAreaThumbComponent,
    UiScrollAreaViewportComponent,
} from '@ui/components/scroll-area';
import type { UiScrollAreaType } from '@ui/components/scroll-area';

/**
 * Demonstrates vertical and horizontal scrolling, RTL, and resizing. Keyboard users retain
 * native scrolling. Add items repeatedly to check how the scrollbar thumb adjusts.
 */
@Component({
    selector: 'iex-scroll-area-examples',
    imports: [
        UiButtonComponent,
        UiScrollAreaComponent,
        UiScrollAreaCornerComponent,
        UiScrollAreaScrollbarComponent,
        UiScrollAreaThumbComponent,
        UiScrollAreaViewportComponent,
    ],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="min-w-0 space-y-3" data-example="scroll-area-vertical">
                    <h3 class="text-sm font-medium">Vertical scrolling</h3>
                    <ui-scroll-area class="h-72 w-full max-w-64 rounded-lg border">
                        <ui-scroll-area-viewport aria-label="Library versions">
                            <div class="p-4">
                                <h4 class="mb-4 text-sm font-medium">Versions</h4>
                                @for (version of versions; track version) {
                                    <div class="border-b py-2 text-sm last:border-0">
                                        {{ version }}
                                    </div>
                                }
                            </div>
                        </ui-scroll-area-viewport>
                        <ui-scroll-area-scrollbar>
                            <ui-scroll-area-thumb />
                        </ui-scroll-area-scrollbar>
                        <ui-scroll-area-corner />
                    </ui-scroll-area>
                </section>

                <section class="min-w-0 space-y-3" data-example="scroll-area-horizontal">
                    <h3 class="text-sm font-medium">Horizontal scrolling</h3>
                    <ui-scroll-area class="w-full rounded-lg border">
                        <ui-scroll-area-viewport aria-label="Interface palettes">
                            <div class="flex w-max gap-4 p-4 pb-5">
                                @for (palette of palettes; track palette.name) {
                                    <figure class="w-40 shrink-0 space-y-2">
                                        <div
                                            class="h-36 rounded-md"
                                            [style.background]="palette.color"
                                        ></div>
                                        <figcaption class="text-xs text-muted-foreground">
                                            {{ palette.name }}
                                        </figcaption>
                                    </figure>
                                }
                            </div>
                        </ui-scroll-area-viewport>
                        <ui-scroll-area-scrollbar orientation="horizontal">
                            <ui-scroll-area-thumb />
                        </ui-scroll-area-scrollbar>
                    </ui-scroll-area>
                </section>

                @for (direction of directions; track direction) {
                    <section
                        [attr.dir]="direction"
                        class="min-w-0 space-y-3"
                        [attr.data-example]="'scroll-area-both-' + direction"
                    >
                        <h3 class="text-sm font-medium">Two scrollbars · {{ direction }}</h3>
                        <ui-scroll-area [dir]="direction" class="h-56 w-full rounded-lg border">
                            <ui-scroll-area-viewport [aria-label]="'Grid ' + direction">
                                <div class="grid w-max grid-cols-10 gap-2 p-4">
                                    @for (cell of cells; track cell) {
                                        <div
                                            class="grid size-12 place-items-center rounded-md bg-muted text-sm"
                                        >
                                            {{ cell }}
                                        </div>
                                    }
                                </div>
                            </ui-scroll-area-viewport>
                            <ui-scroll-area-scrollbar>
                                <ui-scroll-area-thumb />
                            </ui-scroll-area-scrollbar>
                            <ui-scroll-area-scrollbar orientation="horizontal">
                                <ui-scroll-area-thumb />
                            </ui-scroll-area-scrollbar>
                            <ui-scroll-area-corner />
                        </ui-scroll-area>
                    </section>
                }

                <section class="min-w-0 space-y-3" data-example="scroll-area-dynamic">
                    <h3 class="text-sm font-medium">Dynamic content</h3>
                    <div class="flex flex-wrap gap-2">
                        <button uiButton size="sm" variant="outline" (click)="addRows()">
                            Add rows
                        </button>
                        <button uiButton size="sm" variant="outline" (click)="resetRows()">
                            Reset rows
                        </button>
                    </div>
                    <ui-scroll-area class="h-44 w-full rounded-lg border">
                        <ui-scroll-area-viewport aria-label="Dynamic list">
                            <div class="space-y-2 p-4">
                                @for (row of rows(); track row) {
                                    <p class="text-sm">Item {{ row }}</p>
                                }
                            </div>
                        </ui-scroll-area-viewport>
                        <ui-scroll-area-scrollbar>
                            <ui-scroll-area-thumb />
                        </ui-scroll-area-scrollbar>
                    </ui-scroll-area>
                </section>

                <section class="min-w-0 space-y-3" data-example="scroll-area-visibility">
                    <h3 class="text-sm font-medium">Scrollbar visibility</h3>
                    <div class="flex flex-wrap gap-2">
                        @for (mode of modes; track mode) {
                            <button
                                uiButton
                                size="sm"
                                [variant]="visibility() === mode ? 'default' : 'outline'"
                                [attr.aria-pressed]="visibility() === mode"
                                (click)="visibility.set(mode)"
                            >
                                {{ mode }}
                            </button>
                        }
                    </div>
                    <ui-scroll-area [type]="visibility()" class="h-44 w-full rounded-lg border">
                        <ui-scroll-area-viewport aria-label="Scrollbar visibility modes">
                            <div class="space-y-2 p-4">
                                @for (version of versions; track version) {
                                    <p class="text-sm">{{ version }}</p>
                                }
                            </div>
                        </ui-scroll-area-viewport>
                        <ui-scroll-area-scrollbar>
                            <ui-scroll-area-thumb />
                        </ui-scroll-area-scrollbar>
                    </ui-scroll-area>
                </section>
            </div>
            <button
                uiButton
                variant="outline"
                size="sm"
                class="mt-6"
                [attr.aria-pressed]="dark()"
                (click)="toggleTheme()"
            >
                Dark Scroll Area theme
            </button>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrollAreaExamplesComponent {
    readonly versions: readonly string[] = Array.from(
        { length: 30 },
        (_, index) => `v1.${30 - index}.0`,
    );
    readonly cells: readonly number[] = Array.from({ length: 100 }, (_, index) => index + 1);
    readonly directions = ['ltr', 'rtl'] as const;
    readonly modes: readonly UiScrollAreaType[] = ['auto', 'hover', 'scroll', 'always'];
    readonly visibility = signal<UiScrollAreaType>('auto');
    readonly dark = signal(false);
    private readonly rowCount = signal(2);
    readonly rows = computed<readonly number[]>(() =>
        Array.from({ length: this.rowCount() }, (_, index) => index + 1),
    );
    readonly palettes = [
        { name: 'Neutral', color: 'linear-gradient(135deg, #cbd5e1, #475569)' },
        { name: 'Ocean', color: 'linear-gradient(135deg, #a5f3fc, #0369a1)' },
        { name: 'Forest', color: 'linear-gradient(135deg, #bbf7d0, #166534)' },
        { name: 'Sunset', color: 'linear-gradient(135deg, #fed7aa, #9a3412)' },
    ] as const;

    /**
     * Extends the list so the observer recalculates dimensions and reveals the scrollbar. Cap
     * the item count to keep repeated clicks responsive.
     */
    addRows(): void {
        this.rowCount.update((count) => Math.min(100, count + 10));
    }

    /**
     * Restores a short list that fits without a scrollbar.
     */
    resetRows(): void {
        this.rowCount.set(2);
    }

    /**
     * Changes the local demo theme while preserving the page theme.
     */
    toggleTheme(): void {
        this.dark.update((value) => !value);
    }
}
