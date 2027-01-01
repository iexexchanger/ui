import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { UiCascadeSelectComponent, type UiCascadeSelectItem } from '@ui/components/cascade-select';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiColorPickerComponent } from '@ui/components/color-picker';
import {
    UiComboboxChipsInputComponent,
    UiComboboxComponent,
    UiComboboxInputComponent,
} from '@ui/components/combobox';
import { UiCommandComponent, UiCommandInputComponent } from '@ui/components/command';
import { UiDatePickerComponent, UiDateTimeRangeComponent } from '@ui/components/date-picker';
import { UiTextInputComponent } from '@ui/components/input';
import { UiPasswordInputComponent } from '@ui/components/password-input';
import { UiDynamicFormComponent } from '@ui/components/dynamic-form';
import type { UiDynamicField, UiDynamicValue } from '@ui/components/dynamic-form';
import {
    UiQuestionnaireChoiceComponent,
    UiQuestionnaireComponent,
    UiQuestionnaireInputDirective,
    UiQuestionnaireItemDirective,
} from '@ui/components/questionnaire';
import type { UiQuestionnaireAnswers } from '@ui/components/questionnaire';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiRatingComponent } from '@ui/components/rating';
import { UiSearchBarComponent } from '@ui/components/search-bar';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiTokenInputComponent } from '@ui/components/token-input';
import { BlockConsumerComponent } from '../../../tests/blocks/consumer';

/**
 * Serves native editors and the same block host used by the standalone CLI verifier.
 * External values make it possible to distinguish an intentional clear from a missing edit.
 * Compare submitted preferences with a blur-based control after focus leaves the radio group.
 * Keep keyboard targets outside a modal so replay must leave focus with the current control.
 */
