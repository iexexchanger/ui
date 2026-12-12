import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiFilePickerDirective } from '@ui/components/file-picker';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Accepts local text files, explains rejections, and lets users remove individual files. The
 * page owns the list and decides which files to accept.
 */
@Component({
    selector: 'iex-file-picker-detailed-examples',
    imports: [ExampleCardComponent, UiButtonComponent, UiFilePickerDirective],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="File Picker"
            description="Choose, drop or paste text files. Files stay on this device."
            packageName="@ui/components/file-picker"
        >
            <div class="w-full space-y-3">
                <input #fileInput type="file" hidden multiple accept=".txt" />
                <div
                    [uiFilePicker]="fileInput"
                    (filesSelected)="addFiles($event)"
                    class="cursor-pointer rounded-lg border border-dashed border-input p-5 text-center focus-visible:outline-2 focus-visible:outline-ring data-dragging:border-primary data-dragging:bg-accent"
                >
                    Choose .txt files, drop them here, or paste copied files.
                </div>
                @if (files().length) {
                    <ul class="space-y-1" aria-label="Selected files">
                        @for (file of files(); track file) {
                            <li class="flex items-center justify-between gap-3">
                                <span class="min-w-0 break-all">{{ file.name }}</span>
                                <button
                                    type="button"
                                    uiButton
                                    size="sm"
                                    variant="outline"
                                    [attr.aria-label]="'Remove ' + file.name"
                                    (click)="removeFile(file)"
                                >
                                    Remove
                                </button>
                            </li>
                        }
                    </ul>
                }
                <p role="status" class="text-sm text-muted-foreground">{{ message() }}</p>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilePickerDetailedExamplesComponent {
    protected readonly files = signal<readonly File[]>([]);
    protected readonly message = signal('');

    /**
     * Adds text files from the current action and reports rejected filenames. The native accept
     * attribute guides the picker, while drops and pastes can supply any format.
     *
     * @param incoming Files from one selection, drop, or paste.
     */
    protected addFiles(incoming: readonly File[]): void {
        const accepted: File[] = [];
        const rejected: string[] = [];
        for (const file of incoming) {
            if (file.name.toLowerCase().endsWith('.txt')) {
                accepted.push(file);
            } else {
                rejected.push(file.name);
            }
        }
        this.files.update((current) => [...new Set([...current, ...accepted])]);
        this.message.set(
            rejected.length
                ? `Only .txt files are accepted. Skipped ${rejected.join(', ')}.`
                : `${this.files().length} selected.`,
        );
    }

    /**
     * Removes one file by identity even when other entries share its name.
     *
     * @param removed File instance shown in the selected row.
     */
    protected removeFile(removed: File): void {
        this.files.update((current) => current.filter((file) => file !== removed));
        this.message.set(`Removed ${removed.name}. ${this.files().length} selected.`);
    }
}
