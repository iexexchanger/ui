import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import {
    UiCommandComponent,
    UiCommandItemComponent,
    UiCommandListComponent,
    UiCommandSeparatorComponent,
} from '@ui/components/command';

/**
 * Render a large list with a separator every ten commands. Items retain their identity across
 * reorders and use the built-in Command filter.
 */
@Component({
    imports: [
        UiCommandComponent,
        UiCommandItemComponent,
        UiCommandListComponent,
        UiCommandSeparatorComponent,
    ],
    template: `
        <ui-command [search]="search()">
            <ui-command-list>
                @for (item of items(); track item; let index = $index) {
                    <ui-command-item [value]="item">{{ item }}</ui-command-item>
                    @if ((index + 1) % 10 === 0 && index < items().length - 1) {
                        <ui-command-separator />
                    }
                }
            </ui-command-list>
        </ui-command>
    `,
})
class CommandSeparatorListHost {
    readonly items = signal(Array.from({ length: 1000 }, (_, index) => `item-${index}`));
    readonly search = signal('');
}

/**
 * Exercise external styles, nested groups, and reordered nodes. Content markers let us test the
 * separator in isolation.
 */
@Component({
    imports: [UiCommandSeparatorComponent],
    styles: [
        `
            .externally-hidden {
                display: none;
            }
        `,
    ],
    template: `
        <section [hidden]="ancestorHidden()" [style.display]="ancestorDisplay()">
            <div data-slot="command-list">
                <div
                    data-slot="command-item"
                    data-name="first"
                    [hidden]="firstHidden()"
                    [style.display]="firstDisplay()"
                    [class.externally-hidden]="firstClassHidden()"
                >
                    Первая
                </div>
                @if (outerSeparator()) {
                    <ui-command-separator data-name="outer" />
                }
                <div data-slot="command-group" [hidden]="groupHidden()">
                    <div>
                        @for (entry of entries(); track entry) {
                            @if (entry.startsWith('separator')) {
                                <ui-command-separator [attr.data-name]="entry" />
                            } @else {
                                <div data-slot="command-item">{{ entry }}</div>
                            }
                        }
                    </div>
                </div>
            </div>
        </section>
    `,
})
class CommandSeparatorVisibilityHost {
    readonly ancestorHidden = signal(false);
    readonly ancestorDisplay = signal<string | null>(null);
    readonly firstHidden = signal(false);
    readonly firstDisplay = signal<string | null>(null);
    readonly firstClassHidden = signal(false);
    readonly groupHidden = signal(false);
    readonly outerSeparator = signal(true);
    readonly entries = signal(['left', 'separator-first', 'middle', 'separator-last', 'right']);
}

/**
 * Find a separator by its semantic label and return a strongly typed DOM element.
 *
 * @param root Test host root.
 * @param name Separator label in the fixture.
 * @returns The matching separator.
 * @throws If the template lacks the requested separator.
 */
function namedSeparator(root: HTMLElement, name: string): HTMLElement {
    const separator = root.querySelector<HTMLElement>(`ui-command-separator[data-name="${name}"]`);
    if (!separator) {
        throw new Error(`Missing separator named ${name}.`);
    }
    return separator;
}

/**
 * Read the separators from the rendered fixture.
 *
 * @param element Host root.
 * @returns Separators in current DOM order.
 */
function separators(element: HTMLElement): readonly HTMLElement[] {
    return Array.from(element.querySelectorAll<HTMLElement>('ui-command-separator'));
}

/**
 * Wait for Angular to render and for the next MutationObserver notification. Native DOM mutations
 * arrive in a separate microtask after rendering.
 *
 * @typeParam T Host component type.
 * @param fixture Angular fixture under test.
 */
async function stabilizeSeparators<T>(fixture: ComponentFixture<T>): Promise<void> {
    await fixture.whenStable();
    await Promise.resolve();
    await fixture.whenStable();
}

