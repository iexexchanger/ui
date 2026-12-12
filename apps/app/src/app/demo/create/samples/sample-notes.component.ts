import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterNextRender,
    inject,
    input,
    linkedSignal,
    signal,
    viewChild,
} from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiTextareaDirective } from '@ui/components/textarea';
import type { CreateDesign } from '../create-design';
import { SampleIconComponent } from './sample-icon.component';

/**
 * A stable ID distinguishes identical notes and associates each row with its actions across
 * sorting and deletion.
 */
interface QuickNote {
    readonly id: number;
    readonly text: string;
}

/**
 * Stores notes within this preview instance. Editing a saved note preserves both its original
 * text and any new-note draft until the user confirms the edit.
 */
@Component({
    selector: 'iex-sample-notes',
    imports: [SampleIconComponent, UiButtonComponent, UiTextareaDirective],
    templateUrl: './sample-notes.component.html',
    styleUrl: './sample-notes.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SampleNotesComponent {
    readonly design = input.required<CreateDesign>();
    protected readonly limit = 140;
    protected readonly notes = signal<readonly QuickNote[]>([]);
    protected readonly mode = signal<'new' | 'saved' | QuickNote>('new');
    protected readonly draft = signal('');
    protected readonly revision = linkedSignal(() => {
        const mode = this.mode();
        return typeof mode === 'object' ? mode.text : '';
    });

    private readonly injector = inject(Injector);
    private readonly target = viewChild<unknown, ElementRef<HTMLElement>>('target', {
        read: ElementRef,
    });
    private nextId = 1;

    /**
     * Moves focus as the view changes so removing the active button does not return keyboard
     * users to the start of the page.
     * @param mode List, new draft, or existing note to edit.
     */
    protected open(mode: 'new' | 'saved' | QuickNote): void {
        this.mode.set(mode);
        afterNextRender(() => this.target()?.nativeElement.focus(), { injector: this.injector });
    }

    /**
     * Prepends a new note or replaces the selected one. Trims surrounding whitespace and
     * preserves internal line breaks.
     */
    protected save(): void {
        const mode = this.mode();
        const text = (mode === 'new' ? this.draft() : this.revision()).trim();
        if (mode === 'saved' || !text || text.length > this.limit) return;
        if (mode === 'new') {
            const note = { id: this.nextId++, text };
            this.notes.update((notes) => [note, ...notes]);
            this.draft.set('');
        } else {
            this.notes.update((notes) =>
                notes.map((note) => (note.id === mode.id ? { ...note, text } : note)),
            );
        }
        this.open('saved');
    }

    /**
     * Reopens the editor with the previous draft when the last note is deleted.
     * @param id ID of the note selected in the list.
     */
    protected remove(id: number): void {
        this.notes.update((notes) => notes.filter((note) => note.id !== id));
        this.open(this.notes().length ? 'saved' : 'new');
    }
}
