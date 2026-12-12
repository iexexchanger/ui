import {Directive, TemplateRef, inject} from '@angular/core';

import type {UiRatingIconContext} from './rating.types';

/**
 * Template for a selected rating icon.
 *
 * ```html
 * <ng-template uiRatingOnIcon>
 *     ...
 * </ng-template>
 * ```
 */
@Directive({
    selector: 'ng-template[uiRatingOnIcon]',
})
export class UiRatingOnIconDirective {
    /**
     * TemplateRef for a custom rating icon.
     */
    readonly templateRef = inject(TemplateRef<UiRatingIconContext>);
}

/**
 * Template for an unselected rating icon.
 *
 * ```html
 * <ng-template uiRatingOffIcon>
 *     ...
 * </ng-template>
 * ```
 */
@Directive({
    selector: 'ng-template[uiRatingOffIcon]',
})
export class UiRatingOffIconDirective {
    /**
     * TemplateRef for a custom rating icon.
     */
    readonly templateRef = inject(TemplateRef<UiRatingIconContext>);
}
