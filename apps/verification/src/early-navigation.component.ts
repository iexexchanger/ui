import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import {
    UiAccordionComponent,
    UiAccordionContentComponent,
    UiAccordionItemComponent,
    UiAccordionTriggerComponent,
} from '@ui/components/accordion';
import { UiDropdownMenuItemComponent } from '@ui/components/dropdown-menu';
import { UiHorizontalScrollComponent } from '@ui/components/horizontal-scroll';
import { UiMenubarComponent, UiMenubarMenuComponent } from '@ui/components/menubar';
import { UiSegmentedControlComponent } from '@ui/components/segmented-control';
import {
    UiStepperComponent,
    UiStepperItemComponent,
    UiStepperTriggerComponent,
} from '@ui/components/stepper';
import { UiToggleGroupComponent, UiToggleGroupItemComponent } from '@ui/components/toggle-group';

/**
 * Renders each consumer of shared keyboard navigation with two focus targets. The last
 * text input owns its caret keys even when Angular replays them over the scroll track.
 */
@Component({
    selector: 'verification-early-navigation',
    imports: [
        UiAccordionComponent,
        UiAccordionContentComponent,
        UiAccordionItemComponent,
        UiAccordionTriggerComponent,
        UiDropdownMenuItemComponent,
        UiHorizontalScrollComponent,
        UiMenubarComponent,
        UiMenubarMenuComponent,
        UiSegmentedControlComponent,
        UiStepperComponent,
        UiStepperItemComponent,
        UiStepperTriggerComponent,
        UiToggleGroupComponent,
        UiToggleGroupItemComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <main class="grid gap-4 p-4" [attr.data-hydrated]="ready() ? 'ready' : 'pending'">
            <ui-accordion type="single" defaultValue="intro">
                <ui-accordion-item value="intro">
                    <ui-accordion-trigger>Overview</ui-accordion-trigger>
                    <ui-accordion-content>Introduction</ui-accordion-content>
                </ui-accordion-item>
                <ui-accordion-item value="setup">
                    <ui-accordion-trigger>Setup</ui-accordion-trigger>
                    <ui-accordion-content>Installation</ui-accordion-content>
                </ui-accordion-item>
            </ui-accordion>
            <ui-menubar ariaLabel="Editor">
                <ui-menubar-menu label="File">
                    <ui-dropdown-menu-item>Save</ui-dropdown-menu-item>
                </ui-menubar-menu>
                <ui-menubar-menu label="Edit">
                    <ui-dropdown-menu-item>Undo</ui-dropdown-menu-item>
                </ui-menubar-menu>
            </ui-menubar>
            <ui-segmented-control ariaLabel="View" [options]="views" value="list" />
            <ui-stepper aria-label="Team setup">
                <ui-stepper-item [step]="1">
                    <ui-stepper-trigger>Details</ui-stepper-trigger>
                </ui-stepper-item>
                <ui-stepper-item [step]="2">
                    <ui-stepper-trigger>Confirm</ui-stepper-trigger>
                </ui-stepper-item>
            </ui-stepper>
            <ui-toggle-group type="multiple" aria-label="Alerts">
                <ui-toggle-group-item value="mail">Mail</ui-toggle-group-item>
                <ui-toggle-group-item value="mobile">Phone</ui-toggle-group-item>
            </ui-toggle-group>
            <ui-horizontal-scroll>
                <button type="button" data-ui-horizontal-scroll-item>Previous month</button>
                <button type="button" data-ui-horizontal-scroll-item>Next month</button>
                <input aria-label="Notes" value="January" />
            </ui-horizontal-scroll>
        </main>
    `,
})
export class EarlyNavigationComponent {
    protected readonly ready = signal(false);
    protected readonly views = [
        { label: 'List', value: 'list' },
        { label: 'Grid', value: 'grid' },
    ];

    /**
     * Signal that the browser has rendered all targets, independently of script delivery time.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
    }
}
