import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { UiInputGroupComponent } from '../input-group/input-group.component';
import { UI_NUMBER_FIELD } from './number-field.context';

/**
 * Groups the editor and native buttons in one InputGroup frame. Size comes from the NumberField
 * root and the local `class` applies to the frame.
 */
@Component({
    selector: 'ui-number-field-group, [uiNumberFieldGroup]',
    imports: [UiInputGroupComponent],
    template:
        '<ui-input-group [size]="field.size()" [class]="className()"><ng-content /></ui-input-group>',
    host: { 'data-slot': 'number-field-group', class: 'block min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiNumberFieldGroupComponent {
    protected readonly field = inject(UI_NUMBER_FIELD);
    /**
     * Customizes the shared frame without adding another control state.
     */
    readonly className = input('', { alias: 'class' });
}
