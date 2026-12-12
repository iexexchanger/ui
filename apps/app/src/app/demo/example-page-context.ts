import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

/**
 * Component pages instantiate only their own examples. Section overviews display every card
 * without creating hidden forms or dialogs.
 */
@Injectable()
export class ExamplePageContext {
    private readonly route = inject(ActivatedRoute);
    private readonly parameters = toSignal(this.route.paramMap, {
        initialValue: this.route.snapshot.paramMap,
    });
    readonly component = computed(() => this.parameters().get('component'));

    includes(name: string): boolean {
        return this.component() === name;
    }
}
