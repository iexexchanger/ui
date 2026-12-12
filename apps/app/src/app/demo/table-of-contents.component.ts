import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterRenderEffect,
    computed,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import { List } from '@lucide/icons';
import { PageFragmentDirective } from './page-fragment.directive';

/**
 * A visible page section. Its ID matches the anchor in the markup, and its heading names the
 * link in the table of contents.
 */
export interface TableOfContentsEntry {
    readonly id: string;
    readonly title: string;
}

/**
 * Renders the same native links in the right column and compact menu. The URL fragment
 * identifies the current section, including on history navigation. Following a link preserves
 * the path and query parameters.
 */
@Component({
    selector: 'iex-table-of-contents',
    imports: [PageFragmentDirective, UiIconComponent],
    host: { class: 'table-of-contents' },
    template: `
        <button
            #toggle
            type="button"
            class="toc-toggle"
            aria-label="On this page"
            title="On this page"
            aria-controls="page-outline"
            [attr.aria-expanded]="open()"
            (click)="open.set(!open())"
            (keydown.escape)="close(toggle)"
        >
            <ui-icon [icon]="icon" aria-hidden="true" />
            <span>On this page</span>
        </button>
        <nav
            id="page-outline"
            [attr.aria-label]="navigationLabel()"
            [class.is-open]="open()"
            (keydown.escape)="close(toggle)"
        >
            <h2>On this page</h2>
            @for (entry of entries(); track entry.id) {
                <a
                    [iexPageFragment]="entry.id"
                    [class.is-active]="current() === entry.id"
                    [attr.aria-current]="current() === entry.id ? 'location' : null"
                    (click)="select(entry.id, $event)"
                >
                    {{ entry.title }}
                </a>
            }
        </nav>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableOfContentsComponent {
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly route = inject(ActivatedRoute);
    private readonly fragment = toSignal(this.route.fragment, {
        initialValue: this.route.snapshot.fragment,
    });

    readonly entries = input.required<readonly TableOfContentsEntry[]>();
    readonly navigationLabel = input('On This Page');
    readonly navigate = output<string>();
    protected readonly open = signal(false);
    protected readonly icon = List;
    protected readonly current = computed(() => {
        const entries = this.entries();
        return entries.find((entry) => entry.id === this.fragment())?.id ?? entries[0]?.id;
    });

    /**
     * Closes the compact menu when focus moves outside or the user presses elsewhere. Listen on
     * the article's window only while the list is open.
     */
    constructor() {
        afterRenderEffect((onCleanup) => {
            if (!this.open()) {
                return;
            }
            const element = this.host.nativeElement;
            const document = element.ownerDocument;
            /**
             * Keep the link visible until its own navigation handler runs.
             *
             * @param event Focus change or pointer press.
             */
            const dismissOutside = (event: Event): void => {
                if (!event.composedPath().includes(element)) {
                    this.open.set(false);
                }
            };
            document.addEventListener('pointerdown', dismissOutside, true);
            document.addEventListener('focusin', dismissOutside, true);
            onCleanup(() => {
                document.removeEventListener('pointerdown', dismissOutside, true);
                document.removeEventListener('focusin', dismissOutside, true);
            });
        });
    }

    /**
     * Leaves new-tab navigation to the browser. For a regular click, let the article reveal a
     * hidden example before following the anchor.
     *
     * @param id Selected section ID.
     * @param event Mouse or keyboard activation of the native link.
     */
    protected select(id: string, event: MouseEvent): void {
        if (
            event.defaultPrevented ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }
        this.open.set(false);
        this.navigate.emit(id);
    }

    /**
     * Returns focus to the trigger on Escape in compact mode only.
     *
     * @param toggle Table of contents button in the navigation bar.
     */
    protected close(toggle: HTMLButtonElement): void {
        if (this.open()) {
            this.open.set(false);
            toggle.focus({ preventScroll: true });
        }
    }
}
