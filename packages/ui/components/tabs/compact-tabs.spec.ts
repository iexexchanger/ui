import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent } from '@ui/components/tabs';
import type { UiTabsValue } from '@ui/components/tabs';

/**
 * Exercise both an empty controlled selection and keys that share the same string form.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent],
    template: `
        <ui-tabs compactMode="select" [(value)]="value">
            <ui-tabs-list>
                <button uiTabsTrigger [value]="1">Number</button>
                <button uiTabsTrigger value="1">String</button>
                @if (showLink()) {
                    <a uiTabsTrigger value="external" href="/help">Help</a>
                }
            </ui-tabs-list>
        </ui-tabs>
    `,
})
class CompactTabsFixture {
    readonly showLink = signal(false);
    readonly value = signal<UiTabsValue>(null);
}

it('does not display a phantom selected option after clearing compact tabs', async () => {
    const fixture = TestBed.createComponent(CompactTabsFixture);
    const root: HTMLElement = fixture.nativeElement;
    const tabs = root.querySelector('ui-tabs');
    if (!tabs) throw new Error('Missing tabs.');
    Object.defineProperty(tabs, 'clientWidth', { value: 320 });
    await fixture.whenStable();
    const picker = root.querySelector('select');
    if (!picker) throw new Error('Missing compact picker.');
    expect(picker.selectedIndex).toBe(-1);
    picker.selectedIndex = 1;
    picker.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe('1');
    fixture.componentInstance.value.set(1);
    await fixture.whenStable();
    expect(picker.selectedIndex).toBe(0);
    fixture.componentInstance.value.set(null);
    await fixture.whenStable();
    expect(picker.selectedIndex).toBe(-1);
});

it('keeps link navigation available even in a narrow tab list', async () => {
    const fixture = TestBed.createComponent(CompactTabsFixture);
    const root: HTMLElement = fixture.nativeElement;
    const tabs = root.querySelector('ui-tabs');
    if (!tabs) throw new Error('Missing tabs.');
    Object.defineProperty(tabs, 'clientWidth', { value: 320 });
    fixture.componentInstance.showLink.set(true);
    await fixture.whenStable();
    expect(root.querySelector('select')).toBeNull();
    expect(root.querySelector('a')?.closest('[hidden]')).toBeNull();
});
