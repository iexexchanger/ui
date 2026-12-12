import {
    ChangeDetectionStrategy,
    Component,
    ViewEncapsulation,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';
import { cn } from '../../utils';
import type { UiAlertVariant } from './alert.types';

/**
 * Displays an inline alert with separate icon, text, and action slots. The grid reserves the
 * action's full width so long buttons cannot cover the title. Supply the icon directly or mark it
 * with `uiAlertIcon`. Destructive alerts retain a high-contrast foreground with either background.
 */
@Component({
    selector: 'ui-alert',
    template: `
        <ng-content />
    `,
    styleUrl: './alert.component.scss',
    encapsulation: ViewEncapsulation.None,
    host: {
        'data-slot': 'alert',
        '[attr.data-variant]': 'variant()',
        '[attr.data-soft]': 'soft() ? "" : null',
        '[attr.role]': 'role()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlertComponent {
    /**
     * Extends the base layout. Color utilities can express warning and success states without
     * adding variants.
     */
    readonly className = input('', { alias: 'class' });
    readonly variant = input<UiAlertVariant>('default');
    readonly role = input<'alert' | 'status' | 'region'>('alert');

    /**
     * Enables the legacy tinted background for destructive alerts. By default, only the text color
     * changes, leaving the standard surface and border intact.
     */
    readonly soft = input(false, { transform: booleanAttribute });

    /**
     * Combines layout and semantic colors. Falls back for older themes without `error-foreground`
     * and gives custom classes precedence.
     */
    protected readonly hostClass = computed((): string =>
        cn(
            'ui-alert relative grid w-full min-w-0 gap-y-0.5 rounded-lg border px-2.5 py-2 text-start text-sm',
            this.variant() === 'destructive'
                ? 'bg-card text-[color:var(--error-foreground,var(--destructive))]'
                : 'bg-card text-card-foreground',
            this.variant() === 'destructive' && this.soft() && 'border-destructive/20 bg-destructive/6',
            this.className(),
        ),
    );
}
