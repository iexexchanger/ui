import { DOCUMENT } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    DestroyRef,
    inject,
    output,
    signal,
} from '@angular/core';
import { describeUiLayers } from '../../core/overlay/layer.directive';
import { UI_INSPECTION } from '../../utils/inspection';

/**
 * Inspect presentation metadata only. The panel never serializes component instances,
 * accessible names, user text, control values, the clipboard or storage.
 * @internal
 */
@Component({
    selector: 'ui-devtools',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (box(); as rect) {
            <div
                class="outline"
                [style.left.px]="rect.left"
                [style.top.px]="rect.top"
                [style.width.px]="rect.width"
                [style.height.px]="rect.height"
            ></div>
        }
        <aside aria-label="UI Inspector" [class.left]="left()">
            <header>
                UI Inspector
                <button type="button" aria-label="Close inspector" (click)="dismiss.emit()">
                    ×
                </button>
            </header>
            @for (line of lines(); track $index) {
                <div>{{ line }}</div>
            }
            <small>Hover or focus a control · Alt+Shift+I to close</small>
        </aside>
    `,
    styles: [
        `
            :host {
                position: fixed;
                inset: 0;
                z-index: 2147483646;
                pointer-events: none;
            }
            .outline {
                position: absolute;
                outline: 2px solid #599ff7;
                border-radius: 4px;
            }
            aside {
                position: absolute;
                right: 10px;
                bottom: 10px;
                width: min(330px, 92vw);
                max-height: 70dvh;
                overflow: auto;
                border: 1px solid #3f3f46;
                border-radius: 12px;
                padding: 12px;
                background: #18181b;
                color: #fafafa;
                font: 12px/1.6 monospace;
                overflow-wrap: anywhere;
                box-shadow: 0 6px 24px #0003;
            }
            aside.left {
                right: auto;
                left: 10px;
            }
            header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-weight: 600;
            }
            small {
                display: block;
                color: #d4d4d8;
                margin-top: 8px;
            }
            button {
                pointer-events: auto;
                font-size: 20px;
                width: 40px;
                height: 40px;
                cursor: pointer;
            }
        `,
    ],
})
export class UiDevtoolsComponent {
    private readonly registry = inject(UI_INSPECTION);
    private readonly document = inject(DOCUMENT);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    readonly dismiss = output<void>();
    protected readonly lines = signal<readonly string[]>([]);
    protected readonly box = signal<DOMRect | null>(null);
    protected readonly left = signal(false);

    /**
     * Batch all geometry and style reads into one frame. Pointer inspection never cancels
     * application events. Teardown removes every listener and outstanding frame.
     */
    constructor() {
        const owner = inject(DestroyRef);
        afterNextRender(() => {
            const view = this.document.defaultView;
            if (!view) return;
            let selected: Element | null = this.document.activeElement;
            let frame = 0;
            const controller = new AbortController();
            /**
             * Re-read the latest selection after scrolling, resizing or focus movement.
             */
            const schedule = (event?: Event): void => {
                if (
                    event?.target instanceof Element &&
                    ['pointermove', 'focusin'].includes(event.type)
                ) {
                    if (this.host.contains(event.target)) return;
                    selected = event.target;
                }
                if (frame) return;
                frame = view.requestAnimationFrame(() => {
                    frame = 0;
                    if (selected?.isConnected) this.inspect(selected, view);
                    else {
                        selected = null;
                        this.lines.set([]);
                        this.box.set(null);
                    }
                });
            };
            for (const type of ['pointermove', 'focusin', 'scroll', 'resize']) {
                view.addEventListener(type, schedule, {
                    signal: controller.signal,
                    capture: true,
                    passive: true,
                });
            }
            schedule();
            owner.onDestroy(() => {
                controller.abort();
                view.cancelAnimationFrame(frame);
            });
        });
    }

    /**
     * Show the nearest control, its registered presentation choices and any ancestor picker.
     * Warnings flag basic missing names and dangling descriptions for manual follow-up.
     */
    private inspect(target: Element, view: Window): void {
        const element =
            target.closest('[data-slot], button, input, textarea, select, [role]') ?? target;
        const rect = element.getBoundingClientRect();
        const style = view.getComputedStyle(element);
        const density =
            element.closest('[data-ui-density]')?.getAttribute('data-ui-density') ?? 'default';
        const theme =
            element.closest('[data-theme]')?.getAttribute('data-theme') ??
            (element.closest('.dark') ? 'dark' : 'light');
        const slot = element.getAttribute('data-slot') ?? element.localName;
        const lines = [
            slot + ' · ' + Math.round(rect.width) + ' × ' + Math.round(rect.height) + 'px',
            [
                theme,
                density,
                style.direction,
                element.matches(':focus-within') ? 'focused' : 'unfocused',
            ].join(' · '),
        ];
        const seen = new Set<() => readonly string[]>();
        for (let current: Element | null = element; current; current = current.parentElement) {
            const read = this.registry.get(current);
            if (read && !seen.has(read)) {
                lines.push(...read());
                seen.add(read);
            }
        }
        for (const name of ['--radius', '--background', '--foreground', '--primary']) {
            const value = style.getPropertyValue(name).trim();
            if (value && !/url\(|["']/iu.test(value)) lines.push(name + ' ' + value.slice(0, 64));
        }
        const nativeField =
            element instanceof HTMLInputElement ||
            element instanceof HTMLTextAreaElement ||
            element instanceof HTMLSelectElement;
        const hasName = nativeField
            ? Boolean(element.labels?.length)
            : Boolean(element.textContent?.trim());
        if (
            element.matches(
                'button, [role="button"], input:not([type="hidden"]), textarea, select',
            ) &&
            !element.getAttribute('aria-label') &&
            !element.getAttribute('aria-labelledby') &&
            !hasName
        )
            lines.push('Check accessible name');
        for (const attribute of ['aria-describedby', 'aria-labelledby']) {
            const ids = element.getAttribute(attribute)?.trim().split(/\s+/u);
            if (ids?.some((id) => !this.document.getElementById(id)))
                lines.push('Broken ' + attribute);
        }
        const layers = describeUiLayers(this.document);
        const locked = [this.document.body, this.document.documentElement].some((node) =>
            ['hidden', 'clip'].includes(view.getComputedStyle(node).overflowY),
        );
        lines.push(
            'Layers ' + layers.length + ' · scroll ' + (locked ? 'locked' : 'free'),
            ...layers,
        );
        this.box.set(rect);
        this.left.set(rect.left > view.innerWidth / 2);
        this.lines.set(lines);
    }
}