@Component({
    selector: 'verification-early-input',
    imports: [
        BlockConsumerComponent,
        ReactiveFormsModule,
        UiCascadeSelectComponent,
        UiCheckboxComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
        UiRatingComponent,
        UiSwitchComponent,
        UiColorPickerComponent,
        UiComboboxChipsInputComponent,
        UiDateTimeRangeComponent,
        UiDynamicFormComponent,
        UiQuestionnaireChoiceComponent,
        UiQuestionnaireComponent,
        UiQuestionnaireInputDirective,
        UiQuestionnaireItemDirective,
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiCommandComponent,
        UiCommandInputComponent,
        UiDatePickerComponent,
        UiPasswordInputComponent,
        UiSearchBarComponent,
        UiTextInputComponent,
        UiTokenInputComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section id="early-fields" [attr.data-hydrated]="ready() ? 'ready' : 'pending'">
            <ui-text-input aria-label="Draft title" [(value)]="title" />
            <output id="draft-title">{{ title() }}</output>
            <ui-password-input aria-label="Test phrase" [(value)]="phrase" />
            <output id="draft-length">{{ phrase().length }}</output>
            <ui-search-bar label="Find articles" [(query)]="search" />
            <output id="draft-search">{{ search() }}</output>
            <ui-command [(search)]="command">
                <ui-command-input aria-label="Find commands" />
            </ui-command>
            <output id="draft-command">{{ command() }}</output>
            <ui-combobox>
                <ui-combobox-input aria-label="Find an option" />
            </ui-combobox>
            <ui-token-input aria-label="Add labels" [(value)]="labels" />
            <output id="draft-tags">{{ labels().join(',') }}</output>
            <ui-date-picker aria-label="Pick a date" editable />
        </section>
        <section id="early-choices">
            <ui-combobox multiple [(inputValue)]="option">
                <ui-combobox-chips-input aria-label="Filter tags" />
            </ui-combobox>
            <output id="tag-search">{{ option() }}</output>
            <form id="early-preferences">
                <ui-rating ariaLabel="Book rating" name="rating" [(value)]="rating" allowClear />
                <ui-radio-group aria-label="Digest" name="digest" [formControl]="digest">
                    <ui-radio-group-item value="daily" aria-label="Daily" />
                    <ui-radio-group-item value="weekly" aria-label="Weekly" />
                    <ui-radio-group-item value="monthly" aria-label="Monthly" />
                </ui-radio-group>
                <ui-checkbox aria-label="Required notices" name="notices" readonly defaultChecked />
                <ui-switch aria-label="Service alerts" name="alerts" readonly defaultChecked />
            </form>
            <output id="book-rating">{{ rating() }}</output>
            <output id="digest-value">{{ digest.value }}</output>
            <ui-cascade-select
                [items]="shelves"
                placeholder="Choose a shelf"
                title="Library sections"
            />
            <ui-color-picker alpha aria-label="Label color" [(value)]="color" />
            <output id="label-color">{{ color() }}</output>
            <ui-date-time-range
                timeZone="UTC"
                [labels]="labelsForRange"
                [(startTime)]="startTime"
                [(endTime)]="endTime"
            />
            <output id="times">{{ startTime() }} – {{ endTime() }}</output>
            <form uiQuestionnaire [(value)]="answers">
                <fieldset uiQuestionnaireItem name="details">
                    <legend>Comments</legend>
                    <input uiQuestionnaireInput aria-label="Extra comments" />
                </fieldset>
                <output id="comment">{{ answers()['details']?.input }}</output>
            </form>
            <form uiQuestionnaire [(value)]="topics">
                <fieldset uiQuestionnaireItem name="topic">
                    <legend>Topic</legend>
                    <ui-questionnaire-choice value="design">Design</ui-questionnaire-choice>
                    <ui-questionnaire-choice value="code">Code</ui-questionnaire-choice>
                </fieldset>
                <output id="topic">{{ topics()['topic']?.choices?.join(',') }}</output>
            </form>
            <ui-dynamic-form [fields]="fields" [(value)]="booking" />
            <output id="venue">{{ booking()['venue'] }}</output>
            <output id="region">{{ booking()['region'] }}</output>
            <output id="stay">{{ booking()['stay'] }}</output>
            <output id="guest-summary">
                {{ booking()['arrival'] }} | {{ booking()['guest'] }} | {{ booking()['purpose'] }} |
                {{ booking()['updates'] }} | {{ booking()['extras'] }}
            </output>
        </section>
        <consumer-root />
    `,
})
export class EarlyInputComponent {
    protected readonly ready = signal(false);
    protected readonly rating = signal(3);
    protected readonly digest = new FormControl('weekly', { nonNullable: true, updateOn: 'blur' });
    protected readonly shelves: readonly UiCascadeSelectItem[] = [
        { label: 'Fiction', value: 'fiction', children: [{ label: 'Novels', value: 'novels' }] },
        { label: 'Poetry', value: 'poetry', children: [{ label: 'Sonnets', value: 'sonnets' }] },
    ];
    protected readonly title = signal('Server title');
    protected readonly phrase = signal('');
    protected readonly search = signal('Original query');
    protected readonly command = signal('');
    protected readonly labels = signal<string[]>([]);
    protected readonly option = signal('');
    protected readonly color = signal('#2255aa');
    protected readonly startTime = signal('08:00');
    protected readonly endTime = signal('11:45');
    protected readonly topics = signal<UiQuestionnaireAnswers>({});
    protected readonly answers = signal<UiQuestionnaireAnswers>({});
    protected readonly booking = signal<UiDynamicValue>({});
    protected readonly labelsForRange = {
        start: 'Start',
        end: 'End',
        date: 'date',
        time: 'time',
        review: 'Review',
        confirm: 'Confirm',
        repeated: 'Ambiguous',
        skipped: 'Skipped',
        invalid: 'Invalid',
        reversed: 'Reversed',
    };
    protected readonly fields: readonly UiDynamicField[] = [
        { type: 'date-range', name: 'stay', label: 'Stay' },
        { type: 'date', name: 'arrival', label: 'Arrival' },
        { type: 'text', name: 'guest', label: 'Guest' },
        { type: 'textarea', name: 'purpose', label: 'Purpose' },
        { type: 'checkbox', name: 'updates', label: 'Keep me updated' },
        {
            type: 'multi-select',
            name: 'extras',
            label: 'Extras',
            options: [
                { label: 'Breakfast', value: 'food' },
                { label: 'Shuttle', value: 'bus' },
            ],
        },
        {
            type: 'radio',
            name: 'region',
            label: 'Region',
            options: [
                { label: 'North', value: 'north' },
                { label: 'South', value: 'south' },
            ],
        },
        {
            type: 'select',
            name: 'venue',
            label: 'Venue',
            options: [
                { label: 'Lobby', value: 'lobby' },
                { label: 'Hall', value: 'hall' },
            ],
        },
    ];

    /**
     * Mark the first client render independently of every input and its public outputs.
     */
    constructor() {
        afterNextRender(() => this.ready.set(true));
    }
}