describe('CommandSeparator visibility and performance', () => {
    it('accounts for hidden, inline display, and CSS classes on adjacent content', async () => {
        const fixture = TestBed.createComponent(CommandSeparatorVisibilityHost);
        await stabilizeSeparators(fixture);
        const root: HTMLElement = fixture.nativeElement;
        const outer = namedSeparator(root, 'outer');
        expect(outer.style.display).not.toBe('none');

        for (const hiddenState of [
            fixture.componentInstance.firstHidden,
            fixture.componentInstance.firstClassHidden,
        ]) {
            hiddenState.set(true);
            await stabilizeSeparators(fixture);
            expect(outer.style.display).toBe('none');
            hiddenState.set(false);
            await stabilizeSeparators(fixture);
            expect(outer.style.display).not.toBe('none');
        }
        fixture.componentInstance.firstDisplay.set('none');
        await stabilizeSeparators(fixture);
        expect(outer.style.display).toBe('none');
        fixture.componentInstance.firstDisplay.set(null);
        await stabilizeSeparators(fixture);
        expect(outer.style.display).not.toBe('none');
    });

    it('updates nested separators when a group or ancestor becomes hidden', async () => {
        const fixture = TestBed.createComponent(CommandSeparatorVisibilityHost);
        await stabilizeSeparators(fixture);
        const root: HTMLElement = fixture.nativeElement;
        expect(separators(root).every((separator) => separator.style.display !== 'none')).toBe(
            true,
        );
        fixture.componentInstance.groupHidden.set(true);
        await stabilizeSeparators(fixture);
        expect(separators(root).every((separator) => separator.style.display === 'none')).toBe(
            true,
        );
        fixture.componentInstance.groupHidden.set(false);
        await stabilizeSeparators(fixture);
        expect(separators(root).every((separator) => separator.style.display !== 'none')).toBe(
            true,
        );

        fixture.componentInstance.ancestorHidden.set(true);
        await stabilizeSeparators(fixture);
        expect(separators(root).every((separator) => separator.style.display === 'none')).toBe(
            true,
        );
        fixture.componentInstance.ancestorHidden.set(false);
        await stabilizeSeparators(fixture);
        fixture.componentInstance.ancestorDisplay.set('none');
        await stabilizeSeparators(fixture);
        expect(separators(root).every((separator) => separator.style.display === 'none')).toBe(
            true,
        );
        fixture.componentInstance.ancestorDisplay.set(null);
        await stabilizeSeparators(fixture);
        expect(separators(root).every((separator) => separator.style.display !== 'none')).toBe(
            true,
        );
    });

    it('reacts to external changes to hidden and visibility without an Angular input', async () => {
        const fixture = TestBed.createComponent(CommandSeparatorVisibilityHost);
        await stabilizeSeparators(fixture);
        const root: HTMLElement = fixture.nativeElement;
        const first = root.querySelector<HTMLElement>('[data-name="first"]');
        if (!first) {
            throw new Error('Missing first command.');
        }
        const outer = namedSeparator(root, 'outer');
        first.setAttribute('hidden', '');
        await stabilizeSeparators(fixture);
        expect(outer.style.display).toBe('none');
        first.removeAttribute('hidden');
        await stabilizeSeparators(fixture);
        expect(outer.style.display).not.toBe('none');
        first.style.visibility = 'hidden';
        await stabilizeSeparators(fixture);
        expect(outer.style.display).toBe('none');
        first.style.visibility = 'visible';
        await stabilizeSeparators(fixture);
        expect(outer.style.display).not.toBe('none');
    });

    it('preserves separators when tracked nodes move and recalculates boundaries after removal', async () => {
        const fixture = TestBed.createComponent(CommandSeparatorVisibilityHost);
        await stabilizeSeparators(fixture);
        const root: HTMLElement = fixture.nativeElement;
        const first = namedSeparator(root, 'separator-first');
        const last = namedSeparator(root, 'separator-last');
        fixture.componentInstance.entries.set([
            'separator-first',
            'left',
            'middle',
            'right',
            'separator-last',
        ]);
        await stabilizeSeparators(fixture);
        expect(namedSeparator(root, 'separator-first')).toBe(first);
        expect(namedSeparator(root, 'separator-last')).toBe(last);
        expect(first.style.display).toBe('none');
        expect(last.style.display).toBe('none');
        fixture.componentInstance.entries.set([
            'left',
            'separator-first',
            'separator-last',
            'right',
        ]);
        await stabilizeSeparators(fixture);
        expect(first.style.display).not.toBe('none');
        expect(last.style.display).not.toBe('none');
        fixture.componentInstance.entries.set(['left', 'separator-first', 'separator-last']);
        await stabilizeSeparators(fixture);
        expect(first.style.display).toBe('none');
        expect(last.style.display).toBe('none');
    });

    it('isolates adjacent lists and disconnects observers on destroy', async () => {
        const nativeObserve = window.MutationObserver.prototype.observe;
        const nativeDisconnect = window.MutationObserver.prototype.disconnect;
        const observers = new Set<MutationObserver>();
        const observe = vi
            .spyOn(window.MutationObserver.prototype, 'observe')
            .mockImplementation(function (
                this: MutationObserver,
                target: Node,
                options?: MutationObserverInit,
            ): void {
                observers.add(this);
                nativeObserve.call(this, target, options);
            });
        const disconnect = vi
            .spyOn(window.MutationObserver.prototype, 'disconnect')
            .mockImplementation(function (this: MutationObserver): void {
                observers.delete(this);
                nativeDisconnect.call(this);
            });
        const first = TestBed.createComponent(CommandSeparatorVisibilityHost);
        const second = TestBed.createComponent(CommandSeparatorVisibilityHost);
        try {
            await stabilizeSeparators(first);
            await stabilizeSeparators(second);
            expect(observers.size).toBe(2);
            first.componentInstance.ancestorHidden.set(true);
            await stabilizeSeparators(first);
            await stabilizeSeparators(second);
            const firstRoot: HTMLElement = first.nativeElement;
            const secondRoot: HTMLElement = second.nativeElement;
            expect(
                separators(firstRoot).every((separator) => separator.style.display === 'none'),
            ).toBe(true);
            expect(
                separators(secondRoot).every((separator) => separator.style.display !== 'none'),
            ).toBe(true);
            first.componentInstance.outerSeparator.set(false);
            first.componentInstance.entries.set(['left', 'right']);
            await stabilizeSeparators(first);
            expect(observers.size).toBe(1);
            first.componentInstance.entries.set(['left', 'separator-first', 'right']);
            first.componentInstance.ancestorHidden.set(false);
            await stabilizeSeparators(first);
            expect(observers.size).toBe(2);
            expect(namedSeparator(firstRoot, 'separator-first').style.display).not.toBe('none');
            first.destroy();
            expect(observers.size).toBe(1);
            second.destroy();
            expect(observers.size).toBe(0);
        } finally {
            first.destroy();
            second.destroy();
            observe.mockRestore();
            disconnect.mockRestore();
        }
    });

    it('keeps initial separators hidden on the server without creating a DOM observer', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
        });
        const observe = vi.spyOn(window.MutationObserver.prototype, 'observe');
        try {
            const fixture = TestBed.createComponent(CommandSeparatorVisibilityHost);
            await stabilizeSeparators(fixture);
            const root: HTMLElement = fixture.nativeElement;
            expect(separators(root).every((separator) => separator.style.display === 'none')).toBe(
                true,
            );
            expect(observe).not.toHaveBeenCalled();
        } finally {
            observe.mockRestore();
        }
    });

    it('filters 1,000 commands with separators using a linear number of style reads', async () => {
        const nativeGetComputedStyle = window.getComputedStyle.bind(window);
        let styleReads = 0;
        /**
         * Count style reads without retaining arguments for the entire list. Inline display
         * reflects filtering because this fixture has no CSS overrides.
         */
        window.getComputedStyle = (
            element: Element,
            pseudoElement?: string | null,
        ): CSSStyleDeclaration => {
            styleReads += 1;
            if (
                element instanceof HTMLElement &&
                element.getAttribute('data-slot') === 'command-item'
            ) {
                return element.style;
            }
            return nativeGetComputedStyle(element, pseudoElement);
        };

        const fixture = TestBed.createComponent(CommandSeparatorListHost);

        try {
            await stabilizeSeparators(fixture);
            const root: HTMLElement = fixture.nativeElement;
            expect(separators(root)).toHaveLength(99);
            expect(separators(root).every((separator) => separator.style.display !== 'none')).toBe(
                true,
            );
            styleReads = 0;
            fixture.componentInstance.search.set('item-999');
            await stabilizeSeparators(fixture);
            const visibleCommands = Array.from(
                root.querySelectorAll<HTMLElement>('ui-command-item'),
            ).filter((item) => item.style.display !== 'none');
            expect(visibleCommands.map((item) => item.textContent?.trim())).toEqual(['item-999']);
            expect(separators(root).every((separator) => separator.style.display === 'none')).toBe(
                true,
            );
            expect(styleReads).toBeLessThanOrEqual(8_100);
        } finally {
            window.getComputedStyle = nativeGetComputedStyle;
            fixture.destroy();
        }
    });
});
