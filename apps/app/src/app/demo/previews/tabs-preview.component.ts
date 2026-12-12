import { ChangeDetectionStrategy, Component } from '@angular/core';
import {
    UiTabsComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
    UiTabsContentComponent,
} from '@ui/components/tabs';

/**
 * The Tabs preview and View Code share the same template. The preview imports only the
 * dependencies used in that template.
 */
@Component({
    selector: 'iex-tabs-preview',
    imports: [UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent, UiTabsContentComponent],
    templateUrl: './tabs-preview.component.html',
    host: { class: 'block w-full min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabsPreviewComponent {}
