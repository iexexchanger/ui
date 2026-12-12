import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDropdownMenuItemComponent } from '@ui/components/dropdown-menu';
import { UiMenubarComponent, UiMenubarMenuComponent } from '@ui/components/menubar';

/**
 * Exercise independent dropdown sections and actual command selection.
 */
@Component({
    imports: [UiMenubarComponent, UiMenubarMenuComponent, UiDropdownMenuItemComponent],
    template: `
        <ui-menubar ariaLabel="Редактор" [dir]="dir()" [loop]="loop()">
            <ui-menubar-menu label="Файл" [disabled]="disabled()">
                <ui-dropdown-menu-item>Открыть</ui-dropdown-menu-item>
                <ui-dropdown-menu-item>Сохранить</ui-dropdown-menu-item>
            </ui-menubar-menu>
            <ui-menubar-menu label="Правка" disabled>
                <ui-dropdown-menu-item>Вставить</ui-dropdown-menu-item>
            </ui-menubar-menu>
            <ui-menubar-menu label="Вид">
                <ui-dropdown-menu-item disabled>Режим</ui-dropdown-menu-item>
                <ui-dropdown-menu-item (selected)="chosen.set(true)">Масштаб</ui-dropdown-menu-item>
            </ui-menubar-menu>
            <ui-menubar-menu label="Помощь">
                <ui-dropdown-menu-item>Справка</ui-dropdown-menu-item>
            </ui-menubar-menu>
        </ui-menubar>
    `,
})
class MenubarHost {
    readonly dir = signal<'ltr' | 'rtl'>('ltr');
    readonly loop = signal(true);
    readonly disabled = signal(false);
    readonly chosen = signal(false);
}

/**
 * Find a top-level button outside the open portals.
 */
function section(label: string): HTMLElement {
    const element = Array.from(document.querySelectorAll<HTMLElement>('[role="menubar"] [role="menuitem"]'))
        .find((button) => button.textContent?.trim() === label);
    if (!element) throw new Error('Missing section labeled ' + label);
    return element;
}

/**
 * Dispatch the event to the actual focus target as keyboard navigation would.
 */
function press(key: string, modifiers: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers });
    document.activeElement?.dispatchEvent(event);
    return event;
}

