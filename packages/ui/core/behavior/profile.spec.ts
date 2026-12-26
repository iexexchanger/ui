import { deferred } from '../../../../tests/helpers/deferred';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    injectUiWorkspace,
    injectUiPreference,
    provideUiProfile,
    type UiPreference,
} from '@ui/core/behavior';

/**
 * Create a separate consumer of the same setting so concurrent reads and writes
 * exercise the application profile across independent editor lifetimes.
 */
function tabPreference(): UiPreference<string> {
    return TestBed.runInInjectionContext(() =>
        injectUiPreference('tab', 'overview', (value) =>
            typeof value === 'string' ? value : undefined,
        ),
    );
}

describe('Personal settings', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('restores only allowed values and isolates changed accounts immediately', async () => {
        const user = signal<string | null>('one');
        const read = vi.fn(() =>
            JSON.stringify({
                version: 1,
                value: { density: 'compact', sidebar: false, pageSize: 25, token: 'private' },
            }),
        );
        const remove = vi.fn();
        const write = vi.fn();
        TestBed.configureTestingModule({
            providers: [
                provideUiProfile({
                    application: 'dashboard',
                    account: user,
                    storage: { read, write, remove },
                }),
            ],
        });
        const workspace = TestBed.runInInjectionContext(() => injectUiWorkspace());
        expect(read).not.toHaveBeenCalled();
        TestBed.tick();
        await vi.waitFor(() =>
            expect(workspace.value()).toEqual({ density: 'compact', sidebar: false, pageSize: 25 }),
        );
        workspace.set({ density: 'comfortable' });
        await vi.waitFor(() => expect(write).toHaveBeenCalledOnce());
        user.set('two');
        expect(workspace.value()).toEqual({});
        TestBed.tick();
        await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
        expect(read.mock.calls[0]).not.toEqual(read.mock.calls[1]);
        user.set(null);
        TestBed.tick();
        await vi.waitFor(() => expect(remove).toHaveBeenCalled());
        expect(workspace.value()).toEqual({});
    });

    it('keeps an early write over a delayed restore and survives denied storage', async () => {
        const delayed = deferred<string | null>();
        const write = vi.fn(() => {
            throw new Error('quota');
        });
        TestBed.configureTestingModule({
            providers: [
                provideUiProfile({
                    application: 'dashboard',
                    account: signal('one'),
                    storage: { read: () => delayed.promise, write, remove: vi.fn() },
                }),
            ],
        });
        const pref = tabPreference();
        TestBed.tick();
        pref.set('history');
        delayed.resolve(JSON.stringify({ version: 1, value: 'old' }));
        await vi.waitFor(() => expect(pref.failed()).toBe(true));
        expect(pref.value()).toBe('history');
        pref.reset();
        expect(pref.value()).toBe('overview');
    });

    it('never sends another account’s queued edit after an early serialization failure', async () => {
        const account = signal('first');
        const storage = { read: vi.fn(() => null), write: vi.fn(), remove: vi.fn() };
        TestBed.configureTestingModule({
            providers: [provideUiProfile({ application: 'app', account, storage })],
        });
        const tab = tabPreference();
        tab.set('first-private');
        account.set('second');
        const oversized = 'x'.repeat(65537);
        tab.set(oversized);
        TestBed.tick();
        expect(tab.failed()).toBe(true);
        expect(tab.value()).toBe(oversized);
        tab.set('history');
        await vi.waitFor(() =>
            expect(storage.write).toHaveBeenCalledWith(
                JSON.stringify(['iex.ui', 'app', 'second', 'tab']),
                JSON.stringify({ version: 1, value: 'history' }),
            ),
        );
        expect(storage.write).toHaveBeenCalledOnce();
        expect(tab.failed()).toBe(false);
    });

    it('keeps an early unsaved value when the document exceeds the storage limit', () => {
        const storage = { read: vi.fn(() => null), write: vi.fn(), remove: vi.fn() };
        TestBed.configureTestingModule({
            providers: [provideUiProfile({ application: 'app', account: signal('one'), storage })],
        });
        const tab = tabPreference();
        const oversized = 'x'.repeat(65537);
        tab.set(oversized);
        TestBed.tick();
        expect(storage.read).not.toHaveBeenCalled();
        expect(tab.value()).toBe(oversized);
        expect(tab.failed()).toBe(true);
        expect(tab.ready()).toBe(true);
    });

    it('ignores a stale corrupt document after another consumer has written the key', async () => {
        const delayed = deferred<string | null>();
        const storage = {
            read: vi.fn().mockReturnValueOnce(delayed.promise).mockReturnValue(null),
            write: vi.fn(),
            remove: vi.fn(),
        };
        TestBed.configureTestingModule({
            providers: [provideUiProfile({ application: 'app', account: signal('one'), storage })],
        });
        const first = tabPreference();
        TestBed.tick();
        const second = tabPreference();
        TestBed.tick();
        await vi.waitFor(() => expect(second.ready()).toBe(true));
        second.set('history');
        await vi.waitFor(() => expect(storage.write).toHaveBeenCalledOnce());
        delayed.resolve('{broken');
        await vi.waitFor(() => expect(first.ready()).toBe(true));
        expect(storage.remove).not.toHaveBeenCalled();
    });

    it('leaves settings from a newer application version intact', async () => {
        const storage = {
            read: () => JSON.stringify({ version: 3, value: 'future' }),
            write: vi.fn(),
            remove: vi.fn(),
        };
        TestBed.configureTestingModule({
            providers: [provideUiProfile({ application: 'app', account: signal('one'), storage })],
        });
        const tab = tabPreference();
        TestBed.tick();
        await vi.waitFor(() => expect(tab.ready()).toBe(true));
        expect(tab.value()).toBe('overview');
        expect(storage.remove).not.toHaveBeenCalled();
        expect(storage.write).not.toHaveBeenCalled();
    });

    it('discards expired settings and migrates a validated earlier format', async () => {
        const remove = vi.fn();
        const read = vi
            .fn()
            .mockReturnValueOnce(JSON.stringify({ version: 1, expires: 1, value: 'expired' }))
            .mockReturnValueOnce(JSON.stringify({ version: 1, value: 'previous' }));
        TestBed.configureTestingModule({
            providers: [
                provideUiProfile({
                    application: 'app',
                    version: 2,
                    account: signal('a'),
                    storage: { read, write: vi.fn(), remove },
                }),
            ],
        });
        const [one, two] = TestBed.runInInjectionContext(() =>
            ['one', 'two'].map((name) =>
                injectUiPreference(name, 'default', (value, version) =>
                    version === 1 && typeof value === 'string' ? value + ' migrated' : undefined,
                ),
            ),
        );
        TestBed.tick();
        await vi.waitFor(() => expect(two.value()).toBe('previous migrated'));
        expect(one.value()).toBe('default');
        expect(remove).toHaveBeenCalledOnce();
    });
});
