import { Component, PLATFORM_ID, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiAvatarBadgeComponent,
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarGroupComponent,
    UiAvatarGroupCountComponent,
    UiAvatarImageComponent,
} from '@ui/components/avatar';
import type { UiAvatarImageLoadingStatus, UiAvatarSize } from '@ui/components/avatar';
import { getAvatarInitials } from '@ui/components/avatar/avatar.utils';

/**
 * Change inputs and DOM content through the public API.
 */
@Component({
    imports: [UiAvatarComponent, UiAvatarFallbackComponent, UiAvatarImageComponent, UiAvatarBadgeComponent],
    template: `
        @if (showAvatar()) {
            <ui-avatar [size]="size()" [class]="avatarClass()">
                @if (showImage()) {
                    <ui-avatar-image
                        [src]="src()"
                        [srcSet]="srcSet()"
                        [sizes]="sizes()"
                        [keepMounted]="keepMounted()"
                        [loading]="loading()"
                        alt="Анна Дёмина"
                        [width]="64"
                        [height]="64"
                        crossOrigin="anonymous"
                        referrerPolicy="no-referrer"
                        fetchPriority="low"
                        (loadingStatusChange)="recordStatus($event)"
                    />
                }
                <ui-avatar-fallback
                    [text]="text()"
                    [asInitials]="asInitials()"
                    [maxCharacters]="maxCharacters()"
                    [delay]="delay()"
                    [delayMs]="delayMs()"
                >
                    {{ projection() }}
                    @if (showIcon()) {
                        <svg aria-label="Пользователь" viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="6" />
                        </svg>
                    }
                </ui-avatar-fallback>
                <ui-avatar-badge class="bg-green-600" aria-label="В сети" />
            </ui-avatar>
        }
    `,
})
class AvatarHost {
    readonly showAvatar = signal(true);
    readonly showImage = signal(true);
    readonly keepMounted = signal(true);
    readonly loading = signal<'eager' | 'lazy'>('eager');
    readonly src = signal<string | null>('/avatar-a.svg');
    readonly srcSet = signal<string | null>(null);
    readonly sizes = signal<string | null>(null);
    readonly size = signal<UiAvatarSize>('default');
    readonly avatarClass = signal('');
    readonly text = signal<string | null>(null);
    readonly asInitials = signal(true);
    readonly maxCharacters = signal(2);
    readonly projection = signal('АД');
    readonly showIcon = signal(false);
    readonly delay = signal<number | undefined>(undefined);
    readonly delayMs = signal(0);
    readonly statuses: UiAvatarImageLoadingStatus[] = [];

    /**
     * Record public notifications to detect duplicate or stale results.
     */
    recordStatus(status: UiAvatarImageLoadingStatus): void {
        this.statuses.push(status);
    }
}

/**
 * Vary group membership to check each avatar’s state and size independently.
 */
@Component({
    imports: [
        UiAvatarGroupComponent,
        UiAvatarGroupCountComponent,
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiAvatarImageComponent,
    ],
    template: `
        <ui-avatar-group dir="rtl">
            @for (name of names(); track name) {
                <ui-avatar [size]="size()">
                    <ui-avatar-image keepMounted [src]="'/' + name + '.svg'" [alt]="name" />
                    <ui-avatar-fallback>{{ name }}</ui-avatar-fallback>
                </ui-avatar>
            }
            <ui-avatar-group-count aria-label="Ещё три пользователя">+3</ui-avatar-group-count>
        </ui-avatar-group>
    `,
})
class GroupHost {
    readonly names = signal(['АД', 'ИС', 'МП']);
    readonly size = signal<UiAvatarSize>('sm');
}

/**
 * Fail with a clear message if a required element is missing.
 */
function element<T extends Element>(fixture: ComponentFixture<unknown>, selector: string): T {
    const result = (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
    if (!result) {
        throw new Error(`No element matches ${selector}.`);
    }
    return result;
}

/**
 * Simulate only the network completion event that jsdom does not provide.
 */
function completeImage(image: HTMLImageElement, success: boolean, dispatch = true): void {
    Object.defineProperties(image, {
        complete: { configurable: true, value: true },
        naturalWidth: { configurable: true, value: success ? 64 : 0 },
    });
    if (dispatch) {
        image.dispatchEvent(new Event(success ? 'load' : 'error'));
    }
}

/**
 * Return the public container so tests can inspect its signal after composition changes.
 */
function avatar(fixture: ComponentFixture<unknown>): UiAvatarComponent {
    return fixture.debugElement.query(By.directive(UiAvatarComponent)).componentInstance as UiAvatarComponent;
}

/**
 * Wait for the short timer without replacing the Angular scheduler with fake timers.
 */
async function waitForDelay(fixture: ComponentFixture<unknown>): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 45));
    await fixture.whenStable();
}

