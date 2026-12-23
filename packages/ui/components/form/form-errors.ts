import { computed, signal } from '@angular/core';

/**
 * Routes a server path to a specific control. Paths can include stable collection keys.
 * For controls inside lazy steps, reveal the step when the summary requests focus.
 */
export interface UiFormTarget<Path extends string = string> {
    readonly path: Path;
    readonly id: string;
    readonly label: string;
}

/**
 * A null target represents a form-wide error. A targeted message is also suitable for binding
 * to the error input of the matching ui-form-field.
 */
export interface UiFormIssue<Path extends string = string> {
    readonly target: UiFormTarget<Path> | null;
    readonly message: string;
}

/**
 * Holds the results for one form. Begin a new revision before each submission and invalidate
 * it on every edit, including programmatic changes. Unknown paths remain visible in the summary.
 * @typeParam Path Accepted server paths for this form.
 */
export class UiFormErrors<Path extends string> {
    private readonly targets = new Map<string, UiFormTarget<Path>>();
    private readonly current = signal(0);
    private readonly messages = signal<readonly UiFormIssue<Path>[]>([]);
    private readonly attempted = signal(false);

    readonly revision = this.current.asReadonly();
    readonly submitted = this.attempted.asReadonly();
    readonly issues = this.messages.asReadonly();
    private readonly fields = computed(() => {
        const errors = new Map<Path, string>();
        for (const { target, message } of this.messages()) {
            if (target && !errors.has(target.path)) errors.set(target.path, message);
        }
        return errors;
    });

    /**
     * Indexes stable DOM ids separately from server paths so external data never selects a node.
     * @throws If two controls share a path or a focus target.
     */
    constructor(targets: readonly UiFormTarget<Path>[]) {
        const ids = new Set<string>();
        for (const target of targets) {
            if (!target.path || !target.id || this.targets.has(target.path) || ids.has(target.id)) {
                throw new Error('Each field needs a unique path and control ID.');
            }
            this.targets.set(target.path, target);
            ids.add(target.id);
        }
    }

    /**
     * Clears earlier messages and returns the revision to capture before starting the request.
     */
    begin(): number {
        this.reset();
        this.attempted.set(true);
        return this.current();
    }

    /**
     * Accepts decoded error descriptors only for the current submission. Multiple messages for
     * one path stay in the summary while the field displays the first.
     * @returns False when a newer submission, reset or correction superseded this request.
     */
    accept(revision: number, errors: readonly { path?: string; message: string }[]): boolean {
        if (!this.attempted() || revision !== this.current()) return false;
        const issues: UiFormIssue<Path>[] = [];
        for (const error of errors) {
            const message = error.message.trim();
            if (message)
                issues.push({ target: this.targets.get(error.path ?? '') ?? null, message });
        }
        this.messages.set(issues);
        return true;
    }

    /**
     * Supplies an explicit server message to the form bridge.
     */
    error(path: Path): string | null {
        return this.fields().get(path) ?? null;
    }

    /**
     * Invalidates a pending response and clears form-wide errors plus the corrected field only.
     */
    edit(path: Path): void {
        this.current.update((value) => value + 1);
        this.messages.update((items) =>
            items.filter(({ target }) => target && target.path !== path),
        );
    }

    /**
     * Cancels all outstanding messages and returns to pre-submission visibility.
     */
    reset(): void {
        this.current.update((value) => value + 1);
        this.messages.set([]);
        this.attempted.set(false);
    }
}
