import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    signal,
    viewChild,
} from '@angular/core';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandItemComponent,
    UiCommandListComponent,
} from '@ui/components/command';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    UiComboboxTriggerComponent,
} from '@ui/components/combobox';
import {
    UiSdkMatchPipe,
    uiSdkComboboxFilter,
    uiSdkCommandFilter,
} from '@ui/integrations/ui-sdk/text';

/**
 * Separates the display label, key, and search aliases. The value stays stable as filtering
 * removes options from the DOM.
 */
interface TextFixtureOption {
    readonly value: string;
    readonly label: string;
    readonly keywords: readonly string[];
}

/**
 * Exercises optional fuzzy matching and safe highlighting on real components. An empty initial
 * query keeps SSR output independent of browser locale. The second list removes an item that holds
 * keyboard focus.
 */
@Component({
    selector: 'verification-sdk-text',
    imports: [
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandItemComponent,
        UiCommandListComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
        UiComboboxTriggerComponent,
        UiSdkMatchPipe,
    ],
    template: `
        <main id="sdk-text-fixture" class="space-y-6 p-6" [attr.data-hydrated]="hydrated()">
            <h1>UI SDK: поиск и подсветка</h1>
            <section aria-labelledby="sdk-command-title" class="max-w-lg space-y-2">
                <h2 id="sdk-command-title">Команды</h2>
                <span id="sdk-text-static-label">
                    @for (segment of previewLabel | uiSdkMatch: commandQuery(); track $index) {
                        @if (segment.match) {
                            <mark [textContent]="segment.text"></mark>
                        } @else {
                            <span [textContent]="segment.text"></span>
                        }
                    }
                </span>
                <ui-command id="sdk-command" [(search)]="commandQuery" [filter]="commandFilter">
                    <ui-command-input aria-label="Нечёткий поиск команд" />
                    <ui-command-list>
                        @for (item of searchItems; track item.value) {
                            <ui-command-item [value]="item.label" [keywords]="item.keywords">
                                <span data-sdk-label>
                                    @for (segment of item.label | uiSdkMatch: commandQuery(); track $index) {
                                        @if (segment.match) {
                                            <mark [textContent]="segment.text"></mark>
                                        } @else {
                                            <span [textContent]="segment.text"></span>
                                        }
                                    }
                                </span>
                            </ui-command-item>
                        }
                    </ui-command-list>
                </ui-command>
            </section>
            <section aria-labelledby="sdk-combo-title" class="max-w-lg space-y-2">
                <h2 id="sdk-combo-title">Варианты выбора</h2>
                <ui-combobox
                    id="sdk-search-combo"
                    [items]="searchItems"
                    [filter]="comboboxFilter"
                    [(inputValue)]="comboboxQuery"
                    autoHighlight
                >
                    <ui-combobox-input aria-label="Нечёткий поиск вариантов" />
                    <ui-combobox-content>
                        <ui-combobox-list>
                            @for (item of searchItems; track item.value) {
                                <ui-combobox-item [value]="item.value" [label]="item.label">
                                    <span data-sdk-label>
                                        @for (segment of item.label | uiSdkMatch: comboboxQuery(); track $index) {
                                            @if (segment.match) {
                                                <mark [textContent]="segment.text"></mark>
                                            } @else {
                                                <span [textContent]="segment.text"></span>
                                            }
                                        }
                                    </span>
                                </ui-combobox-item>
                            }
                        </ui-combobox-list>
                    </ui-combobox-content>
                </ui-combobox>
            </section>
            <section aria-labelledby="sdk-focus-title" class="max-w-lg space-y-2">
                <h2 id="sdk-focus-title">Удаление сфокусированного варианта</h2>
                <p>Delete удаляет пункт; Shift+Delete переносит фокус наружу; Alt+Delete закрывает список.</p>
                <div class="flex flex-wrap gap-2">
                    <button type="button" (click)="setFocusMode('inline')">Поле снаружи</button>
                    <button type="button" (click)="setFocusMode('popup')">Поле в панели</button>
                    <button type="button" (click)="setFocusMode('trigger')">Только триггер</button>
                </div>
                <ui-combobox
                    id="sdk-dynamic-combo"
                    data-sdk-dynamic-combo
                    [items]="dynamicItems()"
                    [(open)]="dynamicOpen"
                    autoHighlight
                >
                    @if (focusMode() === 'inline') {
                        <ui-combobox-input aria-label="Динамический список" />
                    } @else {
                        <ui-combobox-trigger aria-label="Динамический список">Выбрать пункт</ui-combobox-trigger>
                    }
                    <ui-combobox-content>
                        @if (focusMode() === 'popup') {
                            <ui-combobox-input aria-label="Поиск динамического списка" [showTrigger]="false" />
                        }
                        <ui-combobox-list>
                            @for (item of dynamicItems(); track item.value) {
                                <ui-combobox-item
                                    [value]="item.value"
                                    [label]="item.label"
                                    (keydown)="removeOption($event, item.value)"
                                >{{ item.label }}</ui-combobox-item>
                            }
                        </ui-combobox-list>
                    </ui-combobox-content>
                </ui-combobox>
                <button #outside id="sdk-text-outside" type="button">Внешняя кнопка</button>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SdkTextFixtureComponent {
    readonly hydrated = signal('pending');
    readonly commandQuery = signal('');
    readonly comboboxQuery = signal('');
    readonly commandFilter = uiSdkCommandFilter;
    readonly comboboxFilter = uiSdkComboboxFilter;
    readonly previewLabel = 'Résumé <img src=x onerror="alert(1)"> 🧑‍💻';
    readonly searchItems: readonly TextFixtureOption[] = [
        { value: 'git', label: 'Git push', keywords: ['Publish repository'] },
        { value: 'resume', label: 'Résumé', keywords: [] },
        { value: 'markup', label: '<img src=x onerror="alert(1)">', keywords: [] },
        { value: 'settings', label: 'Настройки', keywords: ['Configuration'] },
    ];
    readonly dynamicItems = signal<readonly TextFixtureOption[]>([
        { value: 'a', label: 'Первый пункт', keywords: [] },
        { value: 'b', label: 'Второй пункт', keywords: [] },
        { value: 'c', label: 'Третий пункт', keywords: [] },
    ]);
    readonly dynamicOpen = signal<boolean | null>(false);
    readonly focusMode = signal<'inline' | 'popup' | 'trigger'>('inline');
    private readonly outside = viewChild.required('outside', { read: ElementRef<HTMLButtonElement> });

    /**
     * Marks the first browser render without changing the server-rendered highlights.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set('ready'));
    }

    /**
     * Selects a public Combobox layout before opening the panel.
     *
     * @param mode The search field position or a layout with only an external trigger.
     */
    setFocusMode(mode: 'inline' | 'popup' | 'trigger'): void {
        this.dynamicOpen.set(false);
        this.focusMode.set(mode);
    }

    /**
     * Removes an option without first focusing a helper button. Modifier keys simulate moving
     * focus outside and closing the panel in the same event.
     *
     * @param event Native event from the option button in the portal.
     * @param value Stable value of the option to remove.
     */
    removeOption(event: KeyboardEvent, value: string): void {
        if (event.key !== 'Delete' || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey) {
            return;
        }
        event.preventDefault();
        this.dynamicItems.update((items) => items.filter((item) => item.value !== value));
        if (event.altKey) {
            this.dynamicOpen.set(false);
        }
        if (event.shiftKey) {
            this.outside().nativeElement.focus();
        }
    }
}
