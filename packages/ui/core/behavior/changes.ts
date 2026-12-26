import {
    DestroyRef,
    Directive,
    Injectable,
    InjectionToken,
    afterRenderEffect,
    computed,
    inject,
    input,
    signal,
    type Provider,
    type Signal,
} from '@angular/core';
import type { AbstractControl } from '@angular/forms';
import { DOCUMENT } from '@angular/common';
import { injectUiText } from '../../utils/locale';
import { injectUiErrors } from './errors';
import { UI_HOST } from './host';

export type UiLeaveDecision = 'cancel' | 'discard' | 'save';
export type UiSaveChanges = (signal: AbortSignal) => boolean | Promise<boolean>;

/**
 * Only the availability of Save and the cancellation signal cross the confirmation boundary.
 * Applications keep ownership of values and persistence.
 */
export interface UiLeaveRequest {
    readonly canSave: boolean;
    readonly signal: AbortSignal;
}

/**
 * Defaults for unsaved edits and field validation. Explicit dirty flags work independently
 * of automatic registration by schema forms.
 */
export interface UiFormOptions {
    /**
     * Include dirty dynamic forms in the nearest change scope.
     * @defaultValue false
     */
    readonly protectUnsavedChanges?: boolean;
    /**
     * Focus the first invalid schema field after an unsuccessful submission.
     * @defaultValue true
     */
    readonly focusFirstError?: boolean;
    /**
     * Replace the built-in dialog. Rejecting or returning cancel keeps the editor open.
     * @defaultValue Native modal with localized buttons
     */
    readonly confirm?: (request: UiLeaveRequest) => UiLeaveDecision | Promise<UiLeaveDecision>;
    /**
     * Report an unsuccessful save or a failed confirmation to the owning application.
     * @defaultValue Keep the editor open
     */
    readonly onError?: (error: unknown) => void;
}

/**
 * Forms read only the closest policy. No DOM listeners are installed by the provider.
 */
export const UI_FORMS = new InjectionToken<UiFormOptions>('UI_FORMS', {
    providedIn: 'root',
    factory: () => ({}),
});

/**
 * Merge confirmation and validation preferences with the parent scope.
 * @example provideUiForms({ protectUnsavedChanges: true, focusFirstError: true })
 */
export function provideUiForms(options: UiFormOptions): Provider {
    return {
        provide: UI_FORMS,
        useFactory: (): UiFormOptions => ({
            ...inject(UI_FORMS, { skipSelf: true, optional: true }),
            ...options,
        }),
    };
}

/**
 * A live edit owned by one control or section. A changed revision invalidates approval
 * obtained for older values, including while a save request is in flight.
 */
interface Edit {
    readonly dirty: () => boolean;
    readonly save: () => UiSaveChanges | undefined;
    readonly revision?: () => unknown;
    readonly checkOnUnload?: boolean;
}

/**
 * The last check is kept alive until the actual close callback, across promise reactions.
 */
interface LeaveOperation {
    readonly controller: AbortController;
    readonly result: Promise<boolean>;
    current?: () => boolean;
}

/**
 * Protect one route, dialog or drawer. A nested scope contributes to its parent while it
 * is active. Duplicate requests share one decision and only the first close callback runs.
 */
@Injectable()
export class UiChanges {
    private readonly policy = inject(UI_FORMS);
    private readonly feedback = injectUiErrors();
    readonly issue = this.feedback.issue;
    private readonly owner = inject(DestroyRef);
    private readonly document = inject(DOCUMENT);
    private readonly host = inject(UI_HOST, { optional: true });
    private readonly text = injectUiText();
    private readonly entries = signal<readonly (Edit | UiChanges)[]>([]);
    private readonly active = signal<() => boolean>(() => true);
    private readonly parent = inject(UiChanges, { optional: true, skipSelf: true });
    private operation?: LeaveOperation | undefined;

    /**
     * Recheck nonreactive controls on every close. A save can clear the dirty flag
     * after another edit, so keep checking revisions for the original participants.
     *
     * @param approved Edits captured before the current confirmation, including any now clean.
     */
    private edits(approved?: ReadonlyMap<Edit, unknown>): readonly Edit[] {
        if (!this.active()()) return [];
        const pending: Edit[] = [];
        for (const entry of this.entries()) {
            if (entry instanceof UiChanges) pending.push(...entry.edits(approved));
            else if (entry.dirty() || approved?.has(entry)) pending.push(entry);
        }
        return pending;
    }

