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
import type { OnChanges, OnDestroy, OnInit } from '@angular/core';

import {cn, observeContentChanges} from '../../utils';
import { UiFormItemComponent } from './form-item.component';

/**
 * Shows projected message content when present. Otherwise displays the explicit error or an
 * automatically generated Angular validation message. Hides itself when no message should be shown.
 */
@Component({
    selector: 'ui-form-message',
    template: `
        <ng-content />
        @if (hasProjectedContent() !== true && formItem.getMessageText()) {
            <span data-ui-form-message-fallback>
                {{ formItem.getMessageText() }}
            </span>
        }
    `,
    host: {
        'class': 'block min-h-5 text-xs text-destructive',
        'data-slot': 'form-message',
        '[attr.id]': 'resolvedId()',
        '[style.display]': 'isVisible() ? null : "none"',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFormMessageComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
    /**
     * Host to check for a custom message before showing the validation fallback.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Parent form item.
     */
    protected readonly formItem = inject(UiFormItemComponent);

    /**
     * Static classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Observes changes in projected content.
     */
    private stopObservingProjectedContent: (() => void) | null = null;
    private registeredId: string | null = null;

    /**
     * Whether custom content is present. `null` means the check has not run yet.
     */
    protected readonly hasProjectedContent = signal<boolean | null>(null);

    /**
     * Explicit element ID.
     */
    readonly id = input<string | null>(null);

    /**
     * Resolved message ID.
     */
    protected readonly resolvedId = computed<string>(() => {
        return this.id() ?? this.formItem.getFallbackMessageId();
    });

    /**
     * Resolved message classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'text-[0.8rem] font-medium text-destructive',
            this.className(),
        );
    });

    /**
     * Whether to display the message.
     */
    protected readonly isVisible = computed<boolean>(() => {
        const projectedContent = this.hasProjectedContent();

        if (projectedContent === true) {
            return this.formItem.shouldShowMessage();
        }

        if (projectedContent === false) {
            return this.formItem.getMessageText() !== null;
        }

        return false;
    });

    public ngOnInit(): void {
        this.synchronizeMessageId();
    }

    public ngOnChanges(): void {
        this.synchronizeMessageId();
    }

    public ngAfterViewInit(): void {
        this.refreshProjectedContent();

        this.stopObservingProjectedContent = observeContentChanges(
            this.hostElement,
            () => this.refreshProjectedContent(),
        );
    }

    public ngOnDestroy(): void {
        if (this.registeredId !== null) {
            this.formItem.unregisterMessage(this.registeredId);
        }
        this.stopObservingProjectedContent?.();
        this.stopObservingProjectedContent = null;
    }

    /**
     * Updates the ARIA association with the ID and removes only the previous registration.
     */
    private synchronizeMessageId(): void {
        const id = this.resolvedId();
        if (id === this.registeredId) {
            return;
        }
        if (this.registeredId !== null) {
            this.formItem.unregisterMessage(this.registeredId);
        }
        this.formItem.registerMessage(id);
        this.registeredId = id;
    }

    /**
     * Rechecks whether projected content exists.
     */
    private refreshProjectedContent(): void {
        this.hasProjectedContent.set(this.detectProjectedContent());
    }

    /**
     * Detects caller-provided message content. Projection stays mounted so the check can discover
     * new text. Ignores the internal fallback span.
     *
     * @returns True if projected content exists.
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

                if (element.hasAttribute('data-ui-form-message-fallback')) {
                    continue;
                }

                return true;
            }
        }

        return false;
    }
}
