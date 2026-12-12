import {
    ChangeDetectionStrategy,
    Component,
    input,
} from '@angular/core';

/**
 * Lightweight root for the iEX UI form structure. Hosts form-wide state overrides and provides an
 * integration point for Signal Forms adapters.
 */
@Component({
    selector: 'ui-form',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: contents;
        }
    `],
    host: {
        'data-slot': 'form',
    },
    exportAs: 'uiForm',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFormComponent {
    /**
     * External submission state for Signal Forms or another form state manager.
     */
    readonly submitted = input<boolean | null>(null);

    /**
     * Reads the optional submission override.
     *
     * @returns The submitted flag or null.
     */
    public getSubmittedOverride(): boolean | null {
        return this.submitted();
    }
}
