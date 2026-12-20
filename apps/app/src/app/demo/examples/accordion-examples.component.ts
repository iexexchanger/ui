import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiAccordionComponent,
    UiAccordionContentComponent,
    UiAccordionItemComponent,
    UiAccordionTriggerComponent,
} from '@ui/components/accordion';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Accordion examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-accordion-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiAccordionComponent,
        UiAccordionItemComponent,
        UiAccordionTriggerComponent,
        UiAccordionContentComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Accordion"
            description="Open one section at a time, or close the active section to collapse the entire list."
            packageName="@ui/components/accordion"
        >
            <ui-accordion type="single" defaultValue="install" collapsible variant="bordered">
                <ui-accordion-item value="install">
                    <ui-accordion-trigger>Install component</ui-accordion-trigger>
                    <ui-accordion-content>
                        <p class="text-sm text-muted-foreground">
                            Registry installs only the selected component dependencies.
                        </p>
                    </ui-accordion-content>
                </ui-accordion-item>
                <ui-accordion-item value="audit">
                    <ui-accordion-trigger>Audit styles</ui-accordion-trigger>
                    <ui-accordion-content>
                        <p class="text-sm text-muted-foreground">
                            The audit script checks exported UI files and registry shape.
                        </p>
                    </ui-accordion-content>
                </ui-accordion-item>
            </ui-accordion>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccordionDetailedExamplesComponent {}
