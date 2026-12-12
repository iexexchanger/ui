import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleGridDirective } from '../demo/example-grid.directive';
import { ExampleSlotComponent } from '../demo/example-slot.component';
import { ExamplesNavComponent } from '../demo/examples-nav.component';

/**
 * Defines the order of component families in the section. The overview and component
 * documentation load each card from the same module.
 */
@Component({
    selector: 'iex-foundations-page',
    imports: [ExampleGridDirective, ExampleSlotComponent, ExamplesNavComponent],
    template: `
        <section class="example-page example-page--gallery">
            <header class="example-page__header">
                <h1>Foundations</h1>
                <p>
                    Explore typography, buttons, badges and other building blocks for your
                    interface.
                </p>
            </header>
            <iex-examples-nav />

            <div class="example-grid" iexExampleGrid>
                <iex-example-slot name="typography" wide />
                <iex-example-slot name="button" wide />
                <iex-example-slot name="button-group" wide />
                <iex-example-slot name="badge" wide />
                <iex-example-slot name="alert" wide />
                <iex-example-slot name="avatar" wide />
                <iex-example-slot name="card" wide />
                <iex-example-slot name="clipboard" />
                <iex-example-slot name="kbd" />
                <iex-example-slot name="progress" wide />
                <iex-example-slot name="separator" wide />
                <iex-example-slot name="skeleton" wide />
                <iex-example-slot name="spinner" wide />
                <iex-example-slot name="tooltip" wide />
                <iex-example-slot name="aspect-ratio" />
                <iex-example-slot name="resizable" />
            </div>
        </section>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FoundationsPageComponent {}
