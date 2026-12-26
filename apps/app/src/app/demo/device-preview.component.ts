import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    computed,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import { uiContentWidth } from '@ui/core/behavior';
import { UiViewportService } from '@ui/core/viewport';

/**
 * Gives the live component and its portals a real layout viewport. Resizing keeps the same
 * document, including transient form state. Only the catalog family changes the frame URL.
 */
@Component({
    selector: 'iex-device-preview',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="controls">
            <label>
                Device
                <select #device [value]="preset()" (change)="choose(device.value)">
                    <option value="fit">Fit</option>
                    <option value="custom" disabled>Custom</option>
                    @for (item of sizes; track item[0]; let index = $index) {
                        <option [value]="index">{{ item[0] }}</option>
                    }
                </select>
            </label>
            <label>
                Width
                <input
                    type="number"
                    [attr.min]="fitting() ? null : 280"
                    max="2560"
                    [value]="width()"
                    (change)="dimension($event, true)"
                />
            </label>
            <label>
                Height
                <input
                    type="number"
                    [attr.min]="fitting() ? null : 280"
                    max="2560"
                    [value]="height()"
                    (change)="dimension($event, false)"
                />
            </label>
            <button type="button" (click)="rotate()">Rotate</button>
            <button
                type="button"
                [attr.aria-pressed]="keyboard()"
                (click)="keyboard.set(!keyboard())"
            >
                Keyboard
            </button>
            <button type="button" [attr.aria-pressed]="safe()" (click)="safe.set(!safe())">
                Safe area
            </button>
            <button type="button" [attr.aria-pressed]="large()" (click)="large.set(!large())">
                200% text
            </button>
            <button type="button" [attr.aria-pressed]="dark()" (click)="dark.set(!dark())">
                Dark
            </button>
            <button type="button" [attr.aria-pressed]="touch()" (click)="touch.set(!touch())">
                Touch size
            </button>
            <button type="button" [attr.aria-pressed]="compare()" (click)="compare.set(!compare())">
                Compare
            </button>
        </div>
        <p>
            Fit keeps the phone inside the preview. Scroll to explore larger presets. Keyboard
            reduces the frame height. Touch size changes spacing only.
        </p>
        <div
            class="pan"
            [class.fit]="fitting()"
            tabindex="0"
            role="region"
            aria-label="Device comparison"
        >
            <iframe
                #frame
                title="Device preview"
                [width]="width()"
                [height]="available()"
                (load)="loaded()"
            ></iframe>
            @if (compare()) {
                <iframe
                    #desktop
                    title="Desktop preview"
                    width="1280"
                    height="800"
                    (load)="loaded()"
                ></iframe>
            }
        </div>
    `,
    styles: `
        :host {
            display: block;
            min-inline-size: 0;
            font-size: 0.8125rem;
        }
        .controls,
        label,
        .pan {
            display: flex;
            align-items: center;
            gap: 0.4rem;
        }
        .controls {
            padding: 0.75rem;
            flex-wrap: wrap;
        }
        select,
        inject,
        input,
        button {
            border: 1px solid var(--border);
            padding: 0.35rem 0.55rem;
            border-radius: var(--radius);
            min-height: 2.5rem;
            background: var(--background);
            color: inherit;
            max-width: 100%;
        }
        input {
            width: 5rem;
        }
        button[aria-pressed='true'] {
            background: var(--primary);
            color: var(--primary-foreground);
        }
        label {
            flex-wrap: wrap;
            max-inline-size: 100%;
        }
        p {
            margin: 0 0.75rem 0.75rem;
            color: var(--muted-foreground);
        }
        .pan {
            overflow: auto;
            background: var(--muted);
            padding: 1rem;
            align-items: start;
            max-height: 80dvh;
            gap: 1.25rem;
            overscroll-behavior: contain;
        }
        .pan.fit {
            padding: 0;
        }
        iframe {
            flex: none;
            max-width: none;
            border: 0;
            background: var(--background);
            outline: 1px solid var(--border);
            border-radius: var(--radius);
            margin-inline: auto;
        }
    `,
})
export class DevicePreviewComponent {
    /** Catalog key validated before navigation. */
    readonly family = input.required<string>();
    /** Mirror the device independently of the outer application direction. */
    readonly rtl = input(false);
    private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
    private readonly desktop = viewChild<ElementRef<HTMLIFrameElement>>('desktop');
    private readonly revision = signal(0);
    protected readonly sizes = [
        ['Phone', 390, 844],
        ['Small phone', 320, 568],
        ['Android', 360, 800],
        ['Large phone', 412, 915],
        ['Tablet', 768, 1024],
        ['Desktop', 1440, 900],
    ] as const;
    protected readonly preset = signal('fit');
    protected readonly fitting = computed(() => this.preset() === 'fit');
    private readonly viewport = inject(UiViewportService);
    private readonly column = uiContentWidth(() => this.fitting());
    private readonly requested = signal({ width: 390, height: 844 });
    protected readonly width = computed(() =>
        this.fitting() ? Math.min(390, this.column() ?? 390) : this.requested().width,
    );
    protected readonly height = computed(() => {
        if (!this.fitting()) return this.requested().height;
        const height = this.viewport.height();
        return height ? Math.min(844, Math.floor(height * 0.7)) : 844;
    });
    protected readonly keyboard = signal(false);
    protected readonly large = signal(false);
    protected readonly dark = signal(false);
    protected readonly touch = signal(true);
    protected readonly safe = signal(false);
    protected readonly compare = signal(false);
    protected readonly available = computed(() =>
        this.keyboard() ? Math.max(200, this.height() - 300) : this.height(),
    );

    /**
     * Load a same-origin catalog path. Do not include user input from the location or the
     * outer example editor. Changes in the comparison pane leave the other document mounted.
     */
    constructor() {
        afterRenderEffect(() => {
            const name = this.family();
            if (!/^[a-z0-9-]+$/u.test(name)) return;
            for (const element of [this.frame(), this.desktop()]) {
                const frame = element?.nativeElement;
                if (!frame || frame.dataset['family'] === name) continue;
                frame.dataset['family'] = name;
                frame.src = new URL('components/' + name, frame.ownerDocument.baseURI).href;
            }
        });
        afterRenderEffect((cleanup) => {
            this.revision();
            const frame = this.frame()?.nativeElement;
            const doc = frame?.contentDocument;
            const view = frame?.ownerDocument.defaultView;
            if (!frame || !doc || !view || !this.fitting()) return;
            let pending: number | undefined;
            let pressed = false;
            let requested = false;

            /**
             * Reveal the entire fitted frame so a bottom drawer stays reachable. A press can
             * start after focus schedules this callback but before the browser paints it.
             */
            const schedule = (): void => {
                if (pressed || !requested || pending !== undefined) return;
                pending = view.requestAnimationFrame(() => {
                    pending = undefined;
                    if (pressed) return;
                    if (requested && doc.hasFocus()) {
                        frame.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    }
                    requested = false;
                });
            };

            /**
             * WebKit can focus the document during pointerdown. Scrolling at that point
             * moves the target away from the pointer before the browser dispatches click.
             * Keyboard focus does not need to wait for a release outside the frame.
             *
             * @param event Focus or primary pointer activity in the preview document.
             */
            const interact = (event: Event): void => {
                if ('isPrimary' in event && !event.isPrimary) return;
                if (event.type === 'focusin') {
                    requested = true;
                } else {
                    pressed = event.type === 'pointerdown';
                    if (event.type === 'pointercancel' || event.type === 'blur') requested = false;
                }
                schedule();
            };

            const events = ['pointerdown', 'pointerup', 'pointercancel', 'focusin', 'keydown'];
            for (const name of events) doc.addEventListener(name, interact, true);
            doc.defaultView?.addEventListener('blur', interact);
            cleanup(() => {
                for (const name of events) doc.removeEventListener(name, interact, true);
                doc.defaultView?.removeEventListener('blur', interact);
                if (pending !== undefined) view.cancelAnimationFrame(pending);
            });
        });
        afterRenderEffect(() => {
            this.revision();
            for (const element of [this.frame(), this.desktop()]) {
                const doc = element?.nativeElement.contentDocument;
                if (!doc) continue;
                const root = doc.documentElement;
                root.setAttribute('data-device-preview', '');
                root.dir = this.rtl() ? 'rtl' : 'ltr';
                root.style.fontSize = this.large() ? '200%' : '';
                root.dataset['theme'] = this.dark() ? 'dark' : 'light';
                root.classList.toggle('dark', this.dark());
                const mobile = element === this.frame();
                if (mobile && this.touch()) root.dataset['uiTask'] = 'touch';
                else root.removeAttribute('data-ui-task');
                for (const edge of ['top', 'bottom', 'left', 'right']) {
                    const size = edge === 'top' ? 44 : edge === 'bottom' ? 34 : 12;
                    root.style.setProperty(
                        '--ui-drawer-safe-' + edge,
                        mobile && this.safe() ? size + 'px' : '0px',
                    );
                }
            }
        });
    }

    /**
     * Apply display settings again after frame navigation.
     */
    protected loaded(): void {
        this.revision.update((value) => value + 1);
    }

    /**
     * Load the size pair without resetting the active editor.
     */
    protected choose(value: string): void {
        if (value === 'fit') {
            this.preset.set(value);
            return;
        }
        const size = this.sizes[Number(value)];
        if (!size) return;
        this.requested.set({ width: size[1], height: size[2] });
        this.preset.set(value);
    }

    /**
     * Clamp custom dimensions to a usable browser viewport.
     */
    protected dimension(event: Event, horizontal: boolean): void {
        const field = event.target;
        if (!(field instanceof HTMLInputElement)) return;
        if (Number.isFinite(field.valueAsNumber)) {
            const value = Math.round(Math.max(280, Math.min(2560, field.valueAsNumber)));
            this.requested.set({
                width: horizontal ? value : this.width(),
                height: horizontal ? this.height() : value,
            });
            this.preset.set('custom');
        }
        field.value = String(horizontal ? this.width() : this.height());
    }

    /**
     * Swap both dimensions in the same change detection pass.
     */
    protected rotate(): void {
        this.requested.set({ width: this.height(), height: this.width() });
        this.preset.set('custom');
    }
}
