import { NgComponentOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { findComponent } from './catalog';
import { ExampleGridDirective } from './example-grid.directive';
import { ExamplePageContext } from './example-page-context';
import { COMPONENT_EXAMPLE_LOADERS } from './examples/example-loaders';
import { previewLoadingState } from './previews/preview-loading';

/**
 * Requests one module from the detailed example catalog. Retrying updates only this card.
 * Leaving the page stops listening to the dynamic import promise.
 */
@Component({
    selector: 'iex-example-outlet',
    host: { class: 'contents' },
    imports: [NgComponentOutlet],
    template: `
        @if (state().component; as example) {
            <ng-container [ngComponentOutlet]="example" />
        } @else if (state().status === 'error' || state().status === 'idle') {
            <p role="alert" class="example-error">
                Could not load {{ name() }}.
                <button
                    type="button"
                    class="demo-button demo-button--small demo-button--outline"
                    (click)="retry()"
                >
                    Try again
                </button>
            </p>
        } @else {
            <ng-content />
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class ExampleOutletComponent {
    readonly name = input.required<string>();
    private readonly attempt = signal(0);
    protected readonly state = toSignal(
        previewLoadingState(
            toObservable(this.name),
            toObservable(this.attempt),
            inject(COMPONENT_EXAMPLE_LOADERS),
        ),
        { initialValue: { status: 'loading', component: null } },
    );

    /**
     * Retries the load only when the user asks.
     */
    protected retry(): void {
        this.attempt.update((attempt) => attempt + 1);
    }
}

/**
 * Reserves one grid slot per component family throughout loading. Sizing the slot keeps
 * neighboring columns stable as the card replaces its placeholder. Anchor links still load the
 * target immediately.
 */
@Component({
    selector: 'iex-example-slot',
    host: {
        class: 'example-slot',
        '[class.example-slot--wide]': 'wide()',
        '[hidden]': '!visible()',
    },
    imports: [ExampleOutletComponent],
    template: `
        @if (visible()) {
            @defer (on viewport; when grid.eager(name())) {
                <iex-example-outlet [name]="name()">
                    <div
                        [attr.data-example-pending]="name()"
                        class="example-placeholder demo-dot-grid"
                        aria-busy="true"
                    >
                        {{ title() }}
                    </div>
                </iex-example-outlet>
            } @placeholder {
                <div
                    [attr.data-example-pending]="name()"
                    class="example-placeholder demo-dot-grid"
                    aria-busy="true"
                >
                    {{ title() }}
                </div>
            }
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExampleSlotComponent {
    readonly name = input.required<string>();
    readonly wide = input(false, { transform: booleanAttribute });
    protected readonly grid = inject(ExampleGridDirective);
    private readonly context = inject(ExamplePageContext, { optional: true });
    protected readonly visible = computed(() => this.context?.includes(this.name()) ?? true);
    protected readonly title = computed(() => findComponent(this.name())?.title ?? this.name());
}
