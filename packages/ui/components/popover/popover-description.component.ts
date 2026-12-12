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
 * Describes the popover visually and for screen readers. Keeps `aria-describedby` current when the
 * ID changes or the description is removed.
 */
@Component({
    selector: 'ui-popover-description',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'popover-description',
        '[attr.id]': 'resolvedId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiPopoverDescriptionComponent {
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
     * Effective ID of the description.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.popover.getFallbackDescriptionId();
    });

    /**
     * Resolved classes for the description.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-sm text-muted-foreground',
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
            this.popover.registerDescription(id);
            onCleanup(() => this.popover.unregisterDescription(id));
        });
    }
}
