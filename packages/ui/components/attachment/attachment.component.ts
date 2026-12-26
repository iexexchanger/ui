import { injectUiText, uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
    output,
} from '@angular/core';
import { cn } from '../../utils';
import type {
    UiAttachmentOrientation,
    UiAttachmentSize,
    UiAttachmentState,
} from './attachment.types';

const SIZE_CLASSES: Readonly<Record<UiAttachmentSize, string>> = {
    default: '[--ui-attachment-media-size:3rem]',
    sm: 'gap-2 p-2 [--ui-attachment-media-size:2.5rem]',
    xs: 'gap-1.5 p-1.5 text-xs [--ui-attachment-media-size:2rem]',
};

/**
 * Displays a file, its progress, and available actions. The application owns the file's state and
 * lifetime. Native article and list elements keep their semantics, and busy state remains
 * perceivable without color.
 */
@Component({
    selector: 'ui-attachment, [uiAttachment]',
    template: `
        <span class="sr-only" data-slot="attachment-status">{{ stateLabel() }}</span>
        <ng-content />
        @if (busy()) {
            <div
                data-slot="attachment-progress"
                role="progressbar"
                class="h-1 w-full overflow-hidden rounded-full bg-muted"
                [attr.aria-label]="localizedProgressLabel()"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-valuenow]="normalizedProgress()"
            >
                <div
                    class="h-full bg-primary motion-safe:transition-[width]"
                    [style.width.%]="normalizedProgress() ?? 100"
                ></div>
            </div>
        }
    `,
    host: {
        'data-slot': 'attachment',
        '[attr.data-state]': 'state()',
        '[attr.data-size]': 'size()',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-disabled]': 'disabled() ? "" : null',
        '[attr.aria-busy]': 'busy() ? "true" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentComponent {
    private readonly translateUi = injectUiText();
    /** Reflects only the file state accepted by the application. */
    readonly state = input<UiAttachmentState>('done');
    /** Progress from 0 to 100 percent. Null and nonnumeric values indicate indeterminate progress. */
    readonly progress = input<number | null>(null);
    /** Blocks nested actions without changing or removing the file. */
    readonly disabled = input(false, { transform: booleanAttribute });
    /** Matches spacing and media dimensions to the card density. */
    readonly size = input<UiAttachmentSize>('default');
    /** Chooses a horizontal or vertical layout. */
    readonly orientation = input<UiAttachmentOrientation>('horizontal');
    /** Additional classes preserve the semantic state tokens. */
    readonly className = input('', { alias: 'class' });
    /** Accessible name for the progress indicator. The caller can include the file name. */
    readonly progressLabel = input($localize`:@@ui.attachment.progress:Прогресс файла`);
    protected readonly localizedProgressLabel = uiLabel(this.progressLabel, 'ui.attachment.progress', 'File progress');
    /** Requests removal and leaves DOM updates to the application. */
    readonly removeRequested = output<MouseEvent>();
    /** Requests a retry without starting a network operation. */
    readonly retryRequested = output<MouseEvent>();
    protected readonly stateLabel = computed(() => {
        switch (this.state()) {
            case 'idle':
                return this.translateUi('ui.attachment.idle', $localize`:@@ui.attachment.idle:Файл ожидает загрузки`, 'Waiting for upload');
            case 'uploading':
                return this.translateUi('ui.attachment.uploading', $localize`:@@ui.attachment.uploading:Файл загружается`, 'Uploading file');
            case 'processing':
                return this.translateUi('ui.attachment.processing', $localize`:@@ui.attachment.processing:Файл обрабатывается`, 'Processing file');
            case 'error':
                return this.translateUi('ui.attachment.error', $localize`:@@ui.attachment.error:Ошибка файла`, 'File error');
            case 'done':
                return this.translateUi('ui.attachment.done', $localize`:@@ui.attachment.done:Файл готов`, 'File ready');
        }
    });
    readonly busy = computed(() => this.state() === 'uploading' || this.state() === 'processing');
    readonly normalizedProgress = computed<number | null>(() => {
        const value = this.progress();
        return value !== null && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;
    });
    protected readonly hostClass = computed(() =>
        cn(
            'group/attachment relative isolate flex max-w-full min-w-0 flex-wrap gap-3 rounded-lg border border-border bg-card p-3 text-card-foreground',
            this.orientation() === 'horizontal' ? 'items-center' : 'flex-col items-stretch',
            SIZE_CLASSES[this.size()],
            this.state() === 'idle' && 'border-dashed',
            this.state() === 'error' && 'border-destructive/50',
            this.className(),
        ),
    );
}
