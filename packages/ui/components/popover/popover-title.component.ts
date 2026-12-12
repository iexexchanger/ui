import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UiPopoverComponent } from './popover.component';

/**
 * Semantic title for the popover. Updates `aria-labelledby` when its ID changes.
 */
@Component({
    selector: 'ui-popover-title',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'popover-title',
        role: 'heading',
        'aria-level': '2',
        '[attr.id]': 'resolvedId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPopoverTitleComponent {
    /**
     * Root component that holds the panel state and accessible labels.
     */
    private readonly popover = inject(UiPopoverComponent);

    /**
     * ID supplied by the caller.
     */
    readonly id = input<string | null>(null);

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Effective title ID.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.popover.getFallbackTitleId();
    });

    /**
     * Resolved title classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-sm font-medium',
            this.className(),
        );
    });

    /**
     * Registers the current ID and removes that exact registration on update. Effect cleanup also
     * runs on destruction so the panel never references a missing title or description.
     */
    constructor() {
        effect((onCleanup) => {
            const id = this.resolvedId();
            this.popover.registerTitle(id);
            onCleanup(() => this.popover.unregisterTitle(id));
        });
    }
}
