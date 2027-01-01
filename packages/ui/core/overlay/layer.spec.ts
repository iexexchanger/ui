import {registerUiLayer, uiLayerContainsNode, uiLayerOwnsEvent} from '@ui/core/overlay';

const layerEvents = ['pointerdown', 'mousedown', 'click', 'keydown', 'focusin', 'focusout'] as const;

describe('Overlay layer focus event ownership', () => {
    it.each(['focusin', 'focusout'] as const)(
        'preserves the %s owner when the child layer closes synchronously',
        (type) => {
            // Portals are DOM siblings. Registration order determines their logical nesting.
            const documentRef = document.implementation.createHTMLDocument('Layers');
            const parent = documentRef.createElement('section');
            const child = documentRef.createElement('section');
            const target = documentRef.createElement('input');
            const parentTarget = documentRef.createElement('input');
            parent.append(parentTarget);
            child.append(target);
            documentRef.body.append(parent, child);
            const releaseParent = registerUiLayer(parent);
            const releaseChild = registerUiLayer(child);
            const parentOwnership: boolean[] = [];
            let childOwnedBeforeRelease = false;
            let childOwnedAfterRelease = false;
            let parentOwnedAfterRelease = true;

            target.addEventListener(type, (event) => {
                childOwnedBeforeRelease = uiLayerOwnsEvent(event, child);
                releaseChild();
                childOwnedAfterRelease = uiLayerOwnsEvent(event, child);
                parentOwnedAfterRelease = uiLayerOwnsEvent(event, parent);
            }, {once: true});
            documentRef.addEventListener(type, (event) => {
                parentOwnership.push(uiLayerOwnsEvent(event, parent));
            });

            try {
                const original = new FocusEvent(type, {bubbles: true, relatedTarget: parentTarget});
                target.dispatchEvent(original);

                expect(childOwnedBeforeRelease).toBe(true);
                expect(childOwnedAfterRelease).toBe(true);
                expect(parentOwnedAfterRelease).toBe(false);
                expect(parentOwnership).toEqual([false]);

                // A new event belongs to the new top layer. Finishing the previous event must not
                // pass it to the same parent.
                const next = new FocusEvent(type, {bubbles: true, relatedTarget: parentTarget});
                target.dispatchEvent(next);
                expect(parentOwnership).toEqual([false, true]);
                expect(uiLayerOwnsEvent(next, parent)).toBe(true);
                expect(uiLayerOwnsEvent(next, child)).toBe(false);
                expect(uiLayerOwnsEvent(original, parent)).toBe(false);
            } finally {
                releaseChild();
                releaseParent();
            }
        },
    );

    it('keeps each key with its captured owner across close, reopen and final release', () => {
        const doc = document.implementation.createHTMLDocument('Keyboard ownership');
        const parent = doc.createElement('section');
        const child = doc.createElement('section');
        doc.body.append(parent, child);
        let open = true;
        const releaseParent = registerUiLayer(parent);
        const releaseChild = registerUiLayer(child, undefined, () => open);
        const first = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
        const second = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });

        try {
            child.addEventListener('keydown', () => {
                open = false;
            }, { once: true });
            child.dispatchEvent(first);
            expect(uiLayerOwnsEvent(first, child)).toBe(true);
            expect(uiLayerOwnsEvent(first, parent)).toBe(false);

            parent.dispatchEvent(second);
            expect(uiLayerOwnsEvent(second, parent)).toBe(true);
            expect(uiLayerOwnsEvent(second, child)).toBe(false);
            expect(uiLayerOwnsEvent(new PointerEvent('pointerdown'), child)).toBe(true);

            open = true;
            expect(uiLayerOwnsEvent(new KeyboardEvent('keydown'), child)).toBe(true);
            expect(uiLayerOwnsEvent(second, parent)).toBe(true);
            releaseChild();
            expect(uiLayerOwnsEvent(first, child)).toBe(true);
            expect(uiLayerOwnsEvent(new KeyboardEvent('keydown'), parent)).toBe(true);
        } finally {
            releaseChild();
            releaseParent();
        }
    });

    it('removes the last document capture listeners exactly once and reinstalls them on reopen', () => {
        const documentRef = document.implementation.createHTMLDocument('Layer cleanup');
        const parent = documentRef.createElement('section');
        const child = documentRef.createElement('section');
        documentRef.body.append(parent, child);
        const add = vi.spyOn(documentRef, 'addEventListener');
        const remove = vi.spyOn(documentRef, 'removeEventListener');
        const releaseParent = registerUiLayer(parent);
        const releaseChild = registerUiLayer(child);
        let releaseReopened: (() => void) | undefined;

        try {
            expect(add).toHaveBeenCalledTimes(layerEvents.length);
            for (const type of layerEvents) {
                expect(add).toHaveBeenCalledWith(type, expect.any(Function), true);
            }

            releaseChild();
            releaseChild();
            expect(remove).not.toHaveBeenCalled();
            releaseParent();
            releaseParent();
            expect(remove).toHaveBeenCalledTimes(layerEvents.length);
            for (const [type, callback, capture] of add.mock.calls) {
                expect(remove).toHaveBeenCalledWith(type, callback, capture);
            }

            releaseReopened = registerUiLayer(parent);
            expect(add).toHaveBeenCalledTimes(layerEvents.length * 2);
            releaseReopened();
            releaseReopened();
            expect(remove).toHaveBeenCalledTimes(layerEvents.length * 2);
        } finally {
            releaseReopened?.();
            releaseChild();
            releaseParent();
            add.mockRestore();
            remove.mockRestore();
        }
    });
});

