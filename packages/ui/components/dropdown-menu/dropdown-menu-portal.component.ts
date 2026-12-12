import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Marks the portal boundary declaratively in a compound menu template.
 *
 * The content component creates the portal through CDK Overlay. This optional wrapper adds no
 * extra layer and works with existing and new templates.
 */
@Component({
    selector: 'ui-dropdown-menu-portal',
    template: `
        <ng-content />
    `,
    styles: [
        `
            :host {
                display: contents;
            }
        `,
    ],
    host: {
        'data-slot': 'dropdown-menu-portal',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuPortalComponent {}
