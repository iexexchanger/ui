import { acquireBodyScrollLock, createBodyScrollLockStrategy } from './body-scroll-lock';

describe('acquireBodyScrollLock', () => {
    it('avoids layout reads and style changes on a server document without a window', () => {
        const serverDocument = document.implementation.createHTMLDocument('SSR');
        serverDocument.body.style.overflow = 'clip';
        const measure = vi
            .spyOn(serverDocument.documentElement, 'getBoundingClientRect')
            .mockImplementation(() => {
                throw new Error('Server documents have no layout.');
            });
        expect(acquireBodyScrollLock(serverDocument)).toBeNull();
        expect(measure).not.toHaveBeenCalled();
        expect(serverDocument.body.style.overflow).toBe('clip');
    });
    afterEach(() => {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
    });

    it('shares scroll locking between CDK and a template layer and supports reactivation', () => {
        document.body.style.overflow = 'clip';
        const strategy = createBodyScrollLockStrategy(document);
        const releaseTemplate = acquireBodyScrollLock(document);
        try {
            strategy.enable();
            strategy.enable();
            strategy.disable();
            expect(document.body.style.overflow).toBe('clip');
            strategy.enable();
            releaseTemplate?.();
            expect(document.body.style.overflow).toBe('clip');
            strategy.disable();
            strategy.disable();
            expect(document.body.style.overflow).toBe('clip');
        } finally {
            releaseTemplate?.();
            strategy.disable();
        }
    });

    it('keeps the body locked until every overlay lease is released', () => {
        const releaseDialog = acquireBodyScrollLock(document);
        const releaseDrawer = acquireBodyScrollLock(document);

        expect(document.body.style.overflow).toBe('clip');

        releaseDialog?.();
        expect(document.body.style.overflow).toBe('clip');

        releaseDrawer?.();
        expect(document.body.style.overflow).toBe('');
    });

    it('restores the previous overflow and makes release idempotent', () => {
        document.body.style.overflow = 'clip';
        const release = acquireBodyScrollLock(document);

        expect(document.body.style.overflow).toBe('clip');

        release?.();
        release?.();

        expect(document.body.style.overflow).toBe('clip');
    });
});

describe('Root scroll locking', () => {
    it('preserves an independent body scroll container and restores its previous overflow', () => {
        document.documentElement.style.overflow = 'auto';
        document.body.style.overflow = 'auto';
        const release = acquireBodyScrollLock(document);
        try {
            expect(document.body.style.overflow).toBe('hidden');
            expect(document.documentElement.style.overflow).toBe('hidden');
            release?.();
            expect(document.body.style.overflow).toBe('auto');
            expect(document.documentElement.style.overflow).toBe('auto');
        } finally {
            release?.();
            document.body.style.overflow = '';
            document.documentElement.style.overflow = '';
        }
    });

    it('restores html only after the last layer releases its lock', () => {
        document.documentElement.style.overflow = 'clip visible';
        document.body.style.paddingRight = '7px';
        const first = acquireBodyScrollLock(document);
        const second = acquireBodyScrollLock(document);
        try {
            expect(document.documentElement.style.overflow).toBe('hidden');
            first?.();
            expect(document.documentElement.style.overflow).toBe('hidden');
            second?.();
            expect(document.documentElement.style.overflow).toBe('clip visible');
            expect(document.body.style.paddingRight).toBe('7px');
        } finally {
            first?.();
            second?.();
            document.documentElement.style.overflow = '';
            document.body.style.paddingRight = '';
        }
    });
});

/**
 * Supply controlled dimensions because jsdom has no layout engine. The browser suite also checks
 * for shifts frame by frame.
 */
describe('Scroll locking without page shifts', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.style.cssText = '';
        document.documentElement.style.cssText = '';
    });

    it('respects an existing stable gutter and restores styles after the last layer closes', () => {
        const root = document.documentElement;
        vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(
            new DOMRect(0, 0, window.innerWidth - 15, 812),
        );
        root.style.setProperty('overflow', 'auto', 'important');
        root.style.setProperty('scrollbar-gutter', 'stable');
        root.style.setProperty('overflow-anchor', 'auto', 'important');
        const first = acquireBodyScrollLock(document);
        const second = acquireBodyScrollLock(document);
        try {
            expect(root.style.scrollbarGutter).toBe('stable');
            expect(root.style.overflowAnchor).toBe('none');
            expect(document.body.style.paddingRight).toBe('');
            first?.();
            expect(root.style.scrollbarGutter).toBe('stable');
            second?.();
            expect(root.style.scrollbarGutter).toBe('stable');
            expect(root.style.overflow).toBe('auto');
            expect(root.style.overflowAnchor).toBe('auto');
        } finally {
            first?.();
            second?.();
        }
    });

    it('adds no padding on devices with overlay scrollbars', () => {
        vi.spyOn(document.documentElement, 'getBoundingClientRect').mockReturnValue(
            new DOMRect(0, 0, window.innerWidth, 812),
        );
        const release = acquireBodyScrollLock(document);
        try {
            expect(document.documentElement.style.scrollbarGutter).toBe('');
            expect(document.body.style.paddingRight).toBe('');
        } finally {
            release?.();
        }
    });

    it('compensates for scrollbar width and restores position without a stable gutter', () => {
        const root = document.documentElement;
        let scroll = 761;
        vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scroll);
        const scrollTo = vi
            .spyOn(window, 'scrollTo')
            .mockImplementation((options: ScrollToOptions | number) => {
                if (typeof options === 'object') {
                    scroll = options.top ?? scroll;
                }
            });
        vi.spyOn(root, 'getBoundingClientRect').mockImplementation(() => {
            if (root.style.overflow === 'hidden') {
                scroll = 744;
                return new DOMRect(0, 0, window.innerWidth, 812);
            }
            return new DOMRect(0, 0, window.innerWidth - 15, 812);
        });
        document.body.style.setProperty('padding-right', '7px', 'important');
        const release = acquireBodyScrollLock(document);
        try {
            expect(document.body.style.paddingRight).toBe('22px');
            expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 761, behavior: 'instant' });
            expect(scroll).toBe(761);
        } finally {
            release?.();
        }
        expect(document.body.style.paddingRight).toBe('7px');
        expect(document.body.style.getPropertyPriority('padding-right')).toBe('important');
    });
});
