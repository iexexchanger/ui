import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiFilePickerDirective } from '@ui/components/file-picker';

/**
 * Review a single CSV file before handing it to the application. A filename is only a hint.
 * The receiving application validates the actual content and size before processing it.
 */
@Component({
    selector: 'iex-file-import',
    imports: [UiFilePickerDirective, UiButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <section class="grid min-w-0 gap-3" [attr.aria-busy]="pending()">
            <input #picker type="file" hidden accept=".csv" [disabled]="pending()" />
            <div
                [uiFilePicker]="picker"
                [disabled]="pending()"
                (filesSelected)="select($event)"
                class="cursor-pointer rounded-lg border border-dashed border-input p-5 text-center focus-visible:outline-2 focus-visible:outline-ring data-dragging:border-primary data-dragging:bg-accent"
                i18n
            >
                Choose, drop or paste one CSV file.
            </div>
            @if (rejected()) {
                <p role="alert" class="text-sm text-destructive" i18n>
                    Select one nonempty file with a .csv extension.
                </p>
            }
            @if (file(); as selected) {
                <p role="status" class="text-sm wrap-anywhere">{{ selected.name }}</p>
                @if (problem() && !pending()) {
                    <p role="alert" class="text-sm text-destructive">{{ problem() }}</p>
                }
                <div class="flex flex-wrap gap-2">
                    <button
                        uiButton
                        type="button"
                        [disabled]="pending()"
                        (click)="confirmed.emit(selected)"
                        i18n
                    >
                        Import file
                    </button>
                    <button
                        uiButton
                        type="button"
                        variant="outline"
                        [disabled]="pending()"
                        (click)="file.set(null)"
                        i18n
                    >
                        Remove file
                    </button>
                </div>
            }
        </section>
    `,
})
export class FileImportComponent {
    /**
     * Block new selections and repeated submissions during an import.
     */
    readonly pending = input(false);
    /**
     * Optional import error. Clear it on the next attempt.
     */
    readonly problem = input<string | null>(null);
    /**
     * Emit the reviewed file only after an explicit confirmation.
     */
    readonly confirmed = output<File>();

    protected readonly file = signal<File | null>(null);
    protected readonly rejected = signal(false);

    /**
     * Drops and pasted files bypass the native accept filter. Reject the entire selection
     * when ambiguous and remove the previous file to prevent accidental resubmission.
     */
    protected select(files: readonly File[]): void {
        const candidate = files[0];
        if (files.length !== 1 || !candidate?.size || !/\.csv$/i.test(candidate.name)) {
            this.file.set(null);
            this.rejected.set(true);
            return;
        }
        this.rejected.set(false);
        this.file.set(candidate);
    }
}
