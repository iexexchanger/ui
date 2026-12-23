import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    Directive,
    ElementRef,
    Injector,
    TemplateRef,
    afterNextRender,
    contentChild,
    inject,
    input,
    model,
    viewChild,
    viewChildren,
} from '@angular/core';
import type { AfterRenderRef } from '@angular/core';

/**
 * Per-row data supplied to the editable template. Keys remain stable across moves.
 */
export interface UiRepeatRow<T> {
    readonly key: string;
    readonly value: T;
}

/**
 * Names for visible buttons and the accessible group legend. Translate these in the host.
 */
export interface UiRepeatLabels {
    readonly item: string;
    readonly add: string;
    readonly duplicate: string;
    readonly remove: string;
    readonly up: string;
    readonly down: string;
}

/**
 * Connects a typed row collection to its template without coupling field schemas to the library.
 */
@Directive({ selector: 'ng-template[uiRepeatRow]' })
export class UiRepeatRowDirective<T> {
    /**
     * The same row collection passed to the repeater, used to infer the template type.
     */
    readonly uiRepeatRow = input.required<readonly UiRepeatRow<T>[]>();
    readonly template = inject<TemplateRef<{ $implicit: T; key: string }>>(TemplateRef);

    /**
     * Describes the context constructed by the repeater for strict template checking.
     */
    static ngTemplateContextGuard<T>(
        _directive: UiRepeatRowDirective<T>,
        _context: unknown,
    ): _context is { $implicit: T; key: string } {
        return true;
    }
}

/**
 * Repeats independent groups with accessible reorder buttons. The application creates fresh keys
 * and decides how to clone a row, including form-specific validation state.
 */
@Component({
    selector: 'ui-form-repeat',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [NgTemplateOutlet],
    host: { 'data-slot': 'form-repeat', class: 'grid min-w-0 gap-3' },
    template: `
        @for (row of rows(); track row.key; let i = $index) {
            <fieldset #group class="grid min-w-0 gap-2 rounded-md border p-3" tabindex="-1">
                <legend>{{ labels().item }} {{ i + 1 }}</legend>
                <ng-container
                    [ngTemplateOutlet]="rowTemplate().template"
                    [ngTemplateOutletContext]="{ $implicit: row.value, key: row.key }"
                />
                <div class="flex flex-wrap gap-3 text-sm">
                    <button type="button" [disabled]="$first" (click)="move(i, -1)">
                        {{ labels().up }}
                    </button>
                    <button type="button" [disabled]="$last" (click)="move(i, 1)">
                        {{ labels().down }}
                    </button>
                    <button type="button" (click)="insert(i + 1, row.value)">
                        {{ labels().duplicate }}
                    </button>
                    <button type="button" (click)="remove(i)">{{ labels().remove }}</button>
                </div>
            </fieldset>
        }
        <button
            #add
            class="justify-self-start text-sm font-medium"
            type="button"
            (click)="insert(rows().length)"
        >
            {{ labels().add }}
        </button>
    `,
})
export class UiFormRepeatComponent<T> {
    private readonly injector = inject(Injector);
    private readonly document = inject(DOCUMENT);
    private readonly groups = viewChildren<ElementRef<HTMLFieldSetElement>>('group');
    private readonly addButton = viewChild.required<ElementRef<HTMLButtonElement>>('add');
    private focusRequest?: AfterRenderRef;
    protected readonly rowTemplate =
        contentChild.required<UiRepeatRowDirective<T>>(UiRepeatRowDirective);

    /**
     * Immutable row list with unique keys. Updated once per successful action.
     */
    readonly rows = model.required<readonly UiRepeatRow<T>[]>();
    /**
     * Create a new row or clone the supplied value with a unique key.
     */
    readonly create = input.required<(source?: T) => UiRepeatRow<T>>();
    /**
     * Localized action names and group title.
     */
    readonly labels = input.required<UiRepeatLabels>();

    /**
     * Adds or duplicates a group without touching any existing row.
     * @throws If the factory would reuse a key.
     */
    protected insert(index: number, source?: T): void {
        const next = this.create()(source);
        if (!next.key || this.rows().some((row) => row.key === next.key)) {
            throw new Error('A repeated group needs a unique nonempty key.');
        }
        this.rows.update((rows) => [...rows.slice(0, index), next, ...rows.slice(index)]);
        this.focus(index);
    }

    /**
     * Keeps the same row object and embedded view. Restores a text selection if moving the
     * focused row caused the browser to blur it.
     */
    protected move(index: number, delta: -1 | 1): void {
        const destination = index + delta;
        const rows = [...this.rows()];
        if (!rows[index] || !rows[destination]) return;
        const active = this.document.activeElement;
        const field =
            active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement
                ? active
                : null;
        const start = field?.selectionStart;
        const end = field?.selectionEnd;
        [rows[index], rows[destination]] = [rows[destination], rows[index]];
        this.rows.set(rows);
        this.focusRequest?.destroy();
        this.focusRequest = afterNextRender(
            () => {
                const group = this.groups()[destination]?.nativeElement;
                if (!group) return;
                if (
                    active instanceof HTMLElement &&
                    group.contains(active) &&
                    !active.matches(':disabled')
                ) {
                    active.focus();
                    if (field && start != null && end != null) field.setSelectionRange(start, end);
                } else {
                    group.focus();
                }
            },
            { injector: this.injector },
        );
    }

    /**
     * Chooses the following group, the previous one or the add button when no groups remain.
     */
    protected remove(index: number): void {
        this.rows.update((rows) => [...rows.slice(0, index), ...rows.slice(index + 1)]);
        this.focus(Math.min(index, this.rows().length - 1));
    }

    /**
     * Waits for the new keyed view before transferring focus.
     */
    private focus(index: number): void {
        this.focusRequest?.destroy();
        this.focusRequest = afterNextRender(
            () => {
                const group = this.groups()[index]?.nativeElement;
                (group ?? this.addButton().nativeElement).focus();
            },
            { injector: this.injector },
        );
    }
}