describe('Menubar', () => {
    it('uses one tab stop, skips disabled items, and supports prefix search', async () => {
        const fixture = TestBed.createComponent(MenubarHost);
        await fixture.whenStable();
        const bar = document.querySelector('[role="menubar"]');
        expect(bar?.getAttribute('aria-label')).toBe('Редактор');
        expect(bar?.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
        const file = section('Файл');
        expect(file.tabIndex).toBe(0);
        expect(section('Правка').matches(':disabled')).toBe(true);
        file.focus();
        press('ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Вид'));
        expect(file.tabIndex).toBe(-1);
        expect(section('Вид').tabIndex).toBe(0);
        expect(document.querySelector('[role="menu"]')).toBeNull();
        press('п');
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Помощь'));
        press('Home');
        await fixture.whenStable();
        expect(document.activeElement).toBe(file);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(section('Вид').tabIndex).toBe(0);
        expect(bar?.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    });

    it('respects RTL, IME input, and system shortcuts and allows disabling wraparound', async () => {
        const fixture = TestBed.createComponent(MenubarHost);
        fixture.componentInstance.dir.set('rtl');
        await fixture.whenStable();
        section('Файл').focus();
        expect(press('ArrowRight', { isComposing: true }).defaultPrevented).toBe(false);
        expect(press('ArrowRight', { altKey: true }).defaultPrevented).toBe(false);
        press('ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Помощь'));
        fixture.componentInstance.loop.set(false);
        await fixture.whenStable();
        press('ArrowLeft');
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Помощь'));
        press('ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Вид'));
        press('End');
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Помощь'));
    });

    it('switches sections from an open portal and restores focus after selection', async () => {
        const fixture = TestBed.createComponent(MenubarHost);
        await fixture.whenStable();
        const file = section('Файл');
        file.focus();
        press('ArrowUp');
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('Сохранить');
        press('ArrowRight');
        await fixture.whenStable();
        expect(file.getAttribute('aria-expanded')).toBe('false');
        expect(section('Вид').getAttribute('aria-expanded')).toBe('true');
        expect(document.querySelectorAll('[role="menu"][data-state="open"]')).toHaveLength(1);
        expect(document.activeElement?.textContent?.trim()).toBe('Масштаб');
        press('Enter');
        await fixture.whenStable();
        expect(fixture.componentInstance.chosen()).toBe(true);
        expect(document.activeElement).toBe(section('Вид'));
        expect(document.querySelector('[role="menu"][data-state="open"]')).toBeNull();
        fixture.destroy();
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    it('projects commands directly into a lazy panel and switches sections even when the panel has focus', async () => {
        const fixture = TestBed.createComponent(MenubarHost);
        await fixture.whenStable();
        section('Файл').click();
        await fixture.whenStable();
        const panel = document.querySelector<HTMLElement>('[role="menu"][data-state="open"]');
        if (!panel) throw new Error('The command panel did not appear.');
        // During hydration, an intermediate wrapper discards content from the closed portal.
        expect(panel.querySelectorAll(':scope > ui-dropdown-menu-item')).toHaveLength(2);
        panel.focus();
        press('ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('Масштаб');
        expect(section('Файл').getAttribute('aria-expanded')).toBe('false');
        expect(section('Вид').getAttribute('aria-expanded')).toBe('true');
    });

    it('switches menus on hover after a click and keeps the last active section on Escape', async () => {
        const fixture = TestBed.createComponent(MenubarHost);
        await fixture.whenStable();
        section('Файл').click();
        await fixture.whenStable();
        expect(section('Файл').getAttribute('aria-expanded')).toBe('true');
        section('Помощь').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
        await fixture.whenStable();
        expect(section('Файл').getAttribute('aria-expanded')).toBe('false');
        expect(section('Помощь').getAttribute('aria-expanded')).toBe('true');
        press('Escape');
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Помощь'));
        expect(section('Помощь').tabIndex).toBe(0);
    });
});

/**
 * Exercise both ways the active section can become unavailable. An external button distinguishes
 * legitimate focus restoration from stealing focus.
 */
@Component({
    imports: [UiMenubarComponent, UiMenubarMenuComponent, UiDropdownMenuItemComponent],
    template: `
        <button id="external-focus">Вне панели</button>
        <ui-menubar ariaLabel="Проект">
            @if (visible()) {
                <ui-menubar-menu label="Проект" [disabled]="disabled()" [(open)]="open">
                    @if (commandVisible()) {
                        <ui-dropdown-menu-item [disabled]="commandDisabled()">Сохранить копию</ui-dropdown-menu-item>
                    }
                    <ui-dropdown-menu-item [disabled]="secondDisabled()">Закрыть</ui-dropdown-menu-item>
                </ui-menubar-menu>
            }
            <ui-menubar-menu label="Окно">
                <ui-dropdown-menu-item>Открыть</ui-dropdown-menu-item>
            </ui-menubar-menu>
        </ui-menubar>
    `,
})
class DynamicMenubarHost {
    readonly open = signal<boolean | null>(false);
    readonly commandVisible = signal(true);
    readonly commandDisabled = signal(false);
    readonly secondDisabled = signal(false);
    readonly visible = signal(true);
    readonly disabled = signal(false);
}

describe('Dynamic changes to the active menubar', () => {
    /**
     * Move actual focus so the new tab stop receives subsequent arrow keys.
     */
    it.each(['disable', 'remove'] as const)('moves focus to an enabled section on %s', async (action) => {
        const fixture = TestBed.createComponent(DynamicMenubarHost);
        await fixture.whenStable();
        section('Проект').focus();
        if (action === 'disable') {
            fixture.componentInstance.disabled.set(true);
        } else {
            fixture.componentInstance.visible.set(false);
        }
        await fixture.whenStable();
        expect(document.activeElement).toBe(section('Окно'));
        press('ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('Открыть');
    });

    /**
     * Removing a focused panel should keep keyboard focus from falling back to body.
     */
    it('returns focus from a destroyed portal to a neighboring section', async () => {
        const fixture = TestBed.createComponent(DynamicMenubarHost);
        await fixture.whenStable();
        section('Проект').focus();
        press('ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('Сохранить копию');
        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        expect(document.querySelector('[role="menu"][data-state="open"]')).toBeNull();
        expect(document.activeElement).toBe(section('Окно'));
    });

    /**
     * External data changes must respect focus that has already left the menu.
     */
    it('leaves focus on a neighboring button', async () => {
        const fixture = TestBed.createComponent(DynamicMenubarHost);
        await fixture.whenStable();
        section('Проект').focus();
        const external = document.querySelector<HTMLElement>('#external-focus');
        external?.focus();
        fixture.componentInstance.visible.set(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(external);
        expect(section('Окно').tabIndex).toBe(0);
    });
});

/**
 * Removing or disabling a command should keep its section open and keyboard accessible. Removing
 * the entire section has different behavior.
 */
it.each(['disable', 'remove'] as const)('keeps section navigation working after %s affects a command', async (action) => {
    const fixture = TestBed.createComponent(DynamicMenubarHost);
    await fixture.whenStable();
    const project = section('Проект');
    project.focus();
    press('ArrowDown');
    await fixture.whenStable();
    if (action === 'disable') {
        fixture.componentInstance.commandDisabled.set(true);
    } else {
        fixture.componentInstance.commandVisible.set(false);
    }
    await fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Закрыть');
    fixture.componentInstance.secondDisabled.set(true);
    await fixture.whenStable();
    expect(document.activeElement?.getAttribute('role')).toBe('menu');
    press('Escape');
    await fixture.whenStable();
    expect(document.activeElement).toBe(project);
});

/**
 * An explicit blur without a new target releases focus ownership even if activeElement stays on
 * body until the next render.
 */
it('leaves focus outside the panel after an explicit button blur', async () => {
    const fixture = TestBed.createComponent(DynamicMenubarHost);
    await fixture.whenStable();
    const project = section('Проект');
    project.focus();
    project.blur();
    await fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
    fixture.componentInstance.visible.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
});

/**
 * A programmatically closed section no longer owns focus in its former panel, even if its contents
 * later change.
 */
it('ignores stale focus targets after an external portal close', async () => {
    const fixture = TestBed.createComponent(DynamicMenubarHost);
    await fixture.whenStable();
    section('Проект').focus();
    press('ArrowDown');
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(true);
    fixture.componentInstance.open.set(false);
    await fixture.whenStable();
    expect(document.querySelector('[role="menu"][data-state="open"]')).toBeNull();
    // A closing portal may stay in the DOM until its animation ends. Once the section is destroyed,
    // the portal must have no remaining focus target.
    fixture.componentInstance.visible.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
});
