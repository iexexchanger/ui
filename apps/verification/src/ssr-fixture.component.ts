import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import { UiInputDirective } from '@ui/components/input';
import { FormField, form } from '@angular/forms/signals';
import { UiTextareaDirective } from '@ui/components/textarea';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiToggleComponent } from '@ui/components/toggle';
import { UiCascadeSelectComponent, type UiCascadeSelectItem } from '@ui/components/cascade-select';
import {
    UiInputOtpComponent,
    UiInputOtpGroupComponent,
    UiInputOtpSlotComponent,
} from '@ui/components/input-otp';
import { UiRatingComponent } from '@ui/components/rating';
import {
    UiTabsComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
    UiTabsContentComponent,
} from '@ui/components/tabs';
import {
    UiAccordionComponent,
    UiAccordionItemComponent,
    UiAccordionTriggerComponent,
    UiAccordionContentComponent,
} from '@ui/components/accordion';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogDescriptionComponent,
    UiDialogCloseDirective,
} from '@ui/components/dialog';
import {
    UiPopoverComponent,
    UiPopoverTriggerDirective,
    UiPopoverContentComponent,
} from '@ui/components/popover';

/**
 * Exercises SSR through public components. Controls omit explicit IDs so the test covers generated
 * IDs and ARIA relationships. The server and browser start with identical markup and state. Only
 * the browser marker changes after hydration.
 *
 * Dialog starts open. SSR creates no DOM portal. After hydration the portal must appear outside
 * the transform/contain container and retain interaction, title, and description. Without
 * ngSkipHydration, recreating controls instead of reusing nodes fails the test.
 */
