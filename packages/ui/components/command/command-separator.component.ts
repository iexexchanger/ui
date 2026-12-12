import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';

import { cn } from '../../utils';
import { UiCommandSeparatorVisibility } from './command-separator-visibility.service';

/**
 * Shows a line between visible command items or groups under the same parent. A shared controller
 * accounts for filtering and externally hidden content. The line stays hidden until browser
 * rendering to keep SSR and hydration consistent.
 */
@Component({
    selector: 'ui-command-separator',
    template: ``,
    styles: [
        `
            :host {
                display: block;
                flex: 0 0 auto;
            }
        `,
    ],
    host: {
        'data-slot': 'command-separator',
        role: 'separator',
        '[style.display]': 'isVisible() ? null : "none"',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandSeparatorComponent {
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;
    private readonly visibility = inject(UiCommandSeparatorVisibility);
    protected readonly isVisible = signal(false);

    /**
     * Extends the separator's default line and spacing classes.
     */
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed<string>(() =>
        cn('my-1 block h-px w-full bg-border', this.className()),
    );

    /**
     * Registers the rendered element in the browser and unregisters it on destruction. Angular
     * cancels any pending `afterNextRender` callback.
     */
    constructor() {
        const destroyRef = inject(DestroyRef);
        afterNextRender((): void => {
            const unregister = this.visibility.register(
                this.hostElement,
                (visible: boolean): void => {
                    this.isVisible.set(visible);
                },
            );
            destroyRef.onDestroy(unregister);
        });
    }
}
