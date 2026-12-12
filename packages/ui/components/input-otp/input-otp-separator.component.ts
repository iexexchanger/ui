import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
} from '@angular/core';
import { UiIconComponent } from '../../utils/icon.component';
import { Minus } from '@lucide/icons';

import { cn } from '../../utils';

/**
 * Separator between groups of one-time code slots.
 */
@Component({
    selector: 'ui-input-otp-separator',
    imports: [UiIconComponent],
    template: `
        <ng-content />
        @if (!hasProjectedContent()) {
            <ui-icon [icon]="minusIcon" class="text-xs opacity-70" />
        }
    `,
    host: {
        'data-slot': 'input-otp-separator',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInputOtpSeparatorComponent {
    /**
     * Separator host used to detect projected content.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Icon displayed between groups.
     */
    protected readonly minusIcon = Minus;

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Separator classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex items-center justify-center text-muted-foreground',
            this.className(),
        );
    });

    /**
     * Whether the caller projected custom content.
     */
    protected hasProjectedContent(): boolean {
        return (this.hostElement.textContent ?? '').trim().length > 0;
    }
}
