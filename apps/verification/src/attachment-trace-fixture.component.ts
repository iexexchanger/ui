import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import {
    UiAttachmentComponent,
    UiAttachmentGroupComponent,
    UiAttachmentPreviewComponent,
    UiAttachmentContentComponent,
    UiAttachmentTitleComponent,
    UiAttachmentDescriptionComponent,
    UiAttachmentActionsComponent,
    UiAttachmentActionDirective,
    UiAttachmentTriggerDirective,
} from '@ui/components/attachment';
import {
    UiTraceComponent,
    UiTraceStepComponent,
    UiTraceLineComponent,
    UiTraceTitleComponent,
    UiTraceDescriptionComponent,
    UiTraceMetaComponent,
    UiTraceActionsComponent,
    UiTraceTriggerDirective,
    UiTraceDetailsComponent,
} from '@ui/components/trace';

const PREVIEW_SOURCE =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#2563eb"/><path d="M12 24h24M24 12v24" stroke="white" stroke-width="4"/></svg>';

/**
 * Isolates file and step behavior for browser, SSR, and hydration tests. Stable IDs let tests
 * compare server and client nodes. The fixture uses only public APIs and makes no network
 * requests.
 */
@Component({
    selector: 'verification-attachment-trace',
    imports: [
        UiAttachmentComponent,
        UiAttachmentGroupComponent,
        UiAttachmentPreviewComponent,
        UiAttachmentContentComponent,
        UiAttachmentTitleComponent,
        UiAttachmentDescriptionComponent,
        UiAttachmentActionsComponent,
        UiAttachmentActionDirective,
        UiAttachmentTriggerDirective,
        UiTraceComponent,
        UiTraceStepComponent,
        UiTraceLineComponent,
        UiTraceTitleComponent,
        UiTraceDescriptionComponent,
        UiTraceMetaComponent,
        UiTraceActionsComponent,
        UiTraceTriggerDirective,
        UiTraceDetailsComponent,
    ],
    template: `
        <main
            id="attachment-trace-fixture"
            class="space-y-6 p-4"
            [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'"
            [attr.data-remove-requests]="removeRequests()"
            [attr.data-retry-requests]="retryRequests()"
        >
            <h1>Attachment и Trace</h1>
            <div class="flex flex-wrap gap-2">
                <button type="button" (click)="rtl.update(toggle)">Направление RTL</button>
                <button type="button" (click)="dark.update(toggle)">Тёмная тема</button>
                <button type="button" (click)="disabled.update(toggle)">Блокировка вложения</button>
                <button type="button" (click)="replacePreview()">Заменить Blob preview</button>
                <button type="button" (click)="showAttachment.update(toggle)">
                    Убрать или вернуть вложение
                </button>
                <button type="button" (click)="controlledOpen.update(toggle)">
                    Изменить controlled шаг
                </button>
                <button type="button" (click)="horizontal.update(toggle)">
                    Горизонтальный Trace
                </button>
            </div>
            <section
                id="attachment-trace-theme"
                class="space-y-6 rounded-lg bg-background p-4 text-foreground"
                [class.dark]="dark()"
                [attr.dir]="rtl() ? 'rtl' : 'ltr'"
            >
                <ui-attachment-group aria-label="Файлы задачи">
                    @if (showAttachment()) {
                        <article
                            uiAttachment
                            id="attachment-primary"
                            class="w-80"
                            state="uploading"
                            [progress]="42"
                            [disabled]="disabled()"
                            (removeRequested)="incrementRemove()"
                        >
                            <a
                                uiAttachmentTrigger
                                href="#attachment-opened"
                                aria-label="Открыть изображение"
                            ></a>
                            <ui-attachment-preview
                                id="attachment-blob-preview"
                                [file]="file()"
                                alt=""
                            />
                            <ui-attachment-content>
                                <span uiAttachmentTitle id="attachment-primary-title">
                                    Изображение проекта.svg
                                </span>
                                <span uiAttachmentDescription>SVG · 240 Б</span>
                            </ui-attachment-content>
                            <ui-attachment-actions>
                                <button
                                    uiAttachmentAction
                                    action="remove"
                                    aria-label="Удалить изображение"
                                >
                                    Удалить
                                </button>
                            </ui-attachment-actions>
                        </article>
                    }
                    <article
                        uiAttachment
                        id="attachment-error"
                        class="w-72"
                        state="error"
                        size="sm"
                        (retryRequested)="incrementRetry()"
                    >
                        <ui-attachment-content>
                            <span uiAttachmentTitle>Отчёт.pdf</span>
                            <span uiAttachmentDescription>Не удалось загрузить файл</span>
                        </ui-attachment-content>
                        <ui-attachment-actions>
                            <button uiAttachmentAction action="retry">Повторить загрузку</button>
                        </ui-attachment-actions>
                    </article>
                </ui-attachment-group>
                <ol
                    uiTrace
                    id="trace-primary"
                    aria-label="Подготовка отчёта"
                    [orientation]="horizontal() ? 'horizontal' : 'vertical'"
                >
                    <li uiTraceStep id="trace-uncontrolled" status="success" defaultOpen>
                        <ui-trace-line>
                            <button uiTraceTrigger id="trace-uncontrolled-trigger">
                                <span uiTraceTitle>Данные проверены</span>
                            </button>
                            <time uiTraceMeta>120 мс</time>
                        </ui-trace-line>
                        <p uiTraceDescription>Проверено 24 записи</p>
                        <ui-trace-details id="trace-stable-details">
                            <input
                                id="trace-detail-input"
                                aria-label="Комментарий к проверке"
                                value="Сохраняется при закрытии"
                            />
                        </ui-trace-details>
                    </li>
                    <li
                        uiTraceStep
                        id="trace-controlled"
                        status="running"
                        [(open)]="controlledOpen"
                    >
                        <ui-trace-line>
                            <button uiTraceTrigger id="trace-controlled-trigger">
                                <span uiTraceTitle>Подготовка файла</span>
                            </button>
                            <span uiTraceMeta>Выполняется</span>
                        </ui-trace-line>
                        <p uiTraceDescription>Детали контролирует приложение</p>
                        <ui-trace-details id="trace-controlled-details">
                            <p>Шаг выполняется без сетевого провайдера.</p>
                        </ui-trace-details>
                    </li>
                    <li uiTraceStep id="trace-pending" status="pending">
                        <ui-trace-line><span uiTraceTitle>Публикация</span></ui-trace-line>
                        <p uiTraceDescription>Ожидает завершения подготовки</p>
                        <ui-trace-actions>
                            <button type="button">Действие приложения</button>
                        </ui-trace-actions>
                    </li>
                    <li uiTraceStep id="trace-auto-id" status="skipped">
                        <button uiTraceTrigger>Стабильный сгенерированный id</button>
                        <ui-trace-details>
                            <p>Идентификатор совпадает при hydration.</p>
                        </ui-trace-details>
                    </li>
                </ol>
                <span id="attachment-opened">Цель ссылки файла</span>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttachmentTraceFixtureComponent {
    protected readonly hydrated = signal(false);
    protected readonly rtl = signal(false);
    protected readonly dark = signal(false);
    protected readonly disabled = signal(false);
    protected readonly showAttachment = signal(true);
    protected readonly controlledOpen = signal(false);
    protected readonly horizontal = signal(false);
    protected readonly removeRequests = signal(0);
    protected readonly retryRequests = signal(0);
    protected readonly file = signal<Blob | null>(
        new Blob([PREVIEW_SOURCE], { type: 'image/svg+xml' }),
    );

    /**
     * Marks the first browser render without changing the initial server markup.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }

    /**
     * Toggles a display option through the fixture button.
     * @param current The current toggle value.
     * @returns The inverse of the current value.
     */
    protected readonly toggle = (current: boolean): boolean => !current;

    /**
     * Replaces the Blob so the test can observe when the previous object URL is revoked.
     */
    protected replacePreview(): void {
        this.file.set(new Blob([PREVIEW_SOURCE], { type: 'image/svg+xml' }));
    }

    /**
     * Records the removal request and leaves file ownership with the external model.
     */
    protected incrementRemove(): void {
        this.removeRequests.update((value) => value + 1);
    }

    /**
     * Records a retry without sending a request or changing the status.
     */
    protected incrementRetry(): void {
        this.retryRequests.update((value) => value + 1);
    }
}