describe('Avatar images and fallback content', () => {
    let images: HTMLImageElement[];

    beforeEach(() => {
        images = [];
        // jsdom does not load images, so the initial state remains loading.
        vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false);
        vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
        const createElement = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(
            (tagName: string, options?: ElementCreationOptions) => {
                const node = createElement(tagName, options);
                if (node instanceof HTMLImageElement) {
                    images.push(node);
                }
                return node;
            },
        );
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('removes image listeners and cancels the fallback timer if destroyed during loading', async () => {
        const schedule = vi.spyOn(globalThis, 'setTimeout');
        const cancel = vi.spyOn(globalThis, 'clearTimeout');
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.keepMounted.set(false);
        fixture.componentInstance.delay.set(60_000);
        await fixture.whenStable();
        const preload = images.find((image) => !image.isConnected);
        expect(preload).toBeDefined();
        if (!preload) {
            throw new Error('Missing avatar preloader.');
        }
        const removeListener = vi.spyOn(preload, 'removeEventListener');
        const timerIndex = schedule.mock.calls.findIndex((call) => call[1] === 60_000);
        expect(timerIndex).toBeGreaterThanOrEqual(0);
        const timer = schedule.mock.results[timerIndex]?.value;
        const statuses = [...fixture.componentInstance.statuses];
        fixture.destroy();

        expect(cancel).toHaveBeenCalledWith(timer);
        expect(removeListener.mock.calls.map(([type]) => type).sort()).toEqual(['error', 'load']);
        completeImage(preload, true);
        expect(fixture.componentInstance.statuses).toEqual(statuses);
    });

    it('renders the supplied icon without a hidden text container', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.showImage.set(false);
        fixture.componentInstance.showIcon.set(true);
        await fixture.whenStable();
        const icon = element<SVGElement>(fixture, 'svg');
        expect(icon.closest('.hidden, [hidden], [aria-hidden="true"]')).toBeNull();
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).not.toBe('none');
    });

    it('clears the loaded state when the image leaves the DOM', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        await fixture.whenStable();
        completeImage(element(fixture, 'img'), true);
        await fixture.whenStable();
        expect(avatar(fixture).hasImageLoaded()).toBe(true);
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).toBe('none');

        fixture.componentInstance.showImage.set(false);
        await fixture.whenStable();
        expect(avatar(fixture).imageLoadingStatus()).toBe('idle');
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).not.toBe('none');
    });

    it('renders updated projected content verbatim without deriving initials', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.showImage.set(false);
        fixture.componentInstance.projection.set('John Doe');
        await fixture.whenStable();
        expect(element(fixture, 'ui-avatar-fallback').textContent?.trim()).toBe('John Doe');
        fixture.componentInstance.projection.set('Мария Петрова');
        await fixture.whenStable();
        expect(element(fixture, 'ui-avatar-fallback').textContent?.trim()).toBe('Мария Петрова');
    });

    it('updates initials from text and supports showing the full name', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.text.set('Анна Дёмина');
        await fixture.whenStable();
        expect(element(fixture, 'ui-avatar-fallback > .truncate').textContent).toBe('АД');
        fixture.componentInstance.text.set('Мария Петрова');
        fixture.componentInstance.maxCharacters.set(1);
        await fixture.whenStable();
        expect(element(fixture, 'ui-avatar-fallback > .truncate').textContent).toBe('М');
        fixture.componentInstance.asInitials.set(false);
        await fixture.whenStable();
        expect(element(fixture, 'ui-avatar-fallback > .truncate').textContent).toBe('Мария Петрова');
    });

    it('preserves projected content before and after delayed display', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.delay.set(25);
        await fixture.whenStable();
        const fallback = element<HTMLElement>(fixture, 'ui-avatar-fallback');
        expect(fallback.style.display).toBe('none');
        fixture.componentInstance.projection.set('ИС');
        await waitForDelay(fixture);
        expect(fallback.style.display).not.toBe('none');
        expect(fallback.textContent?.trim()).toBe('ИС');
    });

    it('keeps a visible fallback when the delay or URL changes', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        await fixture.whenStable();
        fixture.componentInstance.delay.set(500);
        fixture.componentInstance.src.set('/avatar-b.svg');
        await fixture.whenStable();
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).not.toBe('none');
    });

    it('supports the legacy delayMs input and gives delay precedence', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.delayMs.set(25);
        await fixture.whenStable();
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).toBe('none');
        fixture.componentInstance.delay.set(0);
        await fixture.whenStable();
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).not.toBe('none');
    });

    it.each([NaN, Infinity, -10])('normalizes invalid delay %s without stalling', async (delay) => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.delay.set(delay);
        await fixture.whenStable();
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).not.toBe('none');
    });

    it('prevents the timer from restoring the fallback after a successful load', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.delay.set(25);
        await fixture.whenStable();
        completeImage(element(fixture, 'img'), true);
        await waitForDelay(fixture);
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).toBe('none');
    });

    it('hides unloaded images from assistive technology', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        await fixture.whenStable();
        const image = element<HTMLImageElement>(fixture, 'img');
        expect(image.getAttribute('aria-hidden')).toBe('true');
        expect(image.hasAttribute('data-loading')).toBe(true);
        completeImage(image, false);
        await fixture.whenStable();
        expect(image.hasAttribute('data-error')).toBe(true);
        expect(avatar(fixture).hasImageError()).toBe(true);
        expect(getComputedStyle(image).visibility).toBe('hidden');
    });

    it('forwards typed native attributes to the img element', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.srcSet.set('/small.svg 1x, /large.svg 2x');
        fixture.componentInstance.sizes.set('32px');
        await fixture.whenStable();
        const image = element<HTMLImageElement>(fixture, 'img');
        expect(image.getAttribute('srcset')).toBe('/small.svg 1x, /large.svg 2x');
        expect(image.getAttribute('sizes')).toBe('32px');
        expect(image.getAttribute('referrerpolicy')).toBe('no-referrer');
        expect(image.getAttribute('crossorigin')).toBe('anonymous');
        expect(image.getAttribute('fetchpriority')).toBe('low');
        expect(image.getAttribute('width')).toBe('64');
        expect(image.getAttribute('height')).toBe('64');
        expect(image.alt).toBe('Анна Дёмина');
    });

    it('ignores stale images after A → B → A and incomplete load events', async () => {
        const warnings = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const fixture = TestBed.createComponent(AvatarHost);
        await fixture.whenStable();
        const oldImage = element<HTMLImageElement>(fixture, 'img');
        fixture.componentInstance.src.set('/avatar-b.svg');
        await fixture.whenStable();
        fixture.componentInstance.src.set('/avatar-a.svg');
        await fixture.whenStable();
        const image = element<HTMLImageElement>(fixture, 'img');
        expect(image).not.toBe(oldImage);
        completeImage(oldImage, true);
        image.dispatchEvent(new Event('load'));
        await fixture.whenStable();
        expect(avatar(fixture).imageLoadingStatus()).toBe('loading');
        completeImage(image, true);
        await fixture.whenStable();
        expect(avatar(fixture).imageLoadingStatus()).toBe('loaded');
        expect(warnings.mock.calls.flat().join(' ')).not.toContain('NG0956');
    });

    it('reports state changes without duplicating repeated events', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        await fixture.whenStable();
        const image = element<HTMLImageElement>(fixture, 'img');
        completeImage(image, true);
        await fixture.whenStable();
        image.dispatchEvent(new Event('load'));
        await fixture.whenStable();
        expect(fixture.componentInstance.statuses).toEqual(['loading', 'loaded']);
        expect(image.hasAttribute('aria-hidden')).toBe(false);
        expect(image.hasAttribute('data-loading')).toBe(false);
    });

    it('detects images loaded before listeners attach', async () => {
        vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
        vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(64);
        const fixture = TestBed.createComponent(AvatarHost);
        await fixture.whenStable();
        expect(avatar(fixture).hasImageLoaded()).toBe(true);
        expect(element<HTMLElement>(fixture, 'ui-avatar-fallback').style.display).toBe('none');
    });

    it('preloads a single resource before creating the visible img', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.keepMounted.set(false);
        await fixture.whenStable();
        expect((fixture.nativeElement as HTMLElement).querySelector('img')).toBeNull();
        expect(images).toHaveLength(1);
        const preload = images[0]!;
        expect(preload.crossOrigin).toBe('anonymous');
        expect(preload.referrerPolicy).toBe('no-referrer');
        completeImage(preload, true);
        await fixture.whenStable();
        expect(element<HTMLImageElement>(fixture, 'img').getAttribute('src')).toBe('/avatar-a.svg');
        expect(avatar(fixture).hasImageLoaded()).toBe(true);
    });

    it.each([false, true])(
        'avoids reloading the same trimmed URL (keepMounted=%s)',
        async (keepMounted) => {
            const fixture = TestBed.createComponent(AvatarHost);
            fixture.componentInstance.keepMounted.set(keepMounted);
            await fixture.whenStable();
            completeImage(images[0]!, true);
            await fixture.whenStable();
            const image = element<HTMLImageElement>(fixture, 'img');
            const imageCount = images.length;

            // Trimming the URL should not flash the fallback or create another loader, especially
            // in a long avatar list.
            fixture.componentInstance.src.set('  /avatar-a.svg  ');
            await fixture.whenStable();

            expect(avatar(fixture).hasImageLoaded()).toBe(true);
            expect(element(fixture, 'img')).toBe(image);
            expect(images).toHaveLength(imageCount);
            expect(fixture.componentInstance.statuses).toEqual(['loading', 'loaded']);
        },
    );

    it('ignores results from a canceled preload', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.keepMounted.set(false);
        await fixture.whenStable();
        const oldPreload = images[0]!;
        fixture.componentInstance.src.set('/avatar-b.svg');
        await fixture.whenStable();
        completeImage(oldPreload, true);
        await fixture.whenStable();
        expect(avatar(fixture).imageLoadingStatus()).toBe('loading');
        completeImage(images[1]!, false);
        await fixture.whenStable();
        expect(avatar(fixture).imageLoadingStatus()).toBe('error');
        expect((fixture.nativeElement as HTMLElement).querySelector('img')).toBeNull();
    });

    it('supports srcSet without src and skips empty URLs', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.keepMounted.set(false);
        fixture.componentInstance.src.set('   ');
        await fixture.whenStable();
        expect(images).toHaveLength(0);
        expect(avatar(fixture).hasImageError()).toBe(true);
        fixture.componentInstance.srcSet.set('/large.svg 2x');
        await fixture.whenStable();
        expect(images).toHaveLength(1);
        expect(images[0]!.hasAttribute('src')).toBe(false);
        completeImage(images[0]!, true);
        await fixture.whenStable();
        expect(avatar(fixture).hasImageLoaded()).toBe(true);
    });

    it('uses native lazy loading without a hidden preload request', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.keepMounted.set(false);
        fixture.componentInstance.loading.set('lazy');
        await fixture.whenStable();
        expect(images).toHaveLength(1);
        expect(images[0]).toBe(element(fixture, 'img'));
        expect(images[0]!.getAttribute('loading')).toBe('lazy');
    });

    it('removes listeners and clears the timer on destruction', async () => {
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.keepMounted.set(false);
        fixture.componentInstance.delay.set(25);
        await fixture.whenStable();
        const preload = images[0]!;
        const remove = vi.spyOn(preload, 'removeEventListener');
        const clear = vi.spyOn(globalThis, 'clearTimeout');
        fixture.componentInstance.showAvatar.set(false);
        await fixture.whenStable();
        const statuses = [...fixture.componentInstance.statuses];
        completeImage(preload, true);
        await waitForDelay(fixture);
        expect(remove).toHaveBeenCalledWith('load', expect.any(Function));
        expect(remove).toHaveBeenCalledWith('error', expect.any(Function));
        expect(clear).toHaveBeenCalled();
        expect(fixture.componentInstance.statuses).toEqual(statuses);
    });

    it('renders the fallback on the server without a browser loader', async () => {
        TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
        const fixture = TestBed.createComponent(AvatarHost);
        fixture.componentInstance.keepMounted.set(false);
        fixture.componentInstance.text.set('Анна Дёмина');
        await fixture.whenStable();
        expect(images).toHaveLength(0);
        expect(element(fixture, 'ui-avatar-fallback > .truncate').textContent).toBe('АД');
    });

    it('updates avatars independently and preserves the group count', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        completeImage(element(fixture, 'img'), true);
        await fixture.whenStable();
        const states = fixture.debugElement
            .queryAll(By.directive(UiAvatarComponent))
            .map((node) => (node.componentInstance as UiAvatarComponent).imageLoadingStatus());
        expect(states).toEqual(['loaded', 'loading', 'loading']);
        fixture.componentInstance.names.set(['ИС', 'МП']);
        fixture.componentInstance.size.set('lg');
        await fixture.whenStable();
        expect(element(fixture, 'ui-avatar').getAttribute('data-size')).toBe('lg');
        expect(element(fixture, 'ui-avatar-group-count').textContent).toBe('+3');
    });
});

describe('Unicode avatar initials', () => {
    it.each([
        ['  Анна   Дёмина  ', 2, 'АД'],
        ['Мария Петрова', 1, 'М'],
        ['CN', 2, 'CN'],
        ['e\u0301mile Dupont', 2, 'ÉD'],
        ['👨‍👩‍👧‍👦 Семья', 2, '👨‍👩‍👧‍👦С'],
        ['ß', 1, 'S'],
        ['', 2, ''],
    ] as const)('handles %s with a limit of %s', (source, limit, expected) => {
        expect(getAvatarInitials(source, limit)).toBe(expected);
    });
});
