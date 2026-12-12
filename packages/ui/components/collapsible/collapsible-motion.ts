/**
 * Expanded panel dimensions in CSS pixels, including borders to match the UI's `border-box` sizing.
 */
export interface UiCollapsibleDimensions {
    readonly height: number;
    readonly width: number;
}

/**
 * Saves temporarily overridden inline styles and their `!important` priority. The returned function
 * restores only the listed properties.
 */
export function overridePanelStyles(
    element: HTMLElement,
    properties: Readonly<Record<string, string>>,
): () => void {
    const overridden = Object.keys(properties);
    const previous = Array.from(element.style)
        .filter((property) => overridden.some((name) => property === name || property.startsWith(`${name}-`)))
        .map((property) => ({
            property,
            value: element.style.getPropertyValue(property),
            priority: element.style.getPropertyPriority(property),
        }));
    for (const [property, value] of Object.entries(properties)) {
        element.style.setProperty(property, value, 'important');
    }
    return (): void => {
        /*
         * Removing a `transition` or `animation` shorthand clears its longhands too. Clear
         * temporary styles first, then restore the caller's original longhand declarations.
         */
        for (const property of overridden) {
            element.style.removeProperty(property);
        }
        for (const { property, value, priority } of previous) {
            if (value) {
                element.style.setProperty(property, value, priority);
            } else {
                element.style.removeProperty(property);
            }
        }
    };
}

/**
 * Measures natural size once on opening without a `ResizeObserver`. During a reversal, read scroll
 * dimensions because changing inline styles would cancel the active animation. Otherwise, a
 * temporary `auto` size accounts for padding and `max-height`.
 */
export function measureExpandedPanel(element: HTMLElement, interrupted: boolean): UiCollapsibleDimensions {
    if (interrupted) {
        const style = element.ownerDocument.defaultView?.getComputedStyle(element);
        const box = element.getBoundingClientRect();
        const borderHeight =
            Number.parseFloat(style?.borderTopWidth ?? '0') +
            Number.parseFloat(style?.borderBottomWidth ?? '0');
        const borderWidth =
            Number.parseFloat(style?.borderLeftWidth ?? '0') +
            Number.parseFloat(style?.borderRightWidth ?? '0');
        return {
            height: Math.max(box.height, element.scrollHeight + (borderHeight || 0)),
            width: Math.max(box.width, element.scrollWidth + (borderWidth || 0)),
        };
    }
    const restore = overridePanelStyles(element, { transition: 'none', animation: 'none', height: 'auto' });
    try {
        const box = element.getBoundingClientRect();
        return { height: box.height, width: box.width };
    } finally {
        restore();
    }
}

/**
 * Converts CSS times to milliseconds, including fractional seconds and zero. Invalid values must
 * never keep a panel waiting indefinitely to close.
 */
function milliseconds(value: string): number {
    const number = Number.parseFloat(value);
    return Number.isFinite(number) ? number * (value.trim().endsWith('ms') ? 1 : 1000) : 0;
}

/**
 * Computes an upper time bound for browsers without `getAnimations`. Cycles through durations,
 * delays, and iteration counts according to CSS list rules.
 */
export function panelMotionDuration(element: HTMLElement): number {
    const style = element.ownerDocument.defaultView?.getComputedStyle(element);
    if (!style) {
        return 0;
    }
    const transitionDurations = style.transitionDuration.split(',').map(milliseconds);
    const transitionDelays = style.transitionDelay.split(',').map(milliseconds);
    const animationDurations = style.animationDuration.split(',').map(milliseconds);
    const animationDelays = style.animationDelay.split(',').map(milliseconds);
    const iterations = style.animationIterationCount.split(',');
    let maximum = 0;
    for (const [index, property] of style.transitionProperty.split(',').entries()) {
        if (property.trim() !== 'none') {
            maximum = Math.max(
                maximum,
                (transitionDurations[index % transitionDurations.length] ?? 0) +
                    (transitionDelays[index % transitionDelays.length] ?? 0),
            );
        }
    }
    for (const [index, name] of style.animationName.split(',').entries()) {
        const count = Number.parseFloat(iterations[index % iterations.length] ?? '1');
        if (name.trim() !== 'none' && Number.isFinite(count)) {
            maximum = Math.max(
                maximum,
                (animationDurations[index % animationDurations.length] ?? 0) * count +
                    (animationDelays[index % animationDelays.length] ?? 0),
            );
        }
    }
    return maximum;
}

/**
 * Waits only for finite animations on the panel itself. The cleanup function cancels stale
 * completions. A fallback timer covers canceled animations and browsers without the Web Animations
 * API. Infinite spinners inside the panel never delay teardown.
 */
export function waitForPanelMotion(element: HTMLElement, complete: () => void): () => void {
    const view = element.ownerDocument.defaultView;
    const duration = panelMotionDuration(element);
    const animations =
        element.getAnimations?.().filter((animation) => {
            const effect = animation.effect;
            return (
                effect !== null &&
                'target' in effect &&
                effect.target === element &&
                Number.isFinite(Number(effect?.getComputedTiming().endTime))
            );
        }) ?? [];
    if (!view || (animations.length === 0 && duration <= 0)) {
        complete();
        return (): void => {};
    }
    let active = true;
    let timeout: number | null = null;
    const finish = (): void => {
        if (!active) {
            return;
        }
        active = false;
        if (timeout !== null) {
            view.clearTimeout(timeout);
        }
        complete();
    };
    const remaining = animations.reduce((maximum, animation) => {
        const endTime = Number(animation.effect?.getComputedTiming().endTime ?? 0);
        const currentTime = Number(animation.currentTime ?? 0);
        return Math.max(maximum, endTime - currentTime);
    }, duration);
    timeout = view.setTimeout(finish, remaining + 64);
    if (animations.length > 0) {
        void Promise.allSettled(animations.map((animation) => animation.finished)).then(finish);
    }
    return (): void => {
        active = false;
        if (timeout !== null) {
            view.clearTimeout(timeout);
        }
    };
}
