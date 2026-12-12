import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { COMPONENT_PREVIEW_LOADERS } from './previews/preview-loaders';
import { previewLoadingState } from './previews/preview-loading';

/**
 * Loads a single interactive preview. On route changes, switchMap discards late responses so
 * the old preview cannot replace the new one. Retrying preserves the width and direction
 * selected on the component page.
 */
@Component({
    selector: 'iex-component-preview',
    imports: [NgComponentOutlet],
    host: { class: 'component-live-preview' },
    templateUrl: './component-preview.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComponentPreviewComponent {
    readonly name = input.required<string>();

    private readonly loaders = inject(COMPONENT_PREVIEW_LOADERS);
    private readonly attempt = signal(0);

    protected readonly state = toSignal(
        previewLoadingState(toObservable(this.name), toObservable(this.attempt), this.loaders),
        { initialValue: { status: 'loading', component: null } },
    );

    /**
     * Retries the current module after a network failure.
     */
    protected retry(): void {
        this.attempt.update((value) => value + 1);
    }
}
