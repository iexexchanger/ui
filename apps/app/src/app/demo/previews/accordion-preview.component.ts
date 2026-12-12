import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiAccordionComponent,
    UiAccordionItemComponent,
    UiAccordionTriggerComponent,
    UiAccordionContentComponent,
} from '@ui/components/accordion';

/**
 * The Accordion preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-accordion-preview',
    imports: [
        UiAccordionComponent,
        UiAccordionItemComponent,
        UiAccordionTriggerComponent,
        UiAccordionContentComponent,
    ],
    templateUrl: './accordion-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccordionPreviewComponent {}
