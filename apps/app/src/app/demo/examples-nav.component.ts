import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { DEMO_SECTIONS } from './catalog';

/**
 * Links the gallery to interactive sections. RouterLinkActive keeps the current page marked
 * when the URL includes an example fragment or query parameters.
 */
@Component({
    selector: 'iex-examples-nav',
    imports: [RouterLink, RouterLinkActive],
    template: `
        <nav aria-label="Example categories">
            @for (section of sections; track section.path) {
                <a
                    [routerLink]="['/', section.path]"
                    [attr.aria-label]="section.title"
                    routerLinkActive="is-active"
                    ariaCurrentWhenActive="page"
                >
                    {{ section.shortTitle }}
                    <span>{{ section.suffix }}</span>
                </a>
            }
        </nav>
    `,
    styleUrl: './examples-nav.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExamplesNavComponent {
    /**
     * Narrow layouts show the first word and retain the full link name for screen readers and
     * voice navigation.
     */
    protected readonly sections = [
        { path: 'examples', title: 'All examples' },
        ...DEMO_SECTIONS,
    ].map(({ path, title }) => {
        const shortTitle = title.split(' ')[0];
        return { path, title, shortTitle, suffix: title.slice(shortTitle.length) };
    });
}