@Component({
    selector: 'verification-ssr-fixture',
    imports: [
        UiInputDirective,
        FormField,
        UiTextareaDirective,
        UiCheckboxComponent,
        UiSwitchComponent,
        UiToggleComponent,
        UiCascadeSelectComponent,
        UiInputOtpComponent,
        UiInputOtpGroupComponent,
        UiInputOtpSlotComponent,
        UiRatingComponent,
        UiTabsComponent,
        UiTabsListComponent,
        UiTabsTriggerComponent,
        UiTabsContentComponent,
        UiAccordionComponent,
        UiAccordionItemComponent,
        UiAccordionTriggerComponent,
        UiAccordionContentComponent,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
        UiDialogCloseDirective,
        UiPopoverComponent,
        UiPopoverTriggerDirective,
        UiPopoverContentComponent,
    ],
    template: `
        <main id="ssr-fixture" [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'">
            <h1 id="hydration-sentinel">SSR lifecycle fixture</h1>
            <section aria-label="SSR controls" class="verification-stack">
                <label for="hydration-input">SSR input</label>
                <input
                    id="hydration-input"
                    uiInput
                    [value]="'Preserved server value'"
                    [invalid]="!hydrated()"
                />
                <textarea
                    id="hydration-textarea"
                    uiTextarea
                    [formField]="fields.note"
                    aria-label="SSR Signal textarea"
                ></textarea>
                <textarea
                    uiTextarea
                    id="hydration-invalid-note"
                    aria-label="Draft note"
                    [invalid]="!hydrated()"
                ></textarea>
                <input
                    uiInput
                    id="hydration-grammar"
                    aria-label="Proofread text"
                    [attr.aria-invalid]="'grammar'"
                    [invalid]="!hydrated()"
                />
                <textarea
                    uiTextarea
                    id="hydration-native-error"
                    aria-label="Rejected draft"
                    [attr.aria-invalid]="'true'"
                    [invalid]="!hydrated()"
                ></textarea>
                <ui-checkbox aria-label="SSR consent" defaultChecked />
                <ui-switch aria-label="SSR notifications" defaultChecked />
                <button uiToggle defaultPressed>SSR native toggle</button>
                <button uiToggle>SSR second toggle</button>
                <ui-cascade-select
                    placeholder="SSR cascade value"
                    title="SSR cascade root"
                    [items]="cascadeItems"
                />
                <ui-input-otp ariaLabel="SSR verification code" [value]="'1204'" [maxLength]="4">
                    <ui-input-otp-group>
                        @for (index of otpSlots; track index) {
                            <ui-input-otp-slot [index]="index" />
                        }
                    </ui-input-otp-group>
                </ui-input-otp>
                <ui-rating ariaLabel="SSR rating" [value]="3" />
                <ui-tabs defaultValue="account">
                    <ui-tabs-list aria-label="SSR settings">
                        <button uiTabsTrigger value="account">SSR account</button>
                        <button uiTabsTrigger value="security">SSR security</button>
                    </ui-tabs-list>
                    <ui-tabs-content value="account">SSR account content</ui-tabs-content>
                    <ui-tabs-content value="security">SSR security content</ui-tabs-content>
                </ui-tabs>
                <ui-accordion type="single" collapsible defaultValue="Account">
                    <ui-accordion-item value="Account">
                        <ui-accordion-trigger>SSR accordion upper case</ui-accordion-trigger>
                        <ui-accordion-content>SSR expanded content</ui-accordion-content>
                    </ui-accordion-item>
                    <ui-accordion-item value="account">
                        <ui-accordion-trigger>SSR accordion lower case</ui-accordion-trigger>
                        <ui-accordion-content>SSR other content</ui-accordion-content>
                    </ui-accordion-item>
                </ui-accordion>
            </section>
            <section aria-label="SSR contained overlays" class="ssr-contained">
                <ui-dialog [open]="true">
                    <button uiDialogTrigger>SSR open dialog trigger</button>
                    <ui-dialog-content [showCloseButton]="false">
                        <ui-dialog-title>SSR initially open dialog</ui-dialog-title>
                        <ui-dialog-description>
                            Browser portal after hydration.
                        </ui-dialog-description>
                        <label for="ssr-dialog-input">SSR dialog input</label>
                        <input id="ssr-dialog-input" uiInput value="Ready" />
                        <button uiDialogClose>Close SSR dialog</button>
                    </ui-dialog-content>
                </ui-dialog>
                <ui-popover>
                    <button uiPopoverTrigger>SSR contained popover trigger</button>
                    <ui-popover-content
                        aria-label="SSR contained popover"
                        class="w-64"
                        side="bottom"
                        [collisionPadding]="12"
                    >
                        <div class="ssr-popover-list">
                            @for (item of popoverItems; track item) {
                                <button type="button">Popover action {{ item }}</button>
                            }
                        </div>
                    </ui-popover-content>
                </ui-popover>
            </section>
        </main>
    `,
    styles: [
        `
            .ssr-contained {
                height: 100px;
                overflow: hidden;
                contain: paint;
                transform: translate3d(18px, 12px, 0);
                isolation: isolate;
            }
            .ssr-popover-list {
                display: grid;
                gap: 8px;
                max-height: var(--ui-popover-max-height);
                overflow-y: auto;
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SsrFixtureComponent {
    protected readonly hydrated = signal(false);
    protected readonly formModel = signal({ note: 'Preserved textarea value' });
    protected readonly fields = form(this.formModel);
    protected readonly cascadeItems: ReadonlyArray<UiCascadeSelectItem> = [
        {
            label: 'SSR cascade section',
            value: 'section',
            children: [{ label: 'SSR cascade child', value: 'child' }],
        },
    ];
    protected readonly otpSlots = [0, 1, 2, 3];
    protected readonly popoverItems = Array.from({ length: 16 }, (_, index) => index + 1);

    /**
     * Marks the first browser render without modifying the initial server tree. DOM reuse checks
     * also cover the signal-backed textarea.
     */
    constructor() {
        // The server skips afterNextRender. Matching initial DOM and a render marker let tests
        // wait for the browser without a sleep.
        afterNextRender(() => this.hydrated.set(true));
    }
}
