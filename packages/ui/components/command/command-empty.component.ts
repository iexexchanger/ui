import { uiLabel } from '../../utils/locale';
import {
    type AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';

import {cn, observeContentChanges} from '../../utils';
import { UiCommandComponent } from './command.component';

/**
 * Announces an empty search through a polite live status. Projected content takes precedence over
 * the fallback. Exclude fallback markup when checking `textContent` so the fallback cannot hide
 * itself. Once results appear, hide both the message and its live region.
 */
@Component({
    selector: 'ui-command-empty',
    template: `
        @if (hasProjectedContent()) {
            <ng-content />
        } @else {
            <span data-ui-command-empty-fallback>
                {{ localizedText() }}
            </span>
        }
    `,
    styles: [`
        :host {
            display: block;
        }
    `],
    host: {
        'data-slot': 'command-empty',
        'role': 'status',
        '[style.display]': 'command.hasVisibleItems() ? "none" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandEmptyComponent implements AfterViewInit, OnDestroy {
    /**
     * Parent command palette that determines whether any results are visible.
     */
    protected readonly command = inject(UiCommandComponent);

    /**
     * Host to check for projected content before showing the fallback.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Default empty message.
     */
    readonly text = input<string>($localize`:@@uiCommand.empty:Ничего не найдено`);
    protected readonly localizedText = uiLabel(this.text, 'uiCommand.empty', 'No results');

    /**
     * Whether the caller supplied projected content.
     */
    protected readonly hasProjectedContent = signal(false);

    /**
     * Disconnects the observer that watches for changes to projected content.
     */
    private stopObservingProjectedContent: (() => void) | null = null;

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved classes for the empty state.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'py-6 text-center text-sm text-muted-foreground',
            this.className(),
        );
    });

    public ngAfterViewInit(): void {
        this.refreshProjectedContent();

        this.stopObservingProjectedContent = observeContentChanges(
            this.hostElement,
            () => this.refreshProjectedContent(),
        );
    }

    public ngOnDestroy(): void {
        this.stopObservingProjectedContent?.();
        this.stopObservingProjectedContent = null;
    }

    /**
     * Rechecks whether projected content exists.
     */
    private refreshProjectedContent(): void {
        this.hasProjectedContent.set(this.detectProjectedContent());
    }

    /**
     * Checks for projected content while ignoring the internal fallback.
     *
     * @returns True if the caller provided content.
     */
    private detectProjectedContent(): boolean {
        const childNodes = this.hostElement.childNodes;

        for (let index = 0; index < childNodes.length; index++) {
            const node = childNodes.item(index);

            if (!node) {
                continue;
            }

            if (node.nodeType === 8) {
                continue;
            }

            if (node.nodeType === 3) {
                if ((node.textContent ?? '').trim().length > 0) {
                    return true;
                }

                continue;
            }

            if (node.nodeType === 1) {
                const element = node as HTMLElement;

                if (element.hasAttribute('data-ui-command-empty-fallback')) {
                    continue;
                }

                return true;
            }
        }

        return false;
    }
}
