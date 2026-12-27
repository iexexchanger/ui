import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input } from '@angular/core';
import type { OnInit } from '@angular/core';
import { cn } from '../../utils';
import { UiDrawerComponent } from './drawer.component';

/**
 * Names the drawer and wraps long words or identifiers within the space beside the close button.
 *
 * Register an ID getter so ARIA references follow input changes. On destruction, remove only
 * this instance's registration.
 */
@Component({
    selector: 'ui-drawer-title',
    template: '<ng-content />',
    host: {
        'data-slot': 'drawer-title',
        role: 'heading',
        'aria-level': '2',
        '[attr.id]': 'resolvedId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawerTitleComponent implements OnInit {
    private readonly drawer = inject(UiDrawerComponent);
    private readonly destroyRef = inject(DestroyRef);
    readonly id = input<string | null>(null);
    readonly className = input<string>('', { alias: 'class' });
    protected readonly resolvedId = computed(() => this.id() ?? this.drawer.getFallbackTitleId());
    protected readonly hostClass = computed(() =>
        cn('block min-w-0 wrap-anywhere text-base font-medium text-foreground', this.className()),
    );

    /**
     * Registers the reactive label after Angular binds the inputs. Cleanup follows the
     * component lifecycle, including route changes.
     */
    ngOnInit(): void {
        this.drawer.registerTitle(this.resolvedId);
        this.destroyRef.onDestroy(() => this.drawer.unregisterTitle(this.resolvedId));
    }
}
