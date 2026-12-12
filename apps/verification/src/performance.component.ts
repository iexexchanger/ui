import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
    UiCommandItemComponent,
    UiCommandSeparatorComponent,
} from '@ui/components/command';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    UiComboboxContentComponent,
    UiComboboxListComponent,
    UiComboboxItemComponent,
} from '@ui/components/combobox';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
} from '@ui/components/select';
import {
    UiMessageScrollerProviderComponent,
    UiMessageScrollerComponent,
    UiMessageScrollerViewportComponent,
    UiMessageScrollerContentComponent,
    UiMessageScrollerItemComponent,
} from '@ui/components/message-scroller';
import {
    UiDialogComponent,
    UiDialogTriggerDirective,
    UiDialogContentComponent,
    UiDialogTitleComponent,
    UiDialogCloseDirective,
} from '@ui/components/dialog';

/** The load test uses the standard component APIs and adds no test hooks. */
@Component({
    selector: 'verification-performance',
    imports: [
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandListComponent,
        UiCommandItemComponent,
        UiCommandSeparatorComponent,
        UiComboboxComponent,
        UiComboboxInputComponent,
        UiComboboxContentComponent,
        UiComboboxListComponent,
        UiComboboxItemComponent,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiMessageScrollerProviderComponent,
        UiMessageScrollerComponent,
        UiMessageScrollerViewportComponent,
        UiMessageScrollerContentComponent,
        UiMessageScrollerItemComponent,
        UiDialogComponent,
        UiDialogTriggerDirective,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogCloseDirective,
    ],
    template: `
        <main>
            <h1>Измерение производительности</h1>
            <section class="verification-stack">
                <label for="list-kind">Тип списка</label>
                <select id="list-kind" (change)="setKind($event)">
                    <option value="command">Command</option>
                    <option value="command-separated">Command с разделителями</option>
                    <option value="combobox">Combobox</option>
                    <option value="select">Select</option>
                </select>
                <button (click)="mountList(1000)">Показать 1000 пунктов</button>
                <button (click)="mountList(5000)">Показать 5000 пунктов</button>
                <button (click)="items.set([])">Удалить список</button>
                <output aria-label="Количество пунктов">{{ items().length }}</output>
                @if (items().length) {
                    @switch (kind()) {
                        @default {
                            <ui-command>
                                <ui-command-input placeholder="Поиск Command" />
                                <ui-command-list class="verification-list">
                                    @for (item of items(); track item) {
                                        @if (
                                            kind() === 'command-separated' &&
                                            $index > 0 &&
                                            $index % 10 === 0
                                        ) {
                                            <ui-command-separator />
                                        }
                                        <ui-command-item [value]="item">{{ item }}</ui-command-item>
                                    }
                                </ui-command-list>
                            </ui-command>
                        }
                        @case ('combobox') {
                            <ui-combobox>
                                <ui-combobox-input aria-label="Поиск Combobox" />
                                <ui-combobox-content>
                                    <ui-combobox-list class="verification-list">
                                        @for (item of items(); track item) {
                                            <ui-combobox-item [value]="item" [label]="item">
                                                {{ item }}
                                            </ui-combobox-item>
                                        }
                                    </ui-combobox-list>
                                </ui-combobox-content>
                            </ui-combobox>
                        }
                        @case ('select') {
                            <ui-select>
                                <ui-select-trigger aria-label="Большой Select">
                                    Выбор
                                </ui-select-trigger>
                                <ui-select-content class="verification-list">
                                    @for (item of items(); track item) {
                                        <ui-select-item [value]="item">{{ item }}</ui-select-item>
                                    }
                                </ui-select-content>
                            </ui-select>
                        }
                    }
                }
            </section>
            <section>
                <button (click)="mountMessages()">Показать 1000 сообщений</button>
                <button (click)="prependMessages()">Добавить 100 старых сообщений</button>
                <button (click)="stream.set(stream() + ' Следующий фрагмент ответа.')">
                    Добавить фрагмент
                </button>
                <output aria-label="Количество сообщений">{{ messages().length }}</output>
                @if (messages().length) {
                    <ui-message-scroller-provider autoScroll>
                        <ui-message-scroller class="verification-messages">
                            <ui-message-scroller-viewport aria-label="История сообщений">
                                <ui-message-scroller-content>
                                    @for (message of messages(); track message) {
                                        <ui-message-scroller-item
                                            [messageId]="message"
                                            class="verification-message"
                                        >
                                            {{ message }}
                                        </ui-message-scroller-item>
                                    }
                                    <ui-message-scroller-item
                                        messageId="stream"
                                        class="verification-message"
                                    >
                                        {{ stream() }}
                                    </ui-message-scroller-item>
                                </ui-message-scroller-content>
                            </ui-message-scroller-viewport>
                        </ui-message-scroller>
                    </ui-message-scroller-provider>
                }
            </section>
            <section>
                <ui-dialog>
                    <button uiDialogTrigger>Нагрузочный диалог</button>
                    <ui-dialog-content [showCloseButton]="false">
                        <ui-dialog-title>Повторное открытие</ui-dialog-title>
                        <button uiDialogClose>Закрыть нагрузочный диалог</button>
                    </ui-dialog-content>
                </ui-dialog>
            </section>
            <section>
                <button (click)="effects.set('none')">Эффекты выключены</button>
                <button (click)="effects.set('blur')">Только blur</button>
                <button (click)="effects.set('will-change')">Только will-change</button>
                <div
                    class="verification-effects"
                    [attr.data-effects]="effects()"
                    aria-label="Контрольные эффекты"
                >
                    @for (row of effectRows; track row) {
                        <div [style.top.px]="row * 60"></div>
                    }
                </div>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformanceComponent {
    readonly kind = signal('command');
    readonly items = signal<readonly string[]>([]);
    readonly messages = signal<readonly string[]>([]);
    readonly stream = signal('Ответ');
    readonly effects = signal('none');
    readonly effectRows = [0, 1, 2, 3, 4];
    private prepended = 0;

    setKind(event: Event): void {
        const target = event.target;
        if (target instanceof HTMLSelectElement) {
            this.items.set([]);
            this.kind.set(target.value);
        }
    }

    mountList(count: number): void {
        this.items.set(Array.from({ length: count }, (_, index) => `Пункт ${index}`));
    }

    mountMessages(): void {
        this.messages.set(Array.from({ length: 1000 }, (_, index) => `Сообщение ${index}`));
    }

    prependMessages(): void {
        const oldest = this.prepended;
        this.prepended += 100;
        this.messages.update((messages) => [
            ...Array.from({ length: 100 }, (_, index) => `История ${oldest + index}`),
            ...messages,
        ]);
    }
}
