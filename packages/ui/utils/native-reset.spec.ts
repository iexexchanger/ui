import {
    ApplicationRef,
    Component,
    ElementRef,
    PLATFORM_ID,
    afterRenderEffect,
    inject,
    signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiNativeResetScheduler } from '@ui/utils/native-reset';
import { observeDomListeners } from '../../../tools/testing/dom-resources';

/**
 * Use a real Angular lifecycle to check PendingTasks via whenStable and cancel deferred resets
 * when the owner is destroyed.
 */
@Component({ template: '' })
class NativeResetHost {
    readonly reset = new UiNativeResetScheduler();
}

/**
 * Switch form owners through the form attribute during the same turn as a reset on the previous
 * form. Count restores after rendering without manual change detection or scheduler internals.
 */
@Component({
    template: `
        <form id="helper-first-owner"></form>
        <form id="helper-next-owner"></form>
        <input [attr.form]="ownerId()" />
        <output>{{ resets() }}</output>
    `,
})
class NativeResetBoundOwnerHost {
    readonly ownerId = signal('helper-first-owner');
    readonly resets = signal(0);
    private readonly reset = new UiNativeResetScheduler();
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    /**
     * Connect after the input mounts. Resolve the current form inside the callback.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            cleanup(
                this.reset.bind(
                    () => this.element.querySelector<HTMLInputElement>('input')?.form,
                    () => this.resets.update((count) => count + 1),
                ),
            );
        });
    }
}

describe('UiNativeResetScheduler', () => {
    it('disposing of one binding preserves a pending reset on another form', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const firstForm = document.createElement('form');
        const secondForm = document.createElement('form');
        const restoreFirst = vi.fn();
        const restoreSecond = vi.fn();
        const scheduler = fixture.componentInstance.reset;
        const releaseFirst = scheduler.bind(() => firstForm, restoreFirst);
        scheduler.bind(() => secondForm, restoreSecond);

        firstForm.reset();
        secondForm.reset();
        releaseFirst();
        await fixture.whenStable();

        expect(restoreFirst).not.toHaveBeenCalled();
        expect(restoreSecond).toHaveBeenCalledOnce();
    });

    it('waits for a form owner bound in the same turn and ignores the previous form’s reset', async () => {
        const fixture = TestBed.createComponent(NativeResetBoundOwnerHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const original = root.querySelector<HTMLFormElement>('#helper-first-owner');
        const next = root.querySelector<HTMLFormElement>('#helper-next-owner');
        if (!original || !next) throw new Error('Forms for the owner change were not found.');

        original.reset();
        fixture.componentInstance.ownerId.set('helper-next-owner');
        await fixture.whenStable();
        expect(root.querySelector('output')?.textContent).toBe('0');
        next.reset();
        await fixture.whenStable();
        expect(root.querySelector('output')?.textContent).toBe('1');
    });

    it.each(['cancel', 'destroy'] as const)(
        'cancels the pending render hook through %s without leaking PendingTasks',
        async (action) => {
            const fixture = TestBed.createComponent(NativeResetHost);
            await fixture.whenStable();
            const application = TestBed.inject(ApplicationRef);
            const restore = vi.fn();
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            try {
                fixture.componentInstance.reset.schedule(new Event('reset'), restore);
                vi.runOnlyPendingTimers();
                expect(restore).not.toHaveBeenCalled();
                expect(fixture.isStable()).toBe(false);
                if (action === 'destroy') {
                    fixture.destroy();
                } else {
                    fixture.componentInstance.reset.cancelPending();
                }
                await vi.runAllTimersAsync();
                await application.whenStable();
                expect(restore).not.toHaveBeenCalled();
            } finally {
                fixture.destroy();
                vi.useRealTimers();
            }
        },
    );

    it('honors reset cancellation between the timer and the browser render hook', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const event = new Event('reset', { cancelable: true });
        const restore = vi.fn();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            fixture.componentInstance.reset.schedule(event, restore);
            vi.runOnlyPendingTimers();
            expect(restore).not.toHaveBeenCalled();
            event.preventDefault();
            await vi.runAllTimersAsync();
            await fixture.whenStable();
            expect(restore).not.toHaveBeenCalled();
        } finally {
            fixture.destroy();
            vi.useRealTimers();
        }
    });

    it('completes direct scheduling on the server without a browser render hook', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
        });
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const restore = vi.fn();
        fixture.componentInstance.reset.schedule(new Event('reset'), restore);
        await fixture.whenStable();
        expect(restore).toHaveBeenCalledOnce();
        expect(fixture.isStable()).toBe(true);
    });

    it('handles a connected form reset once with both document and local listeners', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const form = document.createElement('form');
        document.body.appendChild(form);
        const restore = vi.fn();
        const release = fixture.componentInstance.reset.bind(() => form, restore);
        try {
            form.reset();
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledOnce();
            form.reset();
            form.reset();
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledTimes(3);
        } finally {
            release();
            form.remove();
        }
    });

    it('handles the same Event again after the previous dispatch completes', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const form = document.createElement('form');
        document.body.appendChild(form);
        let value = 'first-change';
        const restore = vi.fn((): void => {
            value = 'initial';
        });
        const release = fixture.componentInstance.reset.bind(() => form, restore);
        const event = new Event('reset', { bubbles: true, cancelable: true });
        try {
            form.dispatchEvent(event);
            await fixture.whenStable();
            expect(value).toBe('initial');
            expect(restore).toHaveBeenCalledOnce();
            value = 'second-change';
            form.dispatchEvent(event);
            await fixture.whenStable();
            expect(value).toBe('initial');
            expect(restore).toHaveBeenCalledTimes(2);
        } finally {
            release();
            form.remove();
        }
    });

    it('clears the Event marker if a consumer blocks the local listener before detached redispatch', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const form = document.createElement('form');
        document.body.appendChild(form);
        /**
         * Block the local listener only on the first dispatch while connected.
         */
        const stopReset = (event: Event): void => event.stopImmediatePropagation();
        form.addEventListener('reset', stopReset, { once: true });
        const restore = vi.fn();
        const release = fixture.componentInstance.reset.bind(() => form, restore);
        const event = new Event('reset', { bubbles: true, cancelable: true });
        try {
            form.dispatchEvent(event);
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledOnce();
            form.remove();
            form.dispatchEvent(event);
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledTimes(2);
        } finally {
            release();
            form.removeEventListener('reset', stopReset);
            form.remove();
        }
    });

    it.each(['detached', 'shadow'] as const)(
        'preserves local reset handling on the original %s form',
        async (location) => {
            const fixture = TestBed.createComponent(NativeResetHost);
            await fixture.whenStable();
            const form = document.createElement('form');
            const host = document.createElement('div');
            if (location === 'shadow') {
                document.body.appendChild(host);
                host.attachShadow({ mode: 'open' }).appendChild(form);
            }
            const restore = vi.fn();
            const release = fixture.componentInstance.reset.bind(() => form, restore);
            try {
                form.reset();
                await fixture.whenStable();
                expect(restore).toHaveBeenCalledOnce();
            } finally {
                release();
                host.remove();
            }
        },
    );

    it('uses only the new owner after reparenting and honors late cancellation', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const container = document.createElement('div');
        const initialForm = document.createElement('form');
        const nextForm = document.createElement('form');
        const input = document.createElement('input');
        container.append(initialForm, nextForm);
        initialForm.appendChild(input);
        document.body.appendChild(container);
        const restore = vi.fn();
        const release = fixture.componentInstance.reset.bind(() => input.form, restore);
        /**
         * Cancel one reset after the form handler runs, leaving subsequent resets unaffected.
         */
        const cancelReset = (event: Event): void => event.preventDefault();
        try {
            nextForm.appendChild(input);
            initialForm.reset();
            await fixture.whenStable();
            expect(restore).not.toHaveBeenCalled();
            container.addEventListener('reset', cancelReset, {
                once: true,
            });
            nextForm.reset();
            await fixture.whenStable();
            expect(restore).not.toHaveBeenCalled();
            nextForm.reset();
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledOnce();
            nextForm.reset();
            initialForm.appendChild(input);
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledOnce();
        } finally {
            release();
            container.removeEventListener('reset', cancelReset);
            container.remove();
        }
    });

    it('handles reset on a replacement form in the same ShadowRoot without rebinding', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const host = document.createElement('div');
        const shadow = host.attachShadow({ mode: 'open' });
        const initialForm = document.createElement('form');
        const replacement = document.createElement('form');
        shadow.appendChild(initialForm);
        document.body.appendChild(host);
        let owner = initialForm;
        const restore = vi.fn();
        const release = fixture.componentInstance.reset.bind(() => owner, restore);
        try {
            initialForm.replaceWith(replacement);
            owner = replacement;
            replacement.reset();
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledOnce();
            initialForm.reset();
            await fixture.whenStable();
            expect(restore).toHaveBeenCalledOnce();
        } finally {
            release();
            host.remove();
        }
    });

    it('removes the ShadowRoot capture listener and cancels the new owner’s pending reset on destroy', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const host = document.createElement('div');
        const shadow = host.attachShadow({ mode: 'open' });
        const initialForm = document.createElement('form');
        const replacement = document.createElement('form');
        shadow.appendChild(initialForm);
        document.body.appendChild(host);
        let owner = initialForm;
        const listeners = observeDomListeners(shadow, ['reset']);
        const restore = vi.fn();
        try {
            fixture.componentInstance.reset.bind(() => owner, restore);
            expect(listeners.remaining()).toEqual(['reset:capture']);
            initialForm.replaceWith(replacement);
            owner = replacement;
            replacement.reset();
            fixture.destroy();
            await Promise.resolve();
            expect(restore).not.toHaveBeenCalled();
            expect(listeners.remaining()).toEqual([]);
        } finally {
            fixture.destroy();
            listeners.restore();
            host.remove();
        }
    });

    it('removes document and form listeners and cancels pending work on rebind and destroy', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const form = document.createElement('form');
        document.body.appendChild(form);
        const documentListeners = observeDomListeners(document, ['reset']);
        const formListeners = observeDomListeners(form, ['reset']);
        const restore = vi.fn();
        try {
            const release = fixture.componentInstance.reset.bind(() => form, restore);
            expect(documentListeners.remaining()).toEqual(['reset:capture']);
            expect(formListeners.remaining()).toEqual(['reset:bubble']);
            form.reset();
            release();
            await fixture.whenStable();
            expect(restore).not.toHaveBeenCalled();
            expect(documentListeners.remaining()).toEqual([]);
            expect(formListeners.remaining()).toEqual([]);

            fixture.componentInstance.reset.bind(() => form, restore);
            form.reset();
            fixture.destroy();
            await Promise.resolve();
            expect(restore).not.toHaveBeenCalled();
            expect(documentListeners.remaining()).toEqual([]);
            expect(formListeners.remaining()).toEqual([]);
        } finally {
            fixture.destroy();
            documentListeners.restore();
            formListeners.restore();
            form.remove();
        }
    });

    it('waits for cancellation after the microtask checkpoint and leaves the value unchanged', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const event = new Event('reset', { cancelable: true });
        const restore = vi.fn();

        fixture.componentInstance.reset.schedule(event, restore);
        await Promise.resolve();
        expect(restore).not.toHaveBeenCalled();
        event.preventDefault();
        await fixture.whenStable();

        expect(restore).not.toHaveBeenCalled();
    });

    it('tracks an allowed reset in Angular stability and releases the task', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const restore = vi.fn();

        fixture.componentInstance.reset.schedule(new Event('reset'), restore);
        expect(fixture.isStable()).toBe(false);
        await fixture.whenStable();

        expect(restore).toHaveBeenCalledOnce();
        expect(fixture.isStable()).toBe(true);
    });

    it('cancels a pending reset on a form owner change or destruction', async () => {
        const fixture = TestBed.createComponent(NativeResetHost);
        await fixture.whenStable();
        const restore = vi.fn();
        const scheduler = fixture.componentInstance.reset;

        vi.useFakeTimers();
        try {
            scheduler.schedule(new Event('reset'), restore);
            scheduler.cancelPending();
            await vi.runAllTimersAsync();
            expect(restore).not.toHaveBeenCalled();

            scheduler.schedule(new Event('reset'), restore);
            fixture.destroy();
            await vi.runAllTimersAsync();
            expect(restore).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });
});
