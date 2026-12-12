import { ChangeDetectionStrategy, Component } from '@angular/core';
import { injectUiMessageScrollerVisibility } from '@ui/components/message-scroller';

/**
 * Tracks visible messages while the diagnostics panel is open. Hiding the panel unsubscribes
 * the helper so the feed can stop calculating visibility.
 */
@Component({
    selector: 'iex-message-scroller-status',
    host: { class: 'block min-w-0 text-xs text-muted-foreground' },
    template: `
        <p class="[overflow-wrap:anywhere]">
            Current conversation: {{ visibility().currentAnchorId ?? '—' }}. Visible messages:
            {{ visibility().visibleMessageIds.join(', ') || '—' }}.
        </p>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageScrollerStatusComponent {
    protected readonly visibility = injectUiMessageScrollerVisibility();
}
