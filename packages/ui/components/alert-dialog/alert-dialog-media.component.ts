import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Positions the confirmation icon in the header. On wide screens it spans both text rows in a
 * standard dialog. Compact dialogs center it above the title and description.
 */
@Component({
    selector: 'ui-alert-dialog-media, [uiAlertDialogMedia]',
    template: '<ng-content />',
    host: { 'data-slot': 'alert-dialog-media', 'aria-hidden': 'true', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertDialogMediaComponent {
    /**
     * Customizes the icon and background colors while preserving the 40 px slot.
     */
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'mb-2 inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-muted sm:group-data-[size=default]/alert-dialog-content:row-span-2',
            '[&>svg:not([class*=size-])]:size-6 [&>ui-icon_svg:not([class*=size-])]:size-6 [&>ui-icon]:inline-flex [&>ui-icon]:items-center [&>ui-icon]:justify-center [&>ui-icon_svg[data-provider=fontawesome]:not([class*=size-])]:size-5!',
            this.className(),
        ),
    );
}
