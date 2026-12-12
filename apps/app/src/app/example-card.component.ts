import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExampleGridDirective } from './demo/example-grid.directive';

/**
 * Pairs a caption with a working example while leaving interactions inside the example
 * untouched. In the gallery, the link opens documentation and shows the import path on hover.
 * Standalone cards show the path as plain text and require no active route.
 */
@Component({
    selector: 'iex-example-card',
    imports: [RouterLink],
    template: `
        <article class="example-card">
            <header class="example-card__header">
                <div>
                    <h2>{{ title() }}</h2>
                    <p>{{ description() }}</p>
                </div>
                @if (componentName(); as component) {
                    <a
                        class="example-card__link"
                        [routerLink]="['/components', component]"
                        [attr.aria-label]="'Open ' + title() + ' documentation'"
                        [attr.title]="'View documentation for ' + packageName()"
                    >
                        <svg
                            class="demo-icon rtl:-scale-x-100"
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                        >
                            <path d="M5 19 19 5M6 5h13v13" />
                        </svg>
                    </a>
                } @else if (packageName(); as name) {
                    <code dir="ltr">{{ name }}</code>
                }
            </header>

            <div class="example-card__stage">
                <div class="example-card__preview">
                    <ng-content />
                </div>
            </div>
        </article>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExampleCardComponent {
    readonly title = input.required<string>();
    readonly description = input.required<string>();
    readonly packageName = input<string | null>(null);

    private readonly gallery = inject(ExampleGridDirective, { optional: true });

    /**
     * Adds a link only to cards on a section page. Standalone examples work without router
     * providers.
     */
    protected readonly componentName = computed(() => {
        const name = this.packageName();
        const prefix = '@ui/components/';
        return this.gallery && name?.startsWith(prefix) ? name.slice(prefix.length) : null;
    });
}
