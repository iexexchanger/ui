import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
} from '@angular/core';
import type { OnChanges, OnDestroy, OnInit } from '@angular/core';

import { cn } from '../../utils';
import { UiFormItemComponent } from './form-item.component';

/**
 * Displays supporting text for a form field.
 */
@Component({
    selector: 'ui-form-description',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'form-description',
        '[attr.id]': 'resolvedId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFormDescriptionComponent implements OnInit, OnChanges, OnDestroy {

    /**
     * Parent form item.
     */
    private readonly formItem = inject(UiFormItemComponent);
    private registeredId: string | null = null;

    /**
     * Static classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Explicit element ID.
     */
    readonly id = input<string | null>(null);

    /**
     * Resolved description ID.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.formItem.getFallbackDescriptionId();
    });

    /**
     * Resolved description classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-[0.8rem] text-muted-foreground',
            this.className(),
        );
    });

    public ngOnInit(): void {
        this.synchronizeDescriptionId();
    }

    public ngOnChanges(): void {
        this.synchronizeDescriptionId();
    }

    public ngOnDestroy(): void {
        if (this.registeredId !== null) {
            this.formItem.unregisterDescription(this.registeredId);
        }
    }

    /**
     * Updates `aria-describedby` when the caller changes the ID.
     */
    private synchronizeDescriptionId(): void {
        const id = this.resolvedId();
        if (id === this.registeredId) {
            return;
        }
        if (this.registeredId !== null) {
            this.formItem.unregisterDescription(this.registeredId);
        }
        this.formItem.registerDescription(id);
        this.registeredId = id;
    }
}
