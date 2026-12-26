import {
    ApplicationRef,
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { UiDialogComponent, UiDialogService } from '@ui/components/dialog';
import { provideUi } from '@ui/components/drawer';
import { UiUnsavedChangesDirective, UiChanges, trackUiForm } from '@ui/core/behavior';
import { deferred } from '../../../../tests/helpers/deferred';

/**
 * Keep the content independent of the external form to exercise an actual service portal.
 */
@Component({ template: '<button>Save</button>', changeDetection: ChangeDetectionStrategy.OnPush })
class TestEditor {}

/**
 * The browser commits an existing text edit when a prompt takes focus.
 * A later input event belongs to another revision.
 */
@Component({
    imports: [UiUnsavedChangesDirective],
    template: '<input [uiUnsavedChanges]="true" />',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class ProtectedControl {}

describe('Edit lifetimes', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('keeps a pending decision on blur but invalidates it on further input', async () => {
        TestBed.configureTestingModule({
            providers: provideUi({ forms: { confirm: () => 'discard' } }),
        });
        const fixture = TestBed.createComponent(ProtectedControl);
        await fixture.whenStable();
        const element = fixture.debugElement.children[0];
        const field: HTMLInputElement = element.nativeElement;
        const changes = element.injector.get(UiChanges);
        field.value = 'Draft';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        const pending = changes.canLeave();
        field.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(await pending).toBe(true);
        const next = changes.canLeave();
        field.value = 'Another draft';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(await next).toBe(false);
    });

    it('rechecks a previously pristine Angular control at service dismissal', async () => {
        const control = new FormControl('A');
        const confirm = vi.fn(() => 'cancel' as const);
        TestBed.configureTestingModule({ providers: provideUi({ forms: { confirm } }) });
        const ref = TestBed.inject(UiDialogService).open(TestEditor, {
            unsavedChanges: () => control.dirty,
            ariaLabel: 'Editor',
        });
        await TestBed.inject(ApplicationRef).whenStable();
        control.markAsDirty();
        ref.close();
        await TestBed.inject(ApplicationRef).whenStable();
        expect(confirm).toHaveBeenCalledOnce();
        expect(ref.isClosed()).toBe(false);
        ref.dispose();
    });

    it('ignores a save that finishes after the next edit to a dirty panel', async () => {
        const version = signal(1);
        TestBed.configureTestingModule({
            providers: provideUi({ forms: { confirm: () => 'save' } }),
        });
        const fixture = TestBed.createComponent(UiDialogComponent);
        fixture.componentRef.setInput('defaultOpen', true);
        fixture.componentRef.setInput('unsavedChanges', true);
        fixture.componentRef.setInput('editRevision', version());
        fixture.componentRef.setInput('saveChanges', async () => {
            version.update((n) => n + 1);
            fixture.componentRef.setInput('editRevision', version());
            return true;
        });
        await fixture.whenStable();
        const changes = fixture.debugElement.injector.get(UiChanges);
        expect(await changes.canLeave()).toBe(false);
        await fixture.whenStable();
        expect(fixture.componentInstance.isOpen()).toBe(true);
    });

    it('lets the next revision ask again while the canceled save ignores its signal', async () => {
        const pending = deferred<boolean>();
        const started = deferred<AbortSignal>();
        const confirm = vi.fn().mockReturnValueOnce('save').mockReturnValue('discard');
        TestBed.configureTestingModule({
            providers: [UiChanges, ...provideUi({ forms: { confirm } })],
        });
        const changes = TestBed.inject(UiChanges);
        const save = vi.fn((signal: AbortSignal): Promise<boolean> => {
            started.resolve(signal);
            return pending.promise;
        });
        changes.register({ dirty: () => true, save: () => save }, TestBed.inject(DestroyRef));
        const first = changes.canLeave();
        const signal = await started.promise;
        changes.edited();
        expect(signal.aborted).toBe(true);
        const second = changes.canLeave();
        expect(second).not.toBe(first);
        expect(await first).toBe(false);
        expect(await second).toBe(true);
        pending.resolve(true);
        expect(save).toHaveBeenCalledOnce();
        expect(changes.issue()).toBeNull();
    });

    it('refuses an outdated save even if it incorrectly marks a newer revision clean', async () => {
        const control = new FormControl('one');
        TestBed.configureTestingModule({
            providers: [UiChanges, ...provideUi({ forms: { confirm: () => 'save' } })],
        });
        const changes = TestBed.inject(UiChanges);
        const watch = TestBed.runInInjectionContext(() => trackUiForm(control));
        const save = vi.fn((): boolean => {
            control.setValue('two');
            control.markAsPristine();
            return true;
        });
        changes.register(
            { dirty: watch.unsavedChanges, revision: watch.editRevision, save: () => save },
            TestBed.inject(DestroyRef),
        );
        control.markAsDirty();
        expect(await changes.canLeave()).toBe(false);
        expect(save).toHaveBeenCalledOnce();
    });

    it('falls back to a local issue if the notification service is unavailable', async () => {
        const notify = vi.fn((): never => {
            throw new Error('Notification unavailable');
        });
        TestBed.configureTestingModule({
            providers: [
                UiChanges,
                ...provideUi({
                    forms: { confirm: () => 'save' },
                    errors: {
                        map: () => ({ target: 'notification', message: 'Save failed' }),
                        notify,
                    },
                }),
            ],
        });
        const changes = TestBed.inject(UiChanges);
        const save = vi.fn(() => false);
        changes.register({ dirty: () => true, save: () => save }, TestBed.inject(DestroyRef));
        expect(await changes.canLeave()).toBe(false);
        expect(notify).toHaveBeenCalledOnce();
        expect(changes.issue()?.message).toBe('Save failed');
    });

    it('keeps the editor open if application error reporting throws', async () => {
        const onError = vi.fn(() => {
            throw new Error('Reporter failed');
        });
        TestBed.configureTestingModule({
            providers: [UiChanges, ...provideUi({ forms: { confirm: () => 'save', onError } })],
        });
        const changes = TestBed.inject(UiChanges);
        const save = vi.fn(() => false);
        changes.register({ dirty: () => true, save: () => save }, TestBed.inject(DestroyRef));
        expect(await changes.canLeave()).toBe(false);
        expect(onError).toHaveBeenCalledOnce();
        expect(changes.issue()?.target).toBe('form');
        expect(changes.issue()?.message).not.toContain('Reporter failed');
    });

    it('tracks A to B to A and removes the unload warning on reset', async () => {
        const control = new FormControl('A');
        TestBed.configureTestingModule({
            providers: [UiChanges, ...provideUi({ forms: { confirm: () => 'save' } })],
        });
        const changes = TestBed.inject(UiChanges);
        const watch = TestBed.runInInjectionContext(() => trackUiForm(control));
        const save = vi.fn(() => {
            control.setValue('B');
            control.setValue('A');
            return true;
        });
        changes.register(
            { dirty: watch.unsavedChanges, revision: watch.editRevision, save: () => save },
            TestBed.inject(DestroyRef),
        );
        control.markAsDirty();
        TestBed.tick();
        expect(changes.dirty()).toBe(true);
        expect(await changes.canLeave()).toBe(false);
        expect(save).toHaveBeenCalledOnce();
        control.reset();
        TestBed.tick();
        expect(changes.dirty()).toBe(false);
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });
});