describe('Logical ownership of anchored overlay panels', () => {
    it('follows nested anchors without affecting an independent window', () => {
        const documentRef = document.implementation.createHTMLDocument('Layer ancestry');
        const owner = documentRef.createElement('section');
        const anchor = documentRef.createElement('button');
        owner.append(anchor);
        const child = documentRef.createElement('section');
        const nestedAnchor = documentRef.createElement('button');
        child.append(nestedAnchor);
        const grandchild = documentRef.createElement('section');
        const action = documentRef.createElement('button');
        grandchild.append(action);
        const independent = documentRef.createElement('section');
        const independentAction = documentRef.createElement('button');
        independent.append(independentAction);
        documentRef.body.append(owner, child, grandchild, independent);
        const releaseOwner = registerUiLayer(owner);
        const releaseChild = registerUiLayer(child, () => anchor);
        const releaseGrandchild = registerUiLayer(grandchild, () => nestedAnchor);
        const releaseIndependent = registerUiLayer(independent);
        try {
            expect(uiLayerContainsNode(owner, anchor)).toBe(true);
            expect(uiLayerContainsNode(owner, action)).toBe(true);
            expect(uiLayerContainsNode(owner, independentAction)).toBe(false);
            releaseGrandchild();
            expect(uiLayerContainsNode(owner, action)).toBe(false);
        } finally {
            releaseIndependent();
            releaseGrandchild();
            releaseChild();
            releaseOwner();
        }
    });

    it('keeps a window independent inside its owner’s custom overlay container', () => {
        const documentRef = document.implementation.createHTMLDocument('Nested overlay container');
        const owner = documentRef.createElement('section');
        const independent = documentRef.createElement('section');
        const action = documentRef.createElement('button');
        independent.append(action);
        owner.append(independent);
        documentRef.body.append(owner);
        const releaseOwner = registerUiLayer(owner);
        const releaseIndependent = registerUiLayer(independent);
        try {
            expect(owner.contains(action)).toBe(true);
            expect(uiLayerContainsNode(owner, action)).toBe(false);
            expect(uiLayerContainsNode(independent, action)).toBe(true);
        } finally {
            releaseIndependent();
            releaseOwner();
        }
    });

    it('picks up a replacement anchor without registering the panel again', () => {
        const documentRef = document.implementation.createHTMLDocument('Live layer anchor');
        const owner = documentRef.createElement('section');
        const originalAnchor = documentRef.createElement('button');
        const otherAnchor = documentRef.createElement('button');
        const popup = documentRef.createElement('section');
        const action = documentRef.createElement('button');
        owner.append(originalAnchor);
        popup.append(action);
        documentRef.body.append(owner, otherAnchor, popup);
        let anchor: HTMLElement | null = originalAnchor;
        const release = registerUiLayer(popup, () => anchor);
        try {
            expect(uiLayerContainsNode(owner, action)).toBe(true);
            anchor = otherAnchor;
            expect(uiLayerContainsNode(owner, action)).toBe(false);
            anchor = null;
            expect(uiLayerContainsNode(owner, action)).toBe(false);
        } finally {
            release();
        }
    });

    it('terminates cyclic traversal without claiming external focus', () => {
        const documentRef = document.implementation.createHTMLDocument('Cyclic layer anchors');
        const owner = documentRef.createElement('section');
        const first = documentRef.createElement('section');
        const firstAnchor = documentRef.createElement('button');
        const second = documentRef.createElement('section');
        const secondAnchor = documentRef.createElement('button');
        first.append(firstAnchor);
        second.append(secondAnchor);
        documentRef.body.append(owner, first, second);
        const releaseFirst = registerUiLayer(first, () => secondAnchor);
        const releaseSecond = registerUiLayer(second, () => firstAnchor);
        try {
            expect(uiLayerContainsNode(owner, firstAnchor)).toBe(false);
            expect(uiLayerContainsNode(null, firstAnchor)).toBe(false);
            expect(uiLayerContainsNode(owner, null)).toBe(false);
        } finally {
            releaseSecond();
            releaseFirst();
        }
    });
});
