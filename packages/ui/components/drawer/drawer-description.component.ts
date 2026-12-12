import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input } from '@angular/core';
import type { OnInit } from '@angular/core';
import { cn } from '../../utils';
import { UiDrawerComponent } from './drawer.component';

/**
 * Descriptive text for a drawer.
 *
 * Register an ID getter so ARIA references follow input changes. On destruction, remove only
 * this instance's registration.
 */
@Component({
    selector: 'ui-drawer-description',
    template: '<ng-content />',
    host: {
        'data-slot': 'drawer-description',
        '[attr.id]': 'resolvedId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerDescriptionComponent implements OnInit {
    private readonly drawer = inject(UiDrawerComponent);
    private readonly destroyRef = inject(DestroyRef);
    readonly id = input<string | null>(null);
    readonly className = input<string>('', { alias: 'class' });
    protected readonly resolvedId = computed(() => this.id() ?? this.drawer.getFallbackDescriptionId());
    protected readonly hostClass = computed(() =>
        cn('block text-sm text-balance text-muted-foreground', this.className()),
    );

    /**
     * Registers the reactive label after Angular binds the inputs. Cleanup follows the
     * component lifecycle, including route changes.
     */
    ngOnInit(): void {
        this.drawer.registerDescription(this.resolvedId);
        this.destroyRef.onDestroy(() => this.drawer.unregisterDescription(this.resolvedId));
    }
}
