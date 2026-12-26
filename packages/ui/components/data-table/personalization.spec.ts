import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideUiProfile } from '@ui/core/behavior';
import { injectUiTablePreferences, type UiDataTableColumn } from '@ui/components/data-table';

it('restores only current table IDs and respects required columns and width bounds', async () => {
    const columns: UiDataTableColumn<string>[] = [
        { id: 'name', header: 'Name', value: (row) => row, hideable: false, maxWidth: 300 },
        { id: 'city', header: 'City', value: (row) => row },
    ];
    const read = () =>
        JSON.stringify({
            version: 1,
            value: [
                { id: 'unknown' },
                { id: 'city', pin: 'start' },
                { id: 'name', width: 800, hidden: true },
            ],
        });
    TestBed.configureTestingModule({
        providers: [
            provideUiProfile({
                application: 'app',
                account: signal('one'),
                storage: { read, write: vi.fn(), remove: vi.fn() },
            }),
        ],
    });
    const layout = TestBed.runInInjectionContext(() =>
        injectUiTablePreferences('venues', () => columns),
    );
    TestBed.tick();
    await vi.waitFor(() => expect(layout.ready()).toBe(true));
    expect(layout.value()).toMatchObject([
        { id: 'city', pin: 'start' },
        { id: 'name', width: 300, hidden: false },
    ]);
});
