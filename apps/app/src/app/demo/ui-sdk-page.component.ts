import { afterNextRender, ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { Routes } from '@angular/router';
import { DraftModelDirective } from './draft-model.directive';
import { UiIconComponent } from '@ui/utils';
import { AppWindowX, ArrowUpRight, Save, Settings } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxEmptyComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';
import {
    UiCommandComponent,
    UiCommandEmptyComponent,
    UiCommandInputComponent,
    UiCommandItemComponent,
    UiCommandListComponent,
} from '@ui/components/command';
import { UiInputDirective } from '@ui/components/input';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectChangeEvent,
    type UiSelectValue,
} from '@ui/components/select';
import { UiSwitchComponent } from '@ui/components/switch';
import { provideUiSdkTypeahead } from '@ui/integrations/ui-sdk/typeahead';
import {
    UiSdkMatchPipe,
    uiSdkComboboxFilter,
    uiSdkCommandFilter,
} from '@ui/integrations/ui-sdk/text';
import { CodeBlockComponent } from './code-block.component';
import { RemoteCityComboboxComponent } from './remote-city-combobox.component';
import { TableOfContentsComponent } from './table-of-contents.component';

/**
 * Compares substring and fuzzy matching against the same data. The route owns its filters,
 * results, form, and keyboard search. The installation example uses the local CLI.
 * The browser loads city pages only after the list opens.
 */
@Component({
    selector: 'iex-ui-sdk-page',
    imports: [
        DraftModelDirective,
        UiIconComponent,
        ReactiveFormsModule,
        UiButtonComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxEmptyComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
        UiCommandComponent,
        UiCommandEmptyComponent,
        UiCommandInputComponent,
        UiCommandItemComponent,
        UiCommandListComponent,
        UiInputDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSwitchComponent,
        UiSdkMatchPipe,
        CodeBlockComponent,
        RemoteCityComboboxComponent,
        TableOfContentsComponent,
    ],
    templateUrl: './ui-sdk-page.component.html',
    styleUrl: './ui-sdk-page.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSdkPageComponent {
    protected readonly hydrated = signal(false);
    protected readonly commandQuery = signal('');
    protected readonly comboboxQuery = signal('');
    protected readonly selectedCommand = signal('');
    protected readonly selectedFramework = signal<UiComboboxValue>(null);
    protected readonly commandFilter = uiSdkCommandFilter;
    protected readonly comboboxFilter = uiSdkComboboxFilter;
    protected readonly externalIcon = ArrowUpRight;
    protected readonly commands = [
        { label: 'Open settings', icon: Settings },
        { label: 'Save workspace', icon: Save },
        { label: 'Close window', icon: AppWindowX },
    ];
    protected readonly frameworks = [
        { value: 'angular', label: 'Angular Material' },
        { value: 'solid', label: 'Solid Start' },
        { value: 'svelte', label: 'Svelte Kit' },
        { value: 'vanilla', label: 'Web Components' },
    ];
    protected readonly projectControl = new FormControl('Apollo', { nonNullable: true });
    protected readonly regionControl = new FormControl<UiSelectValue>('asia');
    protected readonly projectValue = toSignal(this.projectControl.valueChanges, {
        initialValue: this.projectControl.value,
    });
    protected readonly regionValue = toSignal(this.regionControl.valueChanges, {
        initialValue: this.regionControl.value,
    });
    protected readonly notifications = signal(false);
    protected readonly applied = signal(0);
    protected readonly feedback = signal('');
    protected readonly regions = [
        { value: 'asia', label: 'Asia' },
        { value: 'europe', label: 'Europe' },
        { value: 'americas', label: 'Americas' },
        { value: 'blocked', label: 'Restricted region' },
    ];
    protected readonly toc = [
        { id: 'sdk-search', title: 'Search and highlighting' },
        { id: 'sdk-remote-options', title: 'Remote Combobox' },
        { id: 'sdk-typeahead', title: 'Select by typing' },
        { id: 'sdk-installation', title: 'Installation' },
        { id: 'sdk-boundaries', title: 'Integration boundaries' },
    ];
    protected readonly installCode =
        'pnpm exec iex-ui add ui-sdk input switch select button combobox command';
    protected readonly routeCode = [
        "import { provideUiSdkTypeahead } from '@ui/integrations/ui-sdk/typeahead';",
        '',
        '// Scope keyboard search to the selected route.',
        'export const routes = [{',
        "    path: '',",
        '    component: YourPageComponent,',
        '    providers: [provideUiSdkTypeahead()],',
        '}];',
    ].join('\n');
    protected readonly searchCode = [
        "import { UiSdkMatchPipe, uiSdkCommandFilter } from '@ui/integrations/ui-sdk/text';",
        '',
        '// Component imports: [UiSdkMatchPipe, ...]',
        'readonly filter = uiSdkCommandFilter;',
        '',
        '<ui-command [filter]="filter" [(search)]="query">',
        '    ...',
        '    @for (segment of label | uiSdkMatch: query(); track $index) {',
        '        @if (segment.match) { <mark [textContent]="segment.text"></mark> }',
        '        @else { <span [textContent]="segment.text"></span> }',
        '    }',
        '</ui-command>',
    ].join('\n');
    protected readonly optionsCode = [
        "import { createUiSdkAsyncOptions } from '@ui/integrations/ui-sdk/async-options';",
        '',
        'readonly cities = createUiSdkAsyncOptions({',
        '    open: this.opened,',
        '    query: this.query,',
        '    load: loadCityOptions,',
        '    debounce: 160,',
        '});',
    ].join('\n');

    /**
     * Enables browser actions after the first render to preserve the initial SSR markup. Empty
     * queries keep the initial results independent of server and browser locale differences.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }

    /**
     * Confirms the current values in the example and counts each click locally without sending
     * data to a server.
     */
    protected applyWorkspace(): void {
        this.applied.update((value) => value + 1);
        this.feedback.set('Workspace applied.');
    }

    /**
     * Prevents pointer and keyboard selection of a restricted region from changing the model.
     * The next successful choice clears the warning.
     * @param details Select event before Angular Forms updates.
     */
    protected cancelRestrictedRegion(details: UiSelectChangeEvent): void {
        if (details.value === 'blocked') {
            details.cancel();
            this.feedback.set('Restricted region is unavailable.');
            return;
        }
        this.feedback.set('');
    }
}

/**
 * Scopes the optional prefix search to a lazy route. Other sections retain the default Select
 * behavior.
 */
export const UI_SDK_PAGE_ROUTES: Routes = [
    { path: '', component: UiSdkPageComponent, providers: [provideUiSdkTypeahead()] },
];
