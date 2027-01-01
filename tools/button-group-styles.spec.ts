import { resolve } from 'node:path';
import { compile } from 'sass';

/**
 * Compile the component's own SCSS so the test exercises the selectors that ship.
 */
const stylesheetPath = resolve(
    import.meta.dirname,
    '../packages/ui/components/button-group/button-group.component.scss',
);
const groupStyles = compile(stylesheetPath).css;
const outerRadius = '12px';

/**
 * Reproduce the public slots with minimal markup and initial borders.
 */
const control = '<button data-slot="button" class="spec-control">Action</button>';

/**
 * Create a group directly in the document without loading the gallery.
 */
function createGroup(
    content: string,
    direction: 'ltr' | 'rtl' = 'ltr',
    orientation = 'horizontal',
): HTMLElement {
    const group = document.createElement('div');
    group.className = 'ui-button-group-root';
    group.dir = direction;
    group.dataset['orientation'] = orientation;
    group.innerHTML = content;
    document.body.append(group);
    return group;
}

/**
 * Fail on a missing element before comparing styles.
 */
function getControl(group: HTMLElement, index: number): HTMLElement {
    const element = group.querySelectorAll<HTMLElement>('.spec-control')[index];
    if (!element) {
        throw new Error(`Missing element ${index} in the test group`);
    }
    return element;
}

/**
 * Read corners clockwise from the top left. Outer corners retain each control's radius. The group
 * changes only the seams.
 */
function radii(element: HTMLElement): readonly string[] {
    const style = getComputedStyle(element);
    return [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
    ].map((value) => (value === '0' ? '0px' : value));
}

