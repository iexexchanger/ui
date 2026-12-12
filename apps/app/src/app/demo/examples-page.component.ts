import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATALOG, CATALOG_GROUPS } from './catalog';
import { ExamplesNavComponent } from './examples-nav.component';

/**
 * Provides one link per section card. Thumbnails stay out of the tab order and load no form,
 * menu, or chart code. The index below the gallery links directly to every component page.
 */
@Component({
    selector: 'iex-examples-page',
    imports: [RouterLink, ExamplesNavComponent],
    templateUrl: './examples-page.component.html',
    styleUrl: './examples-page.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExamplesPageComponent {
    protected readonly groups = CATALOG_GROUPS;
    protected readonly count = CATALOG.length;
}
