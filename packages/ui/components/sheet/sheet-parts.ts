import {
    ChangeDetectionStrategy,
    Component,
    Directive,
    computed,
    forwardRef,
    input,
} from '@angular/core';
import {
    UiDrawerCloseDirective,
    UiDrawerDescriptionComponent,
    UiDrawerPortalComponent,
    UiDrawerTitleComponent,
    UiDrawerTriggerDirective,
} from '../drawer';
import { cn } from '../../utils';

/**
 * Opens Sheet through the Drawer activation adapter on the same native element. Respects
 * `disabled`, `preventDefault()`, and `UiButton` keyboard behavior and cleans up registration.
 */
@Directive({
    selector: '[uiSheetTrigger]',
    hostDirectives: [{ directive: UiDrawerTriggerDirective, inputs: ['id', 'disabled'] }],
    host: { 'data-slot': 'sheet-trigger' },
})
export class UiSheetTriggerDirective {}

/**
 * Closes Sheet through the shared Drawer adapter while letting callers cancel the action.
 */
@Directive({
    selector: '[uiSheetClose]',
    hostDirectives: [{ directive: UiDrawerCloseDirective, inputs: ['id'] }],
    host: { 'data-slot': 'sheet-close' },
})
export class UiSheetCloseDirective {}

/**
 * Forwards container settings and `keepMounted` to the shared Drawer portal. This declarative
 * boundary creates no portal of its own.
 */
@Component({
    selector: 'ui-sheet-portal',
    template: '<ng-content />',
    providers: [
        { provide: UiDrawerPortalComponent, useExisting: forwardRef(() => UiSheetPortalComponent) },
    ],
    host: { 'data-slot': 'sheet-portal' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSheetPortalComponent extends UiDrawerPortalComponent {}

/**
 * Groups the Sheet title and description and reserves room for the built-in close button.
 */
@Component({
    selector: 'ui-sheet-header',
    template: '<ng-content />',
    host: { 'data-slot': 'sheet-header', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSheetHeaderComponent {
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('flex shrink-0 flex-col gap-1.5 p-6 pe-12', this.className()),
    );
}

/**
 * Places Sheet actions after the scrollable content and leaves dismissal to the controls.
 */
@Component({
    selector: 'ui-sheet-footer',
    template: '<ng-content />',
    host: { 'data-slot': 'sheet-footer', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSheetFooterComponent {
    readonly className = input<string>('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('mt-auto flex shrink-0 flex-col gap-2 p-6', this.className()),
    );
}

/**
 * Registers the accessible Sheet title with Drawer using a reactive ID.
 */
@Component({
    selector: 'ui-sheet-title',
    template: '<ng-content />',
    host: { 'data-slot': 'sheet-title' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSheetTitleComponent extends UiDrawerTitleComponent {}

/**
 * Registers the accessible Sheet description through Drawer's existing ARIA lifecycle.
 */
@Component({
    selector: 'ui-sheet-description',
    template: '<ng-content />',
    host: { 'data-slot': 'sheet-description' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSheetDescriptionComponent extends UiDrawerDescriptionComponent {}
