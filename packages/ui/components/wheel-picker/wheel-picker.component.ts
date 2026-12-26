import { preventUiDefault } from '../../utils/activation';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    inject,
    afterRenderEffect,
    computed,
    input,
    model,
    viewChild,
} from '@angular/core';

import { UI_HOST } from '../../core/behavior/host';
import { UiIdGenerator } from '../../utils/id-generator';

/**
 * A single wheel of unique strings for units, dates or times. Native scroll snapping handles
 * touch inertia. Keyboard and tap alternatives use the same index and emit only user changes.
 */
@Component({
    selector: 'ui-wheel-picker',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div
            #wheel
            class="wheel"
            role="listbox"
            [attr.aria-label]="label()"
            [attr.tabindex]="disabled() ? -1 : 0"
            [attr.aria-disabled]="disabled()"
            [attr.aria-activedescendant]="selectedId()"
            (keydown)="key($event)"
            [class.locked]="disabled()"
        >
            @for (item of items(); track item; let index = $index) {
                <div
                    role="option"
                    [id]="prefix + index"
                    [attr.aria-selected]="index === selected()"
                    (click)="choose(index)"
                >
                    <span>{{ item }}</span>
                </div>
            }
        </div>
        @if (name() && selected() >= 0) {
            <input type="hidden" [name]="name()" [disabled]="disabled()" [value]="value()" />
        }
    `,
    styles: `
        :host {
            display: block;
            min-inline-size: 0;
            --row: max(44px, 3rem);
        }
        .wheel {
            block-size: calc(3 * var(--row));
            padding-block: var(--row);
            overflow: auto;
            box-sizing: border-box;
            overscroll-behavior: contain;
            scroll-snap-type: y mandatory;
            border: 1px solid var(--border);
            border-radius: var(--radius);
        }
        .wheel.locked {
            overflow: hidden;
            opacity: 0.55;
        }
        [role='option'] {
            scroll-snap-align: center;
            block-size: var(--row);
            display: grid;
            align-content: center;
            justify-items: center;
            padding-inline: 0.5rem;
            cursor: pointer;
        }
        span {
            max-width: 100%;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
        }
        [aria-selected='true'] {
            background: var(--muted);
            font-weight: 500;
        }
    `,
})
export class UiWheelPickerComponent {
    /** Unique labels in display order. */
    readonly items = input.required<readonly string[]>();
    /** Accessible wheel name. */
    readonly label = input.required<string>();
    /** A missing selection has no successful native entry. */
    readonly value = model<string | null>(null);
    /** Optional native submission name. */
    readonly name = input('');
    /** Locks touch, keyboard and native submission. */
    readonly disabled = input(false);
    private readonly host = inject(UI_HOST, { optional: true });
    private readonly wheel = viewChild.required<ElementRef<HTMLDivElement>>('wheel');
    protected readonly prefix = inject(UiIdGenerator).getId('ui-wheel-') + '-';
    protected readonly selected = computed(() => {
        const value = this.value();
        return value === null ? -1 : this.items().indexOf(value);
    });
    protected readonly selectedId = computed(() =>
        this.selected() < 0 ? null : this.prefix + this.selected(),
    );

    /**
     * Align an external value after rendering. Attach scroll handlers only once Angular has
     * bound the required inputs. WebKit may dispatch an initial snap during hydration.
     */
    constructor() {
        afterRenderEffect((cleanup) => {
            const element = this.wheel().nativeElement;
            const index = this.selected();
            const item = element.children.item(index);
            if (item instanceof HTMLElement) {
                const top = item.offsetHeight * index;
                if (Math.abs(element.scrollTop - top) > 1) element.scrollTop = top;
            }
            if (!this.disabled()) cleanup(this.listenForScroll(element));
        });
    }
    /**
     * A browser can snap a wheel with no selected value on its own. Commit only a user
     * gesture and discard pending work on a model update, disable or destruction.
     */
    private listenForScroll(element: HTMLDivElement): () => void {
        const view = element.ownerDocument.defaultView;
        if (!view) return () => undefined;
        const listeners = new view.AbortController();
        const options = { passive: true, signal: listeners.signal };
        let active = false;
        let timer: number | undefined;
        /**
         * Arm the wheel for a drag, a touch gesture or a mouse wheel movement.
         */
        const start = (): void => {
            active = true;
        };
        /**
         * Read the row pitch once after momentum and scroll snapping have finished.
         */
        const settle = (): void => {
            view.clearTimeout(timer);
            if (!active) return;
            active = false;
            const first = element.firstElementChild;
            if (!(first instanceof HTMLElement)) return;
            const pitch = first.offsetHeight;
            if (pitch > 0) this.choose(Math.round(element.scrollTop / pitch));
        };
        /**
         * Older WebViews only report scroll movement. Restart the timer until it stops.
         */
        const schedule = (): void => {
            if (!active) return;
            view.clearTimeout(timer);
            timer = view.setTimeout(settle, 160);
        };
        element.addEventListener('pointerdown', start, options);
        element.addEventListener('touchstart', start, options);
        element.addEventListener('wheel', start, options);
        element.addEventListener('scrollend', settle, options);
        if (!Reflect.has(element, 'onscrollend'))
            element.addEventListener('scroll', schedule, options);
        return () => {
            listeners.abort();
            view.clearTimeout(timer);
        };
    }
    /**
     * Bounds checks protect the edges when inertial scroll overshoots.
     */
    protected choose(index: number): void {
        const value = this.items()[index];
        if (!this.disabled() && value !== undefined && value !== this.value()) {
            this.value.set(value);
            this.host?.feedback();
        }
    }
    /**
     * Leave unhandled shortcuts and Tab to the browser.
     */
    protected key(event: KeyboardEvent): void {
        if (event.defaultPrevented || this.disabled() || event.isComposing || event.altKey || event.ctrlKey || event.metaKey)
            return;
        const last = this.items().length - 1;
        const indices = new Map([
            ['Home', 0],
            ['End', last],
            ['ArrowDown', this.selected() + 1],
            ['ArrowUp', this.selected() - 1],
            ['PageDown', this.selected() + 3],
            ['PageUp', this.selected() - 3],
        ]);
        const index = indices.get(event.key);
        if (index === undefined || last < 0) return;
        preventUiDefault(event);
        this.choose(Math.min(last, Math.max(0, index)));
    }
}
