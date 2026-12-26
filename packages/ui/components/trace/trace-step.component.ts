import { injectUiText } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import type { OnInit } from '@angular/core';
import { cn, UiIdGenerator } from '../../utils';
import type { UiTraceStatus } from './trace.types';

/**
 * Distinguishes an omitted controlled `open` input from explicit Angular boolean attributes.
 * @param value External value. Both `null` and `undefined` restore internal state management.
 * @returns The accepted controlled state, or `null`.
 */
function optionalOpen(value: unknown): boolean | null {
    return value === null || value === undefined ? null : booleanAttribute(value);
}

/**
 * Tracks expansion and the links between native buttons and step details. With `open=null`, the
 * step manages its own state. An explicit `open` lets the owner respond to `openChange`
 * requests. Process status is independent of expansion and always has a text equivalent.
 */
@Component({
    selector: 'ui-trace-step, li[uiTraceStep]',
    exportAs: 'uiTraceStep',
    template: `
        <span
            aria-hidden="true"
            data-slot="trace-marker"
            class="relative mt-1 inline-flex size-2 shrink-0 rounded-full bg-current"
        ></span>
        <div class="min-w-0 flex-1">
            <span class="sr-only" data-slot="trace-status">{{ statusText() }}</span>
            <ng-content />
        </div>
    `,
    host: {
        'data-slot': 'trace-step',
        role: 'listitem',
        '[attr.data-status]': 'status()',
        '[attr.data-state]': 'isOpen() ? "open" : "closed"',
        '[attr.aria-busy]': 'status() === "running" ? "true" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceStepComponent implements OnInit {
    private readonly translateUi = injectUiText();
    private readonly internalOpen = signal(false);
    private readonly readDetailsId = signal<(() => string) | null>(null);
    private readonly triggers = new Set<HTMLButtonElement>();
    /** Stable panel ID independent of any previous caller override. */
    readonly defaultDetailsId = inject(UiIdGenerator).getId('ui-trace-details-');
    /** Describes current process status without initiating any actions. */
    readonly status = input<UiTraceStatus>('pending');
    /** With `null`, the step manages its own state. A boolean gives control to the application. */
    readonly open = input<boolean | null, unknown>(null, { transform: optionalOpen });
    /** Initial standalone expansion state, read once after input binding. */
    readonly defaultOpen = input(false, { transform: booleanAttribute });
    /** Blocks user requests while preserving programmatic control through `open`. */
    readonly disabled = input(false, { transform: booleanAttribute });
    /** Emits a request without modifying the controlled input. */
    readonly openChange = output<boolean>();
    /** Extends step styles while preserving the `listitem` role. */
    readonly className = input('', { alias: 'class' });
    readonly isOpen = computed(() => this.open() ?? this.internalOpen());
    readonly detailsId = computed(() => this.readDetailsId()?.() ?? this.defaultDetailsId);
    protected readonly hostClass = computed(() =>
        cn(
            'flex min-w-0 gap-2 text-sm text-muted-foreground',
            this.status() === 'error' && 'text-destructive',
            this.className(),
        ),
    );
    protected readonly statusText = computed(() => {
        switch (this.status()) {
            case 'pending':
                return this.translateUi('ui.trace.pending', $localize`:@@ui.trace.pending:Ожидает выполнения`, 'Pending');
            case 'running':
                return this.translateUi('ui.trace.running', $localize`:@@ui.trace.running:Выполняется`, 'Running');
            case 'success':
                return this.translateUi('ui.trace.success', $localize`:@@ui.trace.success:Выполнено`, 'Completed');
            case 'error':
                return this.translateUi('ui.trace.error', $localize`:@@ui.trace.error:Ошибка`, 'Error');
            case 'skipped':
                return this.translateUi('ui.trace.skipped', $localize`:@@ui.trace.skipped:Пропущено`, 'Skipped');
        }
    });

    /**
     * Applies the standalone initial value once Angular has bound the inputs.
     */
    ngOnInit(): void {
        this.internalOpen.set(this.defaultOpen());
    }

    /**
     * Requests a change in expansion only for an enabled action that has not been canceled.
     * @param event Original native click, already available to the owner's handler.
     */
    requestToggle(event: Event): void {
        if (event.defaultPrevented || this.disabled()) return;
        const next = !this.isOpen();
        if (this.open() === null) this.internalOpen.set(next);
        this.openChange.emit(next);
    }

    /**
     * Registers the current details ID and releases only its own registration.
     * @param readId Reactive getter for the caller's ID or a stable fallback.
     * @returns Cleanup callback that removes the association when the details are removed.
     */
    registerDetails(readId: () => string): () => void {
        this.readDetailsId.set(readId);
        return () => {
            if (this.readDetailsId() === readId) this.readDetailsId.set(null);
        };
    }

    /**
     * Registers a native button as a focus target when its details panel closes.
     * @param element Button for the current step.
     * @returns Cleanup callback that releases the removed button.
     */
    registerTrigger(element: HTMLButtonElement): () => void {
        this.triggers.add(element);
        return () => {
            this.triggers.delete(element);
        };
    }

    /**
     * Returns focus to an enabled button without disturbing focus outside this step.
     */
    focusTrigger(): void {
        for (const trigger of this.triggers) {
            if (trigger.isConnected && !trigger.disabled) {
                trigger.focus({ preventScroll: true });
                if (trigger.ownerDocument.activeElement === trigger) return;
            }
        }
    }
}
