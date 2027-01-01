import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import type { UiCascadeSelectItem } from '@ui/components/cascade-select';
import {
    UiComboboxComponent,
    UiComboboxTriggerComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
} from '@ui/components/combobox';
import {
    UiContextMenuComponent,
    UiContextMenuTriggerDirective,
} from '@ui/components/context-menu';
import { UiDialogComponent, UiDialogContentComponent, UiDialogTitleComponent } from '@ui/components/dialog';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuTriggerDirective,
    UiDropdownMenuItemComponent,
    UiDropdownMenuSubComponent,
    UiDropdownMenuSubTriggerComponent,
    UiDropdownMenuSubContentComponent,
} from '@ui/components/dropdown-menu';
import {
    UiHoverCardComponent,
    UiHoverCardContentComponent,
    UiHoverCardTriggerDirective,
} from '@ui/components/hover-card';
import { UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective } from '@ui/components/popover';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
} from '@ui/components/select';
import {
    UiTooltipComponent,
    UiTooltipContentComponent,
    UiTooltipTriggerDirective,
} from '@ui/components/tooltip';

/**
 * Mounts independent triggers inside a real Dialog. The parent listens on the document
 * while the focused option belongs to a separate CDK portal.
 */
@Component({
    imports: [
        UiComboboxComponent,
        UiComboboxTriggerComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiContextMenuComponent,
        UiContextMenuTriggerDirective,
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuTriggerDirective,
        UiDropdownMenuItemComponent,
        UiDropdownMenuSubComponent,
        UiDropdownMenuSubTriggerComponent,
        UiDropdownMenuSubContentComponent,
        UiHoverCardComponent,
        UiHoverCardContentComponent,
        UiHoverCardTriggerDirective,
        UiTooltipComponent,
        UiTooltipContentComponent,
        UiTooltipTriggerDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-dialog defaultOpen>
            <ui-dialog-content>
                <ui-dialog-title>Settings</ui-dialog-title>
                <ui-select>
                    <ui-select-trigger>Currency</ui-select-trigger>
                    <ui-select-content>
                        <ui-select-item value="eur">Euro</ui-select-item>
                    </ui-select-content>
                </ui-select>
                <ui-combobox>
                    <ui-combobox-trigger aria-label="Region" />
                    <ui-combobox-content>
                        <ui-combobox-input aria-label="Filter regions" [showTrigger]="false" />
                        <ui-combobox-item value="eu">Europe</ui-combobox-item>
                    </ui-combobox-content>
                </ui-combobox>
                <ui-dropdown-menu>
                    <button id="actions" uiDropdownMenuTrigger>Actions</button>
                    <ui-dropdown-menu-content>
                        <ui-dropdown-menu-item>Open</ui-dropdown-menu-item>
                        <ui-dropdown-menu-sub>
                            <ui-dropdown-menu-sub-trigger>Export</ui-dropdown-menu-sub-trigger>
                            <ui-dropdown-menu-sub-content>
                                <ui-dropdown-menu-item>Text</ui-dropdown-menu-item>
                            </ui-dropdown-menu-sub-content>
                        </ui-dropdown-menu-sub>
                    </ui-dropdown-menu-content>
                </ui-dropdown-menu>
                <ui-context-menu>
                    <button uiContextMenuTrigger id="file">File</button>
                    <ui-dropdown-menu-item>Copy</ui-dropdown-menu-item>
                </ui-context-menu>
                <ui-tooltip [delay]="0">
                    <button id="tip" uiTooltipTrigger>Help</button>
                    <ui-tooltip-content>Detailed help</ui-tooltip-content>
                </ui-tooltip>
                <ui-hover-card [openDelay]="0">
                    <a id="link" href="/account" uiHoverCardTrigger>Account</a>
                    <ui-hover-card-content>Profile</ui-hover-card-content>
                </ui-hover-card>
            </ui-dialog-content>
        </ui-dialog>
    `,
})
class KeyboardDialogHost {}

/**
 * Opens Cascade Select over a Popover in independent CDK portals. Disable outside dismissal on the
 * parent to isolate keyboard routing while the child remains mounted for its exit animation.
 */
@Component({
    imports: [UiCascadeSelectComponent, UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover defaultOpen [closeOnInteractOutside]="false">
            <button uiPopoverTrigger>Открыть родительскую панель</button>
            <ui-popover-content [autoFocus]="false">
                <ui-cascade-select [items]="items" />
                <button id="parent-action">Действие родительской панели</button>
            </ui-popover-content>
        </ui-popover>
    `,
})
class AnchoredKeyboardHost {
    readonly items: readonly UiCascadeSelectItem[] = [
        { value: 'country', label: 'Страна', children: [{ value: 'city', label: 'Город' }] },
    ];
}

/**
 * Finds a required control wherever its portal mounts.
 * @param selector Button or field selector in the test document.
 * @returns Focusable target for a real keyboard event.
 * @throws If the control has not rendered.
 */
function element(selector: string): HTMLElement {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) {
        throw new Error(`Missing component part: ${selector}`);
    }
    return target;
}

/**
 * Sends Escape through Angular listeners and the global CDK dispatcher.
 * @param target Event target inside either portal.
 */
