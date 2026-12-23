import { APP_BASE_HREF, Location } from '@angular/common';
import { Component, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { createDesignerState, type DesignerChoices, type DesignerState } from './state';

/**
 * Exercises an interface with distinct sets of options and no string index signature.
 */
interface Settings {
    readonly font: 'geist' | 'arial' | 'times';
    readonly size: '14' | '16' | '18';
    readonly item: 'article' | 'chat';
}

const defaults: Settings = { font: 'geist', size: '16', item: 'article' };
const choices: DesignerChoices<Settings> = {
    font: ['geist', 'arial', 'times'],
    size: ['14', '16', '18'],
    item: ['article', 'chat'],
};

/**
 * Makes shuffle tests deterministic without replacing global functions.
 */
function makeEditor(): DesignerState<Settings> {
    return TestBed.runInInjectionContext(() =>
        createDesignerState<Settings>(defaults, choices, () => 0),
    );
}

/**
 * Creates the model in the route context and renders its settings without manual
 * synchronization. Retain the previous instance to verify cleanup.
 */
@Component({ template: '<output>{{ editor.value().font }}</output>' })
class StudioPage {
    readonly editor = createDesignerState<Settings>(defaults, choices);
}

describe('Editor history', () => {
    it('can undo resetting an inherited profile even when the visible fields match defaults', () => {
        TestBed.inject(Location).replaceState('/create');
        const editor = TestBed.runInInjectionContext(() =>
            createDesignerState<Settings>(defaults, choices, Math.random, { font: defaults.font }),
        );
        editor.reset();
        expect(editor.canUndo()).toBe(true);
        editor.undo();
        expect(editor.canRedo()).toBe(true);
        expect(editor.importUrl('/create')).toBe(true);
        expect(editor.canRedo()).toBe(false);
        expect(editor.canUndo()).toBe(true);
    });

    it('distinguishes an explicit URL recipe from settings inherited across routes', () => {
        const location = TestBed.inject(Location);
        location.replaceState('/create?font=times');
        const editor = TestBed.runInInjectionContext(() =>
            createDesignerState<Settings>(defaults, choices, Math.random, { font: 'arial' }),
        );
        expect(editor.hasInitialRecipe).toBe(true);
        expect(editor.committed().font).toBe('times');
        location.replaceState('/typeset?lang=en');
        const inherited = TestBed.runInInjectionContext(() =>
            createDesignerState<Settings>(defaults, choices, Math.random, { font: 'arial' }),
        );
        expect(inherited.hasInitialRecipe).toBe(false);
        expect(inherited.committed().font).toBe('arial');
    });

    it('records multiple fields in one step, skips duplicates, and discards the previous redo branch', () => {
        const editor = makeEditor();
        expect(editor.canUndo()).toBe(false);
        editor.patch({ font: 'arial', size: '18' });
        editor.patch({ font: 'arial' });
        expect(editor.canUndo()).toBe(true);
        editor.undo();
        expect(editor.value()).toEqual(defaults);
        expect(editor.canUndo()).toBe(false);
        expect(editor.canRedo()).toBe(true);
        editor.redo();
        expect(editor.value()).toEqual({ ...defaults, font: 'arial', size: '18' });
        editor.undo();
        editor.patch({ item: 'chat' });
        expect(editor.canRedo()).toBe(false);
        editor.redo();
        expect(editor.value()).toEqual({ ...defaults, item: 'chat' });
        editor.reset();
        expect(editor.value()).toEqual(defaults);
        editor.undo();
        expect(editor.value().item).toBe('chat');
    });

    it('keeps previews out of saved settings and history', () => {
        const editor = makeEditor();
        editor.preview({ font: 'times' });
        expect(editor.value().font).toBe('times');
        expect(editor.committed()).toEqual(defaults);
        expect(editor.canUndo()).toBe(false);
        editor.preview({ size: '18' });
        expect(editor.value()).toEqual({ ...defaults, size: '18' });
        editor.preview(null);
        expect(editor.value()).toEqual(defaults);
        editor.preview({ font: 'times' });
        editor.patch({ size: '14' });
        expect(editor.value()).toEqual({ ...defaults, size: '14' });
        editor.preview({ font: 'times' });
        editor.undo();
        expect(editor.value()).toEqual(defaults);
    });

    it('applies locks, allowed options, and explicit key lists only when shuffling', () => {
        const editor = makeEditor();
        editor.toggleLock('size');
        expect(editor.locked().has('size')).toBe(true);
        editor.randomize(['size', 'font'], { font: ['times'] });
        expect(editor.value()).toEqual({ ...defaults, font: 'times' });
        editor.undo();
        expect(editor.value()).toEqual(defaults);
        expect(editor.locked().has('size')).toBe(true);
        editor.patch({ size: '18' });
        expect(editor.value().size).toBe('18');
        editor.toggleLock('size');
        editor.randomize(['size']);
        expect(editor.value().size).toBe('14');
    });

    it('rejects unsupported values and unrelated fields', () => {
        const editor = makeEditor();
        const malformed = { size: '16', extra: 'text' } as const;
        editor.patch(malformed);
        expect(editor.value()).toEqual(defaults);
        const wide = TestBed.runInInjectionContext(() =>
            createDesignerState<{ font: string }>({ font: 'geist' }, { font: ['geist', 'arial'] }),
        );
        wide.patch({ font: 'unknown' });
        expect(wide.canUndo()).toBe(false);
        wide.preview({ font: 'unknown' });
        expect(wide.value().font).toBe('geist');
        wide.randomize(['font'], { font: ['unknown'] });
        expect(wide.value().font).toBe('geist');
    });
});

describe('Editor links', () => {
    it('preserves the project when an empty query has no editor path', () => {
        const location = TestBed.inject(Location);
        location.replaceState('/create?font=times');
        const editor = makeEditor();
        for (const source of ['?', ' ?#sample ', '#sample']) {
            expect(editor.importUrl(source)).toBe(false);
            expect(editor.committed().font).toBe('times');
            expect(editor.canUndo()).toBe(false);
            expect(location.path(true)).toBe('/create?font=times');
        }
        expect(editor.importUrl('?size=18')).toBe(true);
        expect(editor.committed().size).toBe('18');
        expect(editor.importUrl('/create')).toBe(true);
        expect(editor.committed()).toEqual(defaults);
    });

    it('accepts a trailing slash only for the same route under the base href', () => {
        TestBed.configureTestingModule({
            providers: [{ provide: APP_BASE_HREF, useValue: '/showcase/' }],
        });
        const location = TestBed.inject(Location);
        location.replaceState('/create?lang=en#settings');
        const editor = makeEditor();
        expect(editor.importUrl('/showcase/typeset/?font=times')).toBe(false);
        expect(editor.importUrl('/other/create/?font=times')).toBe(false);
        expect(editor.importUrl('/showcase/create/?font=times')).toBe(true);
        expect(editor.committed().font).toBe('times');
        expect(location.path(true)).toBe('/create?lang=en&font=times#settings');
    });

    it('applies valid settings on first load without adding an undo step', () => {
        const location = TestBed.inject(Location);
        location.replaceState(
            '/typeset?font=times&size=900&item=chat&item=article&preview=1#sample',
        );
        const editor = makeEditor();
        expect(editor.committed()).toEqual({ ...defaults, font: 'times' });
        expect(editor.canUndo()).toBe(false);
        const shared = new URL(editor.shareUrl());
        expect(shared.pathname).toBe('/typeset');
        expect(shared.searchParams.get('preview')).toBe('1');
        expect(shared.searchParams.has('item')).toBe(false);
        expect(shared.searchParams.has('size')).toBe(false);
        expect(shared.hash).toBe('#sample');
    });

    it('removes rejected values from the URL on reset without adding an undo step', () => {
        const location = TestBed.inject(Location);
        const state = { navigationId: 17 };
        location.replaceState('/typeset?size=999&font=arial&font=times&lang=en#sample', '', state);
        const editor = makeEditor();
        expect(editor.committed()).toEqual(defaults);
        editor.reset();
        expect(location.path(true)).toBe('/typeset?lang=en#sample');
        expect(location.getState()).toEqual(state);
        expect(editor.canUndo()).toBe(false);
        expect(editor.canRedo()).toBe(false);
    });

    it('replaces the URL while preserving unrelated keys, the fragment, and Angular history state', () => {
        const location = TestBed.inject(Location);
        const state = { navigationId: 7 };
        location.replaceState('/typeset?preview=1#sample', '', state);
        const replace = vi.spyOn(location, 'replaceState');
        const editor = makeEditor();
        editor.preview({ font: 'times' });
        expect(replace).not.toHaveBeenCalled();
        expect(new URL(editor.shareUrl()).search).toBe('?preview=1');
        editor.patch({ font: 'times', size: '18' });
        editor.patch({ font: 'times' });
        expect(replace).toHaveBeenCalledOnce();
        expect(location.path(true)).toBe('/typeset?preview=1&font=times&size=18#sample');
        expect(location.getState()).toEqual(state);
        editor.undo();
        expect(location.path(true)).toBe('/typeset?preview=1#sample');
        editor.redo();
        expect(new URL(editor.shareUrl()).searchParams.get('size')).toBe('18');
        location.replaceState('/typeset?font=arial&preview=1');
        expect(editor.committed()).toEqual({ ...defaults, font: 'arial' });
        replace.mockRestore();
    });

    it('imports the entire configuration in one step without following the supplied URL', () => {
        const location = TestBed.inject(Location);
        location.replaceState('/create?size=14&lang=en');
        const editor = makeEditor();
        expect(editor.importUrl('https://example.org/create?font=arial&lang=fr')).toBe(true);
        expect(editor.committed()).toEqual({ ...defaults, font: 'arial' });
        expect(location.path(true)).toBe('/create?lang=en&font=arial');
        editor.undo();
        expect(editor.committed()).toEqual({ ...defaults, size: '14' });
        for (const source of [
            'bad input',
            '/typeset?size=14',
            '?font=unknown',
            '?font=arial&font=times',
            '?other=1',
            '?size=16&font=invalid',
        ]) {
            expect(editor.importUrl(source)).toBe(false);
        }
        expect(editor.canRedo()).toBe(true);
        expect(editor.importUrl('/create')).toBe(true);
        expect(editor.committed()).toEqual(defaults);
    });

    it('handles a base href and in-page navigation and removes its listener on route changes', async () => {
        TestBed.configureTestingModule({
            providers: [
                { provide: APP_BASE_HREF, useValue: '/showcase/' },
                provideRouter([
                    { path: 'create', component: StudioPage },
                    { path: 'typeset', component: StudioPage },
                ]),
            ],
        });
        const harness = await RouterTestingHarness.create();
        const first = await harness.navigateByUrl('/create?font=arial', StudioPage);
        await harness.fixture.whenStable();
        expect(first.editor.committed().font).toBe('arial');
        expect(first.editor.canUndo()).toBe(false);
        first.editor.patch({ font: 'times' });
        await harness.fixture.whenStable();
        expect(harness.routeNativeElement?.textContent).toBe('times');
        expect(new URL(first.editor.shareUrl()).pathname).toBe('/showcase/create');
        await harness.navigateByUrl('/create?font=geist&preview=1', StudioPage);
        await harness.fixture.whenStable();
        expect(first.editor.value().font).toBe('geist');
        expect(new URL(first.editor.shareUrl()).search).toBe('?preview=1');
        await harness.navigateByUrl('/typeset?font=times', StudioPage);
        const third = await harness.navigateByUrl('/create?font=arial', StudioPage);
        await harness.fixture.whenStable();
        expect(third.editor.value().font).toBe('arial');
        expect(first.editor.value().font).toBe('geist');
    });

    it('reads initial settings on the server without browser subscriptions or history writes', () => {
        TestBed.configureTestingModule({
            providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
        });
        const location = TestBed.inject(Location);
        location.replaceState('/typeset?font=arial');
        const onChange = vi.spyOn(location, 'onUrlChange');
        const replace = vi.spyOn(location, 'replaceState');
        const first = makeEditor();
        const second = makeEditor();
        expect(first.value().font).toBe('arial');
        first.patch({ font: 'times' });
        expect(second.value().font).toBe('arial');
        expect(first.value().font).toBe('times');
        expect(onChange).not.toHaveBeenCalled();
        expect(replace).not.toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    it('builds an absolute link on the server without reading the unsupported baseURI property', () => {
        TestBed.configureTestingModule({
            providers: [
                { provide: PLATFORM_ID, useValue: 'server' },
                { provide: APP_BASE_HREF, useValue: '/showcase/' },
            ],
        });
        const location = TestBed.inject(Location);
        location.replaceState('/typeset?font=times');
        // Reading this property throws in the server DOM.
        const base = vi.spyOn(document, 'baseURI', 'get').mockImplementation(() => {
            throw new Error('NotYetImplemented');
        });
        try {
            const editor = makeEditor();
            expect(editor.shareUrl()).toBe(
                document.location.origin + '/showcase/typeset?font=times',
            );
        } finally {
            base.mockRestore();
        }
    });

    it('restores an editor link with default settings and an unrelated parameter', () => {
        const location = TestBed.inject(Location);
        location.replaceState('/typeset?preview=1#sample');
        const editor = makeEditor();
        const original = editor.shareUrl();
        editor.patch({ font: 'times' });
        expect(editor.importUrl(original)).toBe(true);
        expect(editor.committed()).toEqual(defaults);
        expect(editor.shareUrl()).toBe(original);
    });
});
