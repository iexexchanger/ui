import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ExampleGridDirective } from '../demo/example-grid.directive';
import { ExampleSlotComponent } from '../demo/example-slot.component';
import { ExamplesNavComponent } from '../demo/examples-nav.component';

/**
 * Defines the order of component families in the section. The overview and component
 * documentation load each card from the same module.
 */
@Component({
    selector: 'iex-forms-page',
    imports: [ExampleGridDirective, ExampleSlotComponent, ExamplesNavComponent],
    template: `
        <section class="example-page example-page--gallery">
            <header class="example-page__header">
                <h1>Forms</h1>
                <p>
                    Try text fields, file uploads, selection controls and calendars in Angular
                    forms.
                </p>
            </header>
            <iex-examples-nav />

            <div class="example-grid" iexExampleGrid>
                <iex-example-slot name="file-picker" wide />
                <iex-example-slot name="label" wide />
                <iex-example-slot name="input" wide />
                <iex-example-slot name="number-field" wide />
                <iex-example-slot name="decimal-field" wide />
                <iex-example-slot name="dynamic-form" wide />
                <iex-example-slot name="input-group" wide />
                <iex-example-slot name="textarea" />
                <iex-example-slot name="password-input" />
                <iex-example-slot name="checkbox" wide />
                <iex-example-slot name="switch" wide />
                <iex-example-slot name="radio-group" wide />
                <iex-example-slot name="select" wide />
                <iex-example-slot name="combobox" wide />
                <iex-example-slot name="cascade-select" />
                <iex-example-slot name="segmented-control" />
                <iex-example-slot name="toggle" wide />
                <iex-example-slot name="toggle-group" wide />
                <iex-example-slot name="rating" />
                <iex-example-slot name="input-otp" />
                <iex-example-slot name="calendar" wide />
                <iex-example-slot name="range-calendar" wide />
                <iex-example-slot name="date-picker" wide />
                <iex-example-slot name="questionnaire" wide />
                <iex-example-slot name="field" wide />
                <iex-example-slot name="form" />
                <iex-example-slot name="native-select" />
                <iex-example-slot name="slider" />
                <iex-example-slot name="time-input" />
                <iex-example-slot name="color-picker" />
                <iex-example-slot name="token-input" />
                <iex-example-slot name="image-cropper" wide />
                <iex-example-slot name="wheel-picker" wide />
                <iex-example-slot name="search-bar" wide />
            </div>
        </section>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormsPageComponent {}
