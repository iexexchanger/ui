import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiInputDirective } from '@ui/components/input';
import { UiPagePanelComponent } from '@ui/components/page-panel';

/**
 * Filters the same collection from the inline or compact filter view.
 */
@Component({
    selector: 'iex-page-panel-preview',
    imports: [UiPagePanelComponent, UiInputDirective],
    templateUrl: './page-panel-preview.component.html',
    host: { class: 'grid w-full min-w-0 gap-3' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagePanelPreviewComponent {
    protected readonly query = signal('');
    protected readonly results = computed(() => {
        const term = this.query().trim().toLowerCase();
        return ['Design review', 'Product launch', 'Team planning'].filter((name) =>
            name.toLowerCase().includes(term),
        );
    });
}