    /**
     * Read current pending work, tracking reactive registrations in a template or effect.
     */
    readonly dirty = computed(() => this.edits().length > 0);

    /**
     * A legacy service callback cannot notify us when the first edit happens. In that
     * case install the browser listener for the panel lifetime and check at dispatch.
     */
    private watchesCallback(): boolean {
        return (
            this.active()() &&
            this.entries().some((entry) =>
                entry instanceof UiChanges ? entry.watchesCallback() : entry.checkOnUnload,
            )
        );
    }

    /**
     * Invalidate pending decisions after a native edit, even if an existing boolean
     * binding stays true. Listen to input only. Taking focus to show the confirmation
     * can fire a delayed change event for the same text and cancel its own prompt.
     */
    edited(): void {
        this.cancel();
        this.parent?.edited();
    }

    /**
     * Register while dirty or monitoring a nonreactive service callback. The browser controls the
     * beforeunload prompt and may suppress it when there was no user interaction.
     */
    constructor() {
        this.parent?.attach(this, this.owner);
        this.owner.onDestroy(() => this.cancel());
        afterRenderEffect((cleanup) => {
            if (!this.active()()) this.cancel();
            if (this.parent || (!this.dirty() && !this.watchesCallback())) return;
            const view = this.document.defaultView;
            view?.addEventListener('beforeunload', this.warn);
            cleanup(() => view?.removeEventListener('beforeunload', this.warn));
        });
    }

    /**
     * Suspend checks for retained content after an external owner closes a panel.
     */
    bindVisibility(open: Signal<boolean>): void {
        this.active.set(open);
    }

    /**
     * Release the registration with the control, even when the route survives the form.
     */
    register(edit: Edit, owner: DestroyRef): void {
        this.attach(edit, owner);
    }

    /**
     * Keep nested editors in registration order so the parent can check each revision
     * before saving it, even when an earlier editor has already cleared its dirty flag.
     */
    private attach(edit: Edit | UiChanges, owner: DestroyRef): void {
        this.entries.update((items) => [...items, edit]);
        owner.onDestroy(() =>
            this.entries.update((items) => items.filter((item) => item !== edit)),
        );
    }

    /**
     * Return true during an asynchronous decision. A clean close remains synchronous.
     */
    defer(close: () => void): boolean {
        if (this.operation) return true;
        if (!this.edits().length) return false;
        const guard = this.start();
        void guard.result.then((approved) => {
            if (approved && guard.current?.() && !this.owner.destroyed && this.active()()) close();
        });
        return true;
    }

    /**
     * Ask once per outstanding edit set. Abort on destruction and reject stale approvals.
     */
    canLeave(): Promise<boolean> {
        if (this.operation) return this.operation.result;
        if (!this.edits().length) return Promise.resolve(true);
        return this.start().result;
    }

    /**
     * Share one decision until the edit changes. Release callers immediately on cancellation
     * even when a custom prompt or persistence callback ignores its abort signal.
     */
    private start(): LeaveOperation {
        this.feedback.clear();
        const controller = new AbortController();
        let abort: (() => void) | undefined;
        const canceled = new Promise<false>((resolve) => {
            abort = () => resolve(false);
            controller.signal.addEventListener('abort', abort, { once: true });
        });
        const result = Promise.race([this.decide(controller.signal), canceled])
            .then(
                (approved) =>
                    approved &&
                    !controller.signal.aborted &&
                    (this.operation?.current?.() ?? false),
            )
            .finally(() => {
                if (abort) controller.signal.removeEventListener('abort', abort);
                if (this.operation?.controller === controller) this.operation = undefined;
            });
        this.operation = { controller, result };
        return this.operation;
    }

    /**
     * Stop a pending prompt without granting permission to a subsequent open cycle.
     */
    private cancel(): void {
        if (this.issue()) this.feedback.clear();
        const operation = this.operation;
        this.operation = undefined;
        operation?.controller.abort();
    }