function escape(target: HTMLElement): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

/**
 * Wait for the parent portal to mount before using one of its independent triggers.
 */
async function openDialog(): Promise<{
    fixture: ComponentFixture<KeyboardDialogHost>;
    dialog: UiDialogComponent;
}> {
    const fixture = TestBed.createComponent(KeyboardDialogHost);
    await fixture.whenStable();
    const dialog = fixture.debugElement.query(By.directive(UiDialogComponent)).injector.get(UiDialogComponent);
    return { fixture, dialog };
}

afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
});

describe('UiAnchoredOverlay keyboard handling during exit animations', () => {
    it('routes the next Escape to Dialog once Select restores focus, even before the next render', async () => {
        const { fixture, dialog } = await openDialog();
        const trigger = element('ui-select-trigger button');
        trigger.click();
        await fixture.whenStable();
        const option = element('[role="option"]');
        option.focus();

        escape(option);
        // Restoring focus takes a microtask. A second key can arrive before the zoneless render
        // updates aria-expanded and starts the panel's exit transition.
        await Promise.resolve();
        expect(document.activeElement).toBe(trigger);
        expect(dialog.isOpen()).toBe(true);
        escape(trigger);
        await fixture.whenStable();

        expect(dialog.isOpen()).toBe(false);
    });

    it.each([
        ['Combobox', 'ui-combobox-trigger button', 'click', 'input[role="combobox"]'],
        ['Dropdown Menu', '#actions', 'click', '[role="menuitem"]'],
        ['Context Menu', '#file', 'context', '[role="menuitem"]'],
        ['Tooltip', '#tip', 'hover', '.ui-tooltip-content'],
        ['Hover Card', '#link', 'hover', '.ui-hover-card-content'],
    ])('lets Dialog handle a new Escape after %s closes in the same frame', async (_, selector, action, popup) => {
        const { fixture, dialog } = await openDialog();
        const trigger = element(selector);
        trigger.focus();
        if (action === 'hover') {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
            vi.advanceTimersByTime(0);
        } else if (action === 'context') {
            trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }));
        } else {
            trigger.click();
        }
        await fixture.whenStable();
        const content = element(popup);
        const focused = element(':focus');
        expect(focused === trigger || content.contains(focused)).toBe(true);

        escape(focused);
        await Promise.resolve();
        expect(document.activeElement).toBe(trigger);
        expect(dialog.isOpen()).toBe(true);
        escape(trigger);
        await fixture.whenStable();
        expect(dialog.isOpen()).toBe(false);
    });

    it('passes the next Escape to Dialog after closing the full menu tree', async () => {
        const { fixture, dialog } = await openDialog();
        const trigger = element('#actions');
        trigger.click();
        await fixture.whenStable();
        const submenu = element('ui-dropdown-menu-sub-trigger [role="menuitem"]');
        submenu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('Text');
        escape(element('[role="menuitem"]:focus'));
        await Promise.resolve();
        expect(document.activeElement).toBe(trigger);
        expect(dialog.isOpen()).toBe(true);
        escape(trigger);
        await fixture.whenStable();
        expect(dialog.isOpen()).toBe(false);
    });

    it('allows two distinct Escape events to close Cascade Select and its parent in one frame', async () => {
        const fixture = TestBed.createComponent(AnchoredKeyboardHost);
        await fixture.whenStable();
        const parent = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        const trigger = element('ui-cascade-select button[aria-haspopup="dialog"]');
        trigger.click();
        await fixture.whenStable();

        escape(element('.ui-cascade-panel input'));
        expect(document.activeElement).toBe(trigger);
        expect(parent.isOpen()).toBe(true);
        escape(trigger);
        await fixture.whenStable();

        expect(parent.isOpen()).toBe(false);
    });

    it('passes a second Escape to the parent before removing the closing child panel', async () => {
        const fixture = TestBed.createComponent(AnchoredKeyboardHost);
        await fixture.whenStable();
        const parent = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        const trigger = element('ui-cascade-select button[aria-haspopup="dialog"]');
        trigger.click();
        await fixture.whenStable();
        expect(parent.isOpen()).toBe(true);
        const panelId = trigger.getAttribute('aria-controls');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        escape(element('.ui-cascade-panel input'));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.getElementById(panelId ?? '')).not.toBeNull();
        expect(parent.isOpen()).toBe(true);
        escape(trigger);
        await fixture.whenStable();

        expect(parent.isOpen()).toBe(false);
    });

    it('resumes keyboard handling on the same portal when reopened during exit', async () => {
        const fixture = TestBed.createComponent(AnchoredKeyboardHost);
        await fixture.whenStable();
        const parent = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        const trigger = element('ui-cascade-select button[aria-haspopup="dialog"]');
        trigger.click();
        await fixture.whenStable();
        const panel = element('.ui-cascade-panel');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        escape(element('.ui-cascade-panel input'));
        await fixture.whenStable();
        trigger.click();
        await fixture.whenStable();
        expect(element('.ui-cascade-panel')).toBe(panel);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');

        escape(element('#parent-action'));
        await fixture.whenStable();

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(parent.isOpen()).toBe(true);
    });
});