describe('Button Group edges in compiled SCSS', () => {
    let stylesheet: HTMLStyleElement;

    beforeAll(() => {
        stylesheet = document.createElement('style');
        stylesheet.textContent = `
            .spec-control {
                border: 1px solid;
                border-top-left-radius: 12px;
                border-top-right-radius: 12px;
                border-bottom-left-radius: 12px;
                border-bottom-right-radius: 12px;
                box-shadow: 0 0 0 3px rgba(0, 100, 100, 0.5);
            }
            .spec-rounded {
                border-top-right-radius: 20px;
                border-bottom-right-radius: 20px;
            }
            ${groupStyles}
        `;
        document.head.append(stylesheet);
    });
    afterEach(() =>
        document.body.querySelectorAll('.ui-button-group-root').forEach((group) => group.remove()),
    );
    afterAll(() => stylesheet.remove());

    it.each(['ltr', 'rtl'] as const)('joins three controls in %s order', (direction) => {
        const group = createGroup(control.repeat(3), direction);
        const first = getControl(group, 0);
        const middle = getControl(group, 1);
        const last = getControl(group, 2);
        expect(radii(first)).toEqual(
            direction === 'ltr' ? ['12px', '0px', '0px', '12px'] : ['0px', '12px', '12px', '0px'],
        );
        expect(radii(middle)).toEqual(['0px', '0px', '0px', '0px']);
        expect(radii(last)).toEqual(
            direction === 'ltr'
                ? ['0px', outerRadius, outerRadius, '0px']
                : [outerRadius, '0px', '0px', outerRadius],
        );
        expect(getComputedStyle(middle)[direction === 'ltr' ? 'borderLeftWidth' : 'borderRightWidth']).toBe(
            '0px',
        );
    });

    it.each(['ltr', 'rtl'] as const)(
        'keeps the group direction %s when the field has the opposite dir',
        (direction) => {
            const opposite = direction === 'ltr' ? 'rtl' : 'ltr';
            const group = createGroup(
                `<input data-slot="input" class="spec-control" dir="${opposite}" />${control}`,
                direction,
            );
            expect(radii(getControl(group, 0))).toEqual(
                direction === 'ltr' ? ['12px', '0px', '0px', '12px'] : ['0px', '12px', '12px', '0px'],
            );
        },
    );

    it('switches from horizontal to vertical edges when orientation changes', () => {
        const group = createGroup(control.repeat(2));
        group.dataset['orientation'] = 'vertical';
        expect(radii(getControl(group, 0))).toEqual(['12px', '12px', '0px', '0px']);
        expect(radii(getControl(group, 1))).toEqual(['0px', '0px', outerRadius, outerRadius]);
        expect(getComputedStyle(getControl(group, 1)).borderTopWidth).toBe('0px');
    });

    it('ignores hidden elements, portals, and internal inputs when finding group edges', () => {
        const group =
            createGroup(`${control}<button data-slot="button" class="spec-control" hidden>Hidden</button>
            <div data-slot="dropdown-menu-portal"></div><div data-slot="popover-content"></div><input type="hidden" />`);
        expect(radii(getControl(group, 0))).toEqual(['12px', outerRadius, outerRadius, '12px']);
        expect(getComputedStyle(getControl(group, 1)).display).toBe('none');
    });

    it('recomputes seams across hidden siblings when a direct Select trigger moves', () => {
        const group = createGroup(`
            <div data-slot="select-content"></div>
            <span data-slot="select-trigger">
                <button class="spec-control">Currency</button>
            </span>
            <button data-slot="button" hidden>Unavailable</button>
            <input type="hidden" />
            ${control}
            <div data-slot="popover-portal"></div>
        `);
        const trigger = getControl(group, 0);
        const action = getControl(group, 1);
        expect(radii(trigger)).toEqual(['12px', '0px', '0px', '12px']);
        expect(radii(action)).toEqual(['0px', '12px', '12px', '0px']);

        group.prepend(action);
        expect(radii(trigger)).toEqual(['0px', '12px', '12px', '0px']);
        expect(radii(action)).toEqual(['12px', '0px', '0px', '12px']);
        expect(getComputedStyle(trigger).borderLeftWidth).toBe('0px');

        action.hidden = true;
        expect(radii(trigger)).toEqual(['12px', '12px', '12px', '12px']);
        expect(getComputedStyle(trigger).borderLeftWidth).toBe('1px');
    });

    it.each(['dropdown-menu', 'popover'] as const)(
        'joins the actual trigger inside the %s wrapper',
        (slot) => {
            const group = createGroup(`${control}<div data-slot="${slot}">
            <button data-slot="${slot}-trigger" class="spec-control">Menu</button></div>`);
            const trigger = getControl(group, 1);
            expect(radii(trigger)).toEqual(['0px', outerRadius, outerRadius, '0px']);
            expect(getComputedStyle(trigger).borderLeftWidth).toBe('0px');
        },
    );

    it('joins the inner Select button while preserving its wrapper', () => {
        const group = createGroup(`${control}<div data-slot="select"><div data-slot="select-trigger">
            <button class="spec-control">Currency</button></div></div>`);
        expect(radii(getControl(group, 1))).toEqual(['0px', outerRadius, outerRadius, '0px']);
    });

    it('preserves the outer edges of nested groups', () => {
        const group = createGroup(
            `<div data-slot="button-group" class="spec-control">Nested group</div>${control}`,
        );
        expect(radii(getControl(group, 0))).toEqual(['12px', '12px', '12px', '12px']);
    });

    it('preserves a custom radius on the outer edge of the last button', () => {
        const group = createGroup(`${control}${control.replace('spec-control', 'spec-control spec-rounded')}`);
        expect(radii(getControl(group, 1))).toEqual(['0px', '20px', '20px', '0px']);
    });

    it('raises the composite trigger wrapper with its focus ring', () => {
        const group = createGroup(`${control}<div data-slot="popover">
            <button data-slot="popover-trigger" class="spec-control">Menu</button></div>`);
        const trigger = getControl(group, 1);
        const wrapper = trigger.parentElement;
        if (!wrapper) {
            throw new Error('The test group is missing its Popover wrapper.');
        }
        trigger.focus();

        expect(getComputedStyle(wrapper).zIndex).toBe('10');
        expect(getComputedStyle(trigger).boxShadow).not.toBe('none');
    });

    it('preserves the focus ring and raises the active button above its neighbors', () => {
        const group = createGroup(control.repeat(2));
        const first = getControl(group, 0);
        first.focus();
        expect(getComputedStyle(first).zIndex).toBe('10');
        expect(getComputedStyle(first).boxShadow).not.toBe('none');
    });
});
