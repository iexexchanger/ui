import {
    overridePanelStyles,
    panelMotionDuration,
    waitForPanelMotion,
} from '@ui/components/collapsible/collapsible-motion';

/**
 * Control completion of a minimal browser animation. Exercise target and timing filters while
 * retaining real CSS geometry calculations.
 */
function animationFor(target: Element, endTime: number, finished: Promise<Animation>): Animation {
    return {
        currentTime: 0,
        effect: { target, getComputedTiming: () => ({ endTime }) } as KeyframeEffect,
        finished,
    } as unknown as Animation;
}

describe('Collapsible CSS timing and style preservation', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('restores inline properties affected by the transition shorthand', () => {
        const element = document.createElement('div');
        element.style.setProperty('transition-duration', '0.4s', 'important');
        element.style.setProperty('transition-property', 'height');
        element.style.setProperty('animation-delay', '0.1s');
        element.style.setProperty('height', '80px', 'important');
        const originalStyles = element.style.cssText;
        const restore = overridePanelStyles(element, {
            transition: 'none',
            animation: 'none',
            height: 'auto',
        });
        expect(element.style.height).toBe('auto');
        restore();
        expect(element.style.transitionDuration).toBe('0.4s');
        expect(element.style.cssText).toBe(originalStyles);
        expect(element.style.transitionProperty).toBe('height');
        expect(element.style.animationDelay).toBe('0.1s');
        expect(element.style.height).toBe('80px');
        expect(element.style.getPropertyPriority('height')).toBe('important');
    });

    it('matches CSS duration lists and includes delays and finite iterations', () => {
        const element = document.createElement('div');
        Object.assign(element.style, {
            transitionProperty: 'height, opacity',
            transitionDuration: '100ms, 0.2s',
            transitionDelay: '0.05s',
            animationName: 'reveal, spinner',
            animationDuration: '0.3s, 1s',
            animationDelay: '0.1s, 0s',
            animationIterationCount: '2, infinite',
        });
        expect(panelMotionDuration(element)).toBe(700);
    });

    it('ignores infinite animations and child motion', () => {
        const element = document.createElement('div');
        const child = document.createElement('span');
        const pending = new Promise<Animation>(() => {});
        element.getAnimations = () => [
            animationFor(element, Infinity, pending),
            animationFor(child, 500, pending),
        ];
        const complete = vi.fn();
        waitForPanelMotion(element, complete);
        expect(complete).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('finishes its animation on finished and clears the fallback timer', async () => {
        const element = document.createElement('div');
        let resolveAnimation: ((animation: Animation) => void) | undefined;
        const finished = new Promise<Animation>((resolve) => {
            resolveAnimation = resolve;
        });
        const animation = animationFor(element, 300, finished);
        element.getAnimations = () => [animation];
        const complete = vi.fn();
        waitForPanelMotion(element, complete);
        expect(complete).not.toHaveBeenCalled();
        resolveAnimation?.(animation);
        await vi.advanceTimersByTimeAsync(0);
        expect(complete).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('ignores stale completion after canceling the wait for finished', async () => {
        const element = document.createElement('div');
        let resolveAnimation: ((animation: Animation) => void) | undefined;
        const finished = new Promise<Animation>((resolve) => {
            resolveAnimation = resolve;
        });
        const animation = animationFor(element, 100, finished);
        element.getAnimations = () => [animation];
        const complete = vi.fn();
        const cancel = waitForPanelMotion(element, complete);
        cancel();
        resolveAnimation?.(animation);
        await vi.runAllTimersAsync();
        expect(complete).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });
});
