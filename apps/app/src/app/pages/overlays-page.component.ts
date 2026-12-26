import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleGridDirective } from '../demo/example-grid.directive';
import { ExampleSlotComponent } from '../demo/example-slot.component';
import { ExamplesNavComponent } from '../demo/examples-nav.component';

/**
 * Defines the order of component families in the section. The overview and component
 * documentation load each card from the same module.
 */
@Component({
    selector: 'iex-overlays-page',
    imports: [ExampleGridDirective, ExampleSlotComponent, ExamplesNavComponent],
    template: `
        <section class="example-page example-page--gallery">
            <header class="example-page__header">
                <h1>Overlays</h1>
                <p>Open dialogs, try menus and test notifications with a keyboard or pointer.</p>
            </header>
            <iex-examples-nav />

            <div class="example-grid" iexExampleGrid>
                <iex-example-slot name="responsive-overlay" />
                <iex-example-slot name="dialog" />
                <iex-example-slot name="alert-dialog" wide />
                <iex-example-slot name="drawer" wide />
                <iex-example-slot name="dropdown-menu" wide />
                <iex-example-slot name="popover" wide />
                <iex-example-slot name="hover-card" wide />
                <iex-example-slot name="toast" />
                <iex-example-slot name="sheet" />
                <iex-example-slot name="sonner" />
                <iex-example-slot name="context-menu" />
                <iex-example-slot name="swipe-actions" wide />
                <iex-example-slot name="media-gallery" wide />
            </div>
        </section>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverlaysPageComponent {}
