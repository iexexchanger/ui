import type { ConnectedPosition } from '@angular/cdk/overlay';
import type { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { UiComboboxComponent, UiComboboxInputComponent } from '@ui/components/combobox';
import { UI_COMBOBOX_CONTEXT } from '@ui/components/combobox';
import { UiDropdownMenuComponent } from '@ui/components/dropdown-menu';
import type { UiDropdownMenuRegisteredItem } from '@ui/components/dropdown-menu';
import { UiTextInputComponent } from '@ui/components/input';
import { UiPopoverContentComponent } from '@ui/components/popover';
import { UiSelectComponent } from '@ui/components/select';
import { UiSwitchComponent } from '@ui/components/switch';

const attachedTestElements: HTMLElement[] = [];
let comboboxItemId = 0;

function appendTestElement<TElement extends HTMLElement>(element: TElement): TElement {
    document.body.appendChild(element);
    attachedTestElements.push(element);

    return element;
}

afterEach(() => {
    for (const element of attachedTestElements.splice(0)) {
        element.remove();
    }
});

function createDropdownItem(id: string): UiDropdownMenuRegisteredItem {
    const element = document.createElement('button');

    return {
        id,
        element,
        disabled: () => false,
        focus: () => element.focus(),
        select: () => undefined,
    };
}

function createComboboxContext(options: {
    readonly clearable?: boolean;
    readonly hasSelection?: boolean;
    readonly open?: boolean;
} = {}) {
    const itemElement = appendTestElement(document.createElement('button'));
    itemElement.id = `combobox-item-${++comboboxItemId}`;
    itemElement.setAttribute('role', 'option');

    return {
        getContentId: () => 'combobox-content',
        isOpen: () => options.open ?? true,
        isDisabled: () => false,
        isClearable: () => options.clearable ?? true,
        isMultiple: () => false,
        getPlaceholder: () => 'Choose',
        getSearchValue: () => '',
        getSelectedLabel: () => 'USD',
        hasSelection: () => options.hasSelection ?? false,
        getVisibleItems: () => [{ id: itemElement.id }],
        isItemHighlighted: (id: string) => id === itemElement.id,
        registerTrigger: vi.fn(),
        unregisterTrigger: vi.fn(),
        openCombobox: vi.fn(),
        moveHighlighted: vi.fn(),
        selectValue: vi.fn(),
        closeCombobox: vi.fn(),
        clearSelection: vi.fn(),
        clearSearch: vi.fn(),
    };
}

describe('UI runtime regressions', () => {
    it('clears text input without throwing and omits null native attributes', async () => {
        const fixture = TestBed.createComponent(UiTextInputComponent);
        fixture.componentRef.setInput('clearable', true);
        fixture.componentInstance.value.set('value');
        await fixture.whenStable();

        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        const clearButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

        expect(input.hasAttribute('id')).toBe(false);
        expect(input.hasAttribute('name')).toBe(false);
        expect(() => clearButton.click()).not.toThrow();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('');
        expect(document.activeElement).toBe(input);
    });

    it('omits the switch name when it is null', async () => {
        const fixture = TestBed.createComponent(UiSwitchComponent);
        await fixture.whenStable();

        const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
        expect(input.hasAttribute('name')).toBe(false);
    });

    it('keeps editable combobox navigation on the element that owns the active descendant', async () => {
        const context = createComboboxContext({ open: true });
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: UI_COMBOBOX_CONTEXT,
                    useValue: context,
                },
            ],
        });
        const component = TestBed.runInInjectionContext(() => new UiComboboxInputComponent());
        const input = appendTestElement(document.createElement('input'));
        const internals = component as unknown as {
            inputRef(): ElementRef<HTMLInputElement>;
            onKeydown(event: KeyboardEvent): void;
            activeDescendant(): string | null;
        };

        Object.assign(component, {
            inputRef: () => ({ nativeElement: input }),
        });
        input.focus();
        internals.onKeydown(new KeyboardEvent('keydown', {
            key: 'ArrowDown',
        }));

        expect(context.moveHighlighted).toHaveBeenCalledWith(1, { focus: false });
        expect(document.activeElement).toBe(input);
        expect(internals.activeDescendant()).toBe(context.getVisibleItems()[0]?.id);
    });

    it('opens editable combobox navigation without moving DOM focus to an option', () => {
        const context = createComboboxContext({ open: false });
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: UI_COMBOBOX_CONTEXT,
                    useValue: context,
                },
            ],
        });
        const component = TestBed.runInInjectionContext(() => new UiComboboxInputComponent());
        const internals = component as unknown as {
            onKeydown(event: KeyboardEvent): void;
        };

        internals.onKeydown(new KeyboardEvent('keydown', {
            key: 'ArrowDown',
        }));

        expect(context.openCombobox).toHaveBeenCalledWith({
            focus: 'first-active-descendant',
        });
    });

    it('inherits clearable=false from the root combobox', async () => {
        const context = createComboboxContext({
            clearable: false,
            hasSelection: true,
        });
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: UI_COMBOBOX_CONTEXT,
                    useValue: context,
                },
            ],
        });
        const component = TestBed.runInInjectionContext(() => new UiComboboxInputComponent());
        const internals = component as unknown as {
            showClearButton(): boolean;
        };

        expect(internals.showClearButton()).toBe(false);
    });

    it('keeps focus in a searchable select while the keyboard highlight changes', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();

        const firstFocus = vi.fn();
        const secondFocus = vi.fn();
        const firstScrollIntoView = vi.fn();
        const secondScrollIntoView = vi.fn();
        fixture.componentInstance.registerItem({
            id: 'first',
            order: 1,
            value: 'usd',
            label: 'USD',
            isDisabled: () => false,
            focus: firstFocus,
            scrollIntoView: firstScrollIntoView,
        });
        fixture.componentInstance.registerItem({
            id: 'second',
            order: 2,
            value: 'eur',
            label: 'EUR',
            isDisabled: () => false,
            focus: secondFocus,
            scrollIntoView: secondScrollIntoView,
        });
        fixture.componentInstance.openMenu();

        const searchInput = appendTestElement(document.createElement('input'));
        const onKeydown = (event: KeyboardEvent): void => {
            fixture.componentInstance.onContentKeydown(event);
        };
        searchInput.addEventListener('keydown', onKeydown);
        searchInput.focus();
        searchInput.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
        }));
        searchInput.removeEventListener('keydown', onKeydown);

        expect(fixture.componentInstance.getHighlightedItemId()).toBe('second');
        expect(firstFocus).not.toHaveBeenCalled();
        expect(secondFocus).not.toHaveBeenCalled();
        expect(secondScrollIntoView).toHaveBeenCalledOnce();
        expect(document.activeElement).toBe(searchInput);
    });

    it('scrolls the editable combobox\'s active descendant into view without moving input focus', async () => {
        const fixture = TestBed.createComponent(UiComboboxComponent);
        await fixture.whenStable();

        const input = appendTestElement(document.createElement('input'));
        const first = appendTestElement(document.createElement('button'));
        const second = appendTestElement(document.createElement('button'));
        const firstScrollIntoView = vi.fn();
        const secondScrollIntoView = vi.fn();

        fixture.componentInstance.registerItem({
            id: 'combobox-first',
            element: first,
            value: () => 'usd',
            label: () => 'USD',
            keywords: () => [],
            disabled: () => false,
            getGroupId: () => null,
            focus: () => first.focus(),
            scrollIntoView: firstScrollIntoView,
        });
        fixture.componentInstance.registerItem({
            id: 'combobox-second',
            element: second,
            value: () => 'eur',
            label: () => 'EUR',
            keywords: () => [],
            disabled: () => false,
            getGroupId: () => null,
            focus: () => second.focus(),
            scrollIntoView: secondScrollIntoView,
        });

        fixture.componentInstance.openCombobox();
        await fixture.whenStable();
        fixture.componentInstance.highlightFirstItem();
        input.focus();
        fixture.componentInstance.moveHighlighted(1, { focus: false });
        await fixture.whenStable();

        expect(fixture.componentInstance.isItemHighlighted('combobox-second')).toBe(true);
        expect(secondScrollIntoView).toHaveBeenCalledOnce();
        expect(document.activeElement).toBe(input);
    });

    it('closes a searchable select and preserves logical Tab order', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();

        const select = fixture.componentInstance;
        const previousControl = appendTestElement(document.createElement('input'));
        previousControl.type = 'radio';
        previousControl.name = 'mode';
        previousControl.checked = true;
        const uncheckedRadio = appendTestElement(document.createElement('input'));
        uncheckedRadio.type = 'radio';
        uncheckedRadio.name = 'mode';
        const trigger = appendTestElement(document.createElement('button'));
        const nextControl = appendTestElement(document.createElement('button'));
        const panel = appendTestElement(document.createElement('div'));
        const searchInput = document.createElement('input');

        panel.append(searchInput);
        Object.assign(select, {
            searchable: () => true,
        });
        const onTouched = vi.fn();
        select.registerOnTouched(onTouched);
        select.registerTrigger(trigger);
        panel.addEventListener('keydown', (event) => {
            select.onContentKeydown(event);
        });
        panel.addEventListener('focusout', (event) => {
            select.onContentFocusOut(event);
        });

        select.openMenu();
        searchInput.focus();
        const tabEvent = new KeyboardEvent('keydown', {
            key: 'Tab',
            bubbles: true,
            cancelable: true,
        });
        searchInput.dispatchEvent(tabEvent);
        await Promise.resolve();

        expect(tabEvent.defaultPrevented).toBe(true);
        expect(select.isOpen()).toBe(false);
        expect(select.getItemTabIndex('option')).toBe(-1);
        expect(document.activeElement).toBe(nextControl);
        expect(select.touched()).toBe(true);
        expect(onTouched).toHaveBeenCalledTimes(1);

        select.openMenu();
        searchInput.focus();
        const shiftTabEvent = new KeyboardEvent('keydown', {
            key: 'Tab',
            shiftKey: true,
            bubbles: true,
            cancelable: true,
        });
        searchInput.dispatchEvent(shiftTabEvent);
        await Promise.resolve();

        expect(shiftTabEvent.defaultPrevented).toBe(true);
        expect(select.isOpen()).toBe(false);
        expect(document.activeElement).toBe(previousControl);
        // Each visit ends in a new blur. A single focus transition must not fire the callback
        // twice.
        expect(onTouched).toHaveBeenCalledTimes(2);

        const boundaryFrame = appendTestElement(document.createElement('iframe'));
        const boundaryDocument = boundaryFrame.contentDocument;

        if (!boundaryDocument?.defaultView) {
            throw new Error('Expected iframe document for boundary focus test.');
        }

        const boundaryTrigger = boundaryDocument.createElement('button');
        const boundaryPanel = boundaryDocument.createElement('div');
        const boundarySearchInput = boundaryDocument.createElement('input');

        boundaryPanel.append(boundarySearchInput);
        boundaryDocument.body.append(boundaryTrigger, boundaryPanel);
        boundaryPanel.addEventListener('keydown', (event) => {
            select.onContentKeydown(event);
        });
        select.registerTrigger(boundaryTrigger);
        select.openMenu();
        boundarySearchInput.focus();
        const boundaryTabEvent = new boundaryDocument.defaultView.KeyboardEvent('keydown', {
            key: 'Tab',
            bubbles: true,
            cancelable: true,
        });
        boundarySearchInput.dispatchEvent(boundaryTabEvent);

        expect(boundaryTabEvent.defaultPrevented).toBe(false);
        expect(select.isOpen()).toBe(false);
        expect(boundaryDocument.activeElement).toBe(boundaryTrigger);

        select.openMenu();
        boundarySearchInput.focus();
        const reverseBoundaryTabEvent = new boundaryDocument.defaultView.KeyboardEvent('keydown', {
            key: 'Tab',
            shiftKey: true,
            bubbles: true,
            cancelable: true,
        });
        boundarySearchInput.dispatchEvent(reverseBoundaryTabEvent);

        expect(reverseBoundaryTabEvent.defaultPrevented).toBe(false);
        expect(select.isOpen()).toBe(false);
        expect(boundaryDocument.activeElement).toBe(boundaryTrigger);
    });

    it('marks a select as touched only when focus leaves the entire control', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();

        const select = fixture.componentInstance;
        const onTouched = vi.fn();

        select.registerOnTouched(onTouched);
        select.onTriggerFocusOut();

        expect(select.touched()).toBe(true);
        expect(onTouched).toHaveBeenCalledOnce();

        select.touched.set(false);
        onTouched.mockClear();
        Object.assign(select, {
            searchable: () => true,
        });
        select.openMenu();
        select.onTriggerFocusOut();

        expect(select.touched()).toBe(false);
        expect(onTouched).not.toHaveBeenCalled();

        const panel = appendTestElement(document.createElement('div'));
        const searchInput = document.createElement('input');
        const nextControl = appendTestElement(document.createElement('button'));

        panel.append(searchInput);
        panel.addEventListener('focusout', (event) => {
            select.onContentFocusOut(event);
        });
        searchInput.focus();
        nextControl.focus();

        expect(select.touched()).toBe(true);
        expect(onTouched).toHaveBeenCalledOnce();
        expect(select.isOpen()).toBe(false);
    });

    it('does not wrap dropdown keyboard navigation when loop=false', async () => {
        const first = createDropdownItem('first');
        const last = createDropdownItem('last');
        const fixture = TestBed.createComponent(UiDropdownMenuComponent);
        fixture.componentRef.setInput('loop', false);
        await fixture.whenStable();
        const component = fixture.componentInstance;
        component.registerItem(first);
        component.registerItem(last);

        component.highlightLastItem();
        component.moveHighlighted(1);
        expect(component.isItemHighlighted(last.id)).toBe(true);
        component.highlightFirstItem();
        component.moveHighlighted(-1);
        expect(component.isItemHighlighted(first.id)).toBe(true);
    });

    it('uses only the requested popover position when collisions are disabled', () => {
        const content = Object.create(UiPopoverContentComponent.prototype) as unknown as {
            side(): 'bottom';
            align(): 'center';
            sideOffset(): number;
            avoidCollisions(): boolean;
            allowCrossAxisFallback(): boolean;
            createPositions(): ConnectedPosition[];
        };

        Object.assign(content, {
            side: () => 'bottom',
            direction: () => 'ltr',
            alignOffset: () => 0,
            align: () => 'center',
            sideOffset: () => 8,
            avoidCollisions: () => false,
            allowCrossAxisFallback: () => true,
        });

        expect(content.createPositions()).toHaveLength(1);
    });

    it('updates an existing popover strategy when position inputs change', () => {
        let side: 'top' | 'bottom' = 'bottom';
        let align: 'start' | 'center' = 'center';
        let sideOffset = 8;
        let collisionPadding = 12;
        let avoidCollisions = true;
        const strategy = {
            setOrigin: vi.fn(),
            withPush: vi.fn(),
            withPositions: vi.fn(),
            withViewportMargin: vi.fn(),
        };
        strategy.setOrigin.mockReturnValue(strategy);
        strategy.withPush.mockReturnValue(strategy);
        strategy.withPositions.mockReturnValue(strategy);
        strategy.withViewportMargin.mockReturnValue(strategy);

        const content = Object.create(UiPopoverContentComponent.prototype) as unknown as {
            side(): typeof side;
            align(): typeof align;
            sideOffset(): number;
            collisionPadding(): number;
            avoidCollisions(): boolean;
            allowCrossAxisFallback(): boolean;
            positionStrategy: typeof strategy;
            updatePositionStrategy(): void;
        };

        Object.assign(content, {
            side: () => side,
            direction: () => 'ltr',
            alignOffset: () => 0,
            popover: { getTriggerElement: () => document.createElement('button') },
            align: () => align,
            sideOffset: () => sideOffset,
            collisionPadding: () => collisionPadding,
            avoidCollisions: () => avoidCollisions,
            allowCrossAxisFallback: () => false,
            positionStrategy: strategy,
        });

        content.updatePositionStrategy();
        strategy.withPositions.mockClear();
        strategy.withViewportMargin.mockClear();

        side = 'top';
        align = 'start';
        sideOffset = 16;
        collisionPadding = 24;
        avoidCollisions = false;
        content.updatePositionStrategy();

        expect(strategy.withPositions).toHaveBeenCalled();
        expect(strategy.withViewportMargin).toHaveBeenCalledWith(24);

        const positions = strategy.withPositions.mock.calls.at(-1)?.[0] as ConnectedPosition[] | undefined;
        expect(positions).toHaveLength(1);
        expect(positions?.[0]).toMatchObject({
            originX: 'start',
            originY: 'top',
            overlayX: 'start',
            overlayY: 'bottom',
            offsetY: -16,
        });
    });
});
