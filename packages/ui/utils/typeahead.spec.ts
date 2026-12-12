import { TestBed } from '@angular/core/testing';
import { UI_TYPEAHEAD_FACTORY, createUiTypeahead, isUiTypeaheadKey } from './typeahead';

describe('Standalone typeahead search', () => {
    afterEach(() => {
        vi.useRealTimers();
        TestBed.resetTestingModule();
    });

    it('searches after the current item, wraps around, and preserves original labels', () => {
        const labels = ['Apple', 'Apricot', 'Banana'];
        const search = createUiTypeahead();
        expect(search('a', labels, -1)).toBe(0);
        expect(search('a', labels, 0)).toBe(1);
        expect(search('a', labels, 1)).toBe(0);
        expect(labels).toEqual(['Apple', 'Apricot', 'Banana']);
        search.reset();
    });

    it('accumulates the query, prefers an exact ll prefix, then cycles through l matches', () => {
        const labels = ['Lime', 'Lemon', 'Llama'];
        const search = createUiTypeahead();
        expect(search('l', labels, -1)).toBe(0);
        expect(search('l', labels, 0)).toBe(2);
        expect(search('l', labels, 2)).toBe(0);
        search.reset();
        expect(search('l', labels, -1)).toBe(0);
        expect(search('e', labels, 0)).toBe(1);
        search.reset();
    });

    it('matches across case and diacritics without reading the browser locale', () => {
        const search = createUiTypeahead();
        expect(search('e', ['Éclair'], -1)).toBe(0);
        search.reset();
        expect(search('É', ['e\u0301clair'], -1)).toBe(0);
        search.reset();
        expect(search('е', ['Ёж'], -1)).toBe(0);
        search.reset();
    });

    it('preserves word boundaries and normalizes whitespace in formatted labels', () => {
        const labels = ['New', '  New   York\nCity '];
        const search = createUiTypeahead();
        let index = -1;
        for (const key of 'new  york') {
            index = search(key, labels, index);
        }
        expect(index).toBe(1);
        search.reset();
    });

    it('ignores a leading space and control keys and returns -1 when no item matches', () => {
        vi.useFakeTimers();
        const search = createUiTypeahead();
        expect(search(' ', ['Alpha'], -1)).toBe(-1);
        expect(search('ArrowDown', ['Alpha'], -1)).toBe(-1);
        expect(search.active()).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
        expect(search('z', ['Alpha'], -1)).toBe(-1);
        expect(search.active()).toBe(true);
        search.reset();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('resets the sequence at the timeout boundary and supports explicit timer cleanup', () => {
        vi.useFakeTimers();
        const search = createUiTypeahead(500);
        expect(search('a', ['Alpha', 'Beta'], -1)).toBe(0);
        vi.advanceTimersByTime(499);
        expect(search.active()).toBe(true);
        vi.advanceTimersByTime(1);
        expect(search.active()).toBe(false);
        expect(search('b', ['Alpha', 'Beta'], 0)).toBe(1);
        expect(vi.getTimerCount()).toBe(1);
        search.reset();
        search.reset();
        expect(search.active()).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('isolates queries across instances and accepts an empty list', () => {
        const first = createUiTypeahead();
        const second = createUiTypeahead();
        expect(first('a', ['Alpha'], -1)).toBe(0);
        expect(second('b', ['Beta'], -1)).toBe(0);
        expect(second('e', [], -1)).toBe(-1);
        first.reset();
        second.reset();
    });

    it('uses the built-in factory by default and supports replacement through DI', () => {
        expect(TestBed.inject(UI_TYPEAHEAD_FACTORY)).toBe(createUiTypeahead);
        TestBed.resetTestingModule();
        const alternative = vi.fn(createUiTypeahead);
        TestBed.configureTestingModule({
            providers: [{ provide: UI_TYPEAHEAD_FACTORY, useValue: alternative }],
        });
        const factory = TestBed.inject(UI_TYPEAHEAD_FACTORY);
        const search = factory(250);
        expect(alternative).toHaveBeenCalledWith(250);
        expect(search('b', ['Beta'], -1)).toBe(0);
        search.reset();
    });

    it.each([
        { options: { key: 'e' }, expected: true },
        { options: { key: 'E', shiftKey: true }, expected: true },
        { options: { key: ' ' }, expected: true },
        { options: { key: 'ArrowDown' }, expected: false },
        { options: { key: 'e', isComposing: true }, expected: false },
        { options: { key: 'e', keyCode: 229 }, expected: false },
        { options: { key: 'e', ctrlKey: true }, expected: false },
        { options: { key: 'e', metaKey: true }, expected: false },
        { options: { key: 'e', altKey: true }, expected: false },
    ])('recognizes printable key input for $options', ({ options, expected }) => {
        const event = new KeyboardEvent('keydown', { cancelable: true, ...options });
        expect(isUiTypeaheadKey(event)).toBe(expected);
        event.preventDefault();
        expect(isUiTypeaheadKey(event)).toBe(false);
    });
});
