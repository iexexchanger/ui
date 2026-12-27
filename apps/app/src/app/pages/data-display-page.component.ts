import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleGridDirective } from '../demo/example-grid.directive';
import { ExampleSlotComponent } from '../demo/example-slot.component';
import { ExamplesNavComponent } from '../demo/examples-nav.component';

/**
 * Defines the order of component families in the section. The overview and component
 * documentation load each card from the same module.
 */
@Component({
    selector: 'iex-data-display-page',
    imports: [ExampleGridDirective, ExampleSlotComponent, ExamplesNavComponent],
    template: `
        <section class="example-page example-page--gallery">
            <header class="example-page__header">
                <h1>Data Display</h1>
                <p>Browse tables, charts, messages and navigation patterns for complex views.</p>
            </header>
            <iex-examples-nav />

            <div class="example-grid" iexExampleGrid>
                <iex-example-slot name="bubble" wide />
                <iex-example-slot name="message" wide />
                <iex-example-slot name="message-scroller" wide />
                <iex-example-slot name="command" />
                <iex-example-slot name="accordion" />
                <iex-example-slot name="collapsible" wide />
                <iex-example-slot name="marker" wide />
                <iex-example-slot name="tabs" wide />
                <iex-example-slot name="carousel" wide />
                <iex-example-slot name="scroll-area" wide />
                <iex-example-slot name="horizontal-scroll" />
                <iex-example-slot name="load-more" />
                <iex-example-slot name="item" />
                <iex-example-slot name="breadcrumb" />
                <iex-example-slot name="empty" wide />
                <iex-example-slot name="navigation-menu" />
                <iex-example-slot name="menubar" />
                <iex-example-slot name="pagination" wide />
                <iex-example-slot name="stepper" wide />
                <iex-example-slot name="trace" wide />
                <iex-example-slot name="toolbar" wide />
                <iex-example-slot name="attachment" />
                <iex-example-slot name="code-block" />
                <iex-example-slot name="table" wide />
                <iex-example-slot name="sidebar" wide />
                <iex-example-slot name="tree" wide />
                <iex-example-slot name="chart" wide />
                <iex-example-slot name="data-table" wide />
                <iex-example-slot name="layout" wide />
                <iex-example-slot name="page-panel" wide />
                <iex-example-slot name="app-shell" wide />
                <iex-example-slot name="master-detail" wide />
                <iex-example-slot name="pull-to-refresh" wide />
                <iex-example-slot name="connectivity" wide />
                <iex-example-slot name="onboarding" wide />
            </div>
        </section>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataDisplayPageComponent {}
