import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiBreadcrumbComponent, type UiBreadcrumbSelection } from '@ui/components/breadcrumb';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Shows full and collapsed breadcrumbs in the same order. Selecting a parent updates the
 * current path in place. Opening a link in a new tab respects the site's base URL.
 */
@Component({
    selector: 'iex-breadcrumb-detailed-examples',
    imports: [ExampleCardComponent, UiBreadcrumbComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Breadcrumb"
            description="Expand a shortened trail and follow a link back to a parent page."
            packageName="@ui/components/breadcrumb"
        >
            <div class="grid min-w-0 gap-5">
                <ui-breadcrumb
                    ariaLabel="Project location"
                    [items]="path()"
                    [maxItems]="3"
                    [(expanded)]="expanded"
                    (selected)="navigate($event)"
                />
                <div>
                    <button
                        type="button"
                        class="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
                        (click)="reset()"
                    >
                        Reset trail
                    </button>
                </div>
                <ui-breadcrumb
                    dir="rtl"
                    lang="ar"
                    ariaLabel="مكان الصفحة"
                    [items]="[{ label: 'الرئيسية', href: './' }, { label: 'المكونات' }]"
                />
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BreadcrumbDetailedExamplesComponent {
    private readonly initialPath = [
        { label: 'Workspace', href: './' },
        { label: 'Design', href: 'create' },
        { label: 'Components', href: 'components' },
        { label: 'Navigation', href: 'components#data-display' },
        { label: 'Breadcrumb' },
    ];
    protected readonly path = signal(this.initialPath);
    protected readonly expanded = signal(false);

    /**
     * Trims the example to the selected level and preserves native link shortcuts.
     */
    protected navigate({ event, index }: UiBreadcrumbSelection): void {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
        }
        event.preventDefault();
        this.path.set(this.initialPath.slice(0, index + 1));
    }

    /**
     * Restores the original depth and collapses intermediate levels again.
     */
    protected reset(): void {
        this.path.set(this.initialPath);
        this.expanded.set(false);
    }
}