    /**
     * A failed save, thrown handler or canceled browser dialog must never dismiss the editor.
     */
    private async decide(signal: AbortSignal): Promise<boolean> {
        const approved = new Map(
            this.edits().map((edit) => [edit, { revision: edit.revision?.(), save: edit.save() }]),
        );
        const canSave = [...approved.values()].every((item) => item.save !== undefined);
        const request = { signal, canSave };
        /**
         * A successful save may mark its editor clean. New editors, replacement handlers
         * and changes to any remaining draft need another confirmation.
         */
        const current = (): boolean =>
            !signal.aborted &&
            this.edits(approved).every((edit) => {
                const previous = approved.get(edit);
                return (
                    previous !== undefined &&
                    previous.revision === edit.revision?.() &&
                    previous.save === edit.save()
                );
            });
        // Publish the pending operation before handing control to an application callback.
        // Keep the original revisions captured synchronously with the close request.
        await Promise.resolve();
        if (this.operation?.controller.signal === signal) this.operation.current = current;
        if (!current()) return false;
        try {
            const decision = this.policy.confirm
                ? await this.policy.confirm(request)
                : await (
                      await import('./leave-prompt')
                  ).askToLeave(this.document, this.text, request, this.host);
            if (!current()) return false;
            if (decision === 'discard') return true;
            if (decision !== 'save' || !canSave) return false;
            for (const [edit, { save }] of approved) {
                if (!this.edits().includes(edit)) continue;
                if (!save || !(await save(signal))) {
                    throw new Error('Unable to save changes.');
                }
                if (!current()) return false;
            }
            return true;
        } catch (error) {
            if (!signal.aborted) {
                try {
                    if (this.policy.onError) {
                        this.policy.onError(error);
                        return false;
                    }
                } catch {
                    // Report the original failure locally if the application sink is unavailable.
                }
                this.feedback.report(error, 'form');
            }
            return false;
        }
    }

    /**
     * Request the browser's own navigation warning without supplying custom message text.
     */
    private readonly warn = (event: BeforeUnloadEvent): void => {
        if (!this.edits().length) return;
        event.preventDefault();
        event.returnValue = true;
    };
}

/**
 * Connect an existing form or dirty signal to the closest route or panel. Without a parent
 * scope the directive still protects browser navigation and exposes its own canLeave check.
 */
@Directive({
    host: { '(input)': 'changes.edited()' },
    selector: '[uiUnsavedChanges]',
    providers: [UiChanges],
    exportAs: 'uiUnsavedChanges',
})
export class UiUnsavedChangesDirective {
    readonly changes = inject(UiChanges);
    /**
     * Set true while the editor has outstanding work.
     */
    readonly uiUnsavedChanges = input.required<boolean>();
    /**
     * Save must return true before dismissal. Omit to offer only discard and cancel.
     */
    readonly saveChanges = input<UiSaveChanges>();
    /**
     * Monotonic edit counter for changes made while a save is pending.
     */
    readonly editRevision = input<unknown>();

    /**
     * Register signal readers so a form reset immediately clears the dirty state.
     */
    constructor() {
        this.changes.register(
            { dirty: this.uiUnsavedChanges, save: this.saveChanges, revision: this.editRevision },
            inject(DestroyRef),
        );
    }
}

/**
 * Use in an Angular route's canDeactivate array. Provide UiChanges on the page component
 * and expose its injected instance as changes. No router dependency is needed by the UI.
 */
export function uiCanDeactivate(component: { readonly changes: UiChanges }): Promise<boolean> {
    return component.changes.canLeave();
}

/**
 * Reactive dirty state and an edit counter. Spread this object into a service dialog
 * configuration or bind its two signals to a panel or uiUnsavedChanges directive.
 */
export interface UiFormWatch {
    readonly unsavedChanges: Signal<boolean>;
    readonly editRevision: Signal<number>;
}

/**
 * Adapt a FormControl, FormGroup or NgForm.control without importing Angular Forms at
 * runtime into the base layer. Create once in the editor's injection context. Pristine
 * and status notifications refresh the flag without counting a successful save as input.
 * Silent writes need an explicit revision supplied by the host.
 */
export function trackUiForm(control: AbstractControl): UiFormWatch {
    const dirty = signal(control.dirty);
    const revision = signal(0);
    const subscription = control.events.subscribe((event) => {
        dirty.set(control.dirty);
        if ('value' in event) revision.update((n) => n + 1);
    });
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
    return { unsavedChanges: dirty.asReadonly(), editRevision: revision.asReadonly() };
}
