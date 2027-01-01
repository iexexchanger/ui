import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { UiIconComponent } from '@ui/utils';
import { Contrast } from '@lucide/icons';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';
import { PageFragmentDirective } from '../demo/page-fragment.directive';
import { UiButtonComponent } from '@ui/components/button';
import { UiTypographyComponent } from '@ui/components/typography';
import type { UiTypographyPreset } from '@ui/components/typography';

/**
 * Shows one sample at a time in a column with a limited line length. Samples share density,
 * local theme, and added paragraphs. The column respects the available preview width, including
 * the 360 px desktop preview. Density buttons reserve space for their own labels before
 * sharing any extra width, so a longer label cannot break beside a shorter one.
 */
@Component({
    selector: 'iex-typography-examples',
    imports: [
        UiIconComponent,
        UiButtonComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiTypographyComponent,
        PageFragmentDirective,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="reading-controls" role="group" aria-label="Typography settings">
            <ui-select
                class="w-full max-w-full"
                [items]="samples"
                [value]="sample()"
                (valueChange)="chooseSample($event)"
            >
                <ui-select-trigger size="sm" aria-label="Text sample">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" align="start">
                    @for (option of samples; track option.value) {
                        <ui-select-item [value]="option.value">{{ option.label }}</ui-select-item>
                    }
                </ui-select-content>
            </ui-select>
            <div class="reading-size" role="group" aria-label="Text density">
                @for (option of presets; track option.value) {
                    <button
                        type="button"
                        uiButton
                        size="sm"
                        variant="ghost"
                        [attr.aria-pressed]="preset() === option.value"
                        (click)="preset.set(option.value)"
                    >
                        {{ option.label }}
                    </button>
                }
            </div>
            <button
                uiButton
                type="button"
                class="contrast"
                size="icon"
                variant="outline"
                [attr.aria-pressed]="inverted()"
                aria-label="Invert sample theme"
                title="Invert sample theme"
                (click)="inverted.set(!inverted())"
            >
                <ui-icon [icon]="contrastIcon" aria-hidden="true" />
            </button>
        </div>
        <div class="reading-sample" [class.inverted]="inverted()">
            @switch (sample()) {
                @case ('article') {
                    <article uiTypography [preset]="preset()" data-example="typography-article">
                        <h1>Designing for readers</h1>
                        <p class="text-xl text-muted-foreground">
                            The shape of a page can help readers find their way through a long
                            article.
                        </p>
                        <p>
                            Look at a page before you read it. A
                            <strong>clear heading</strong>
                            tells you where to start. A short paragraph gives you a place to pause.
                            An
                            <em>occasional</em>
                            change in emphasis draws the eye.
                        </p>
                        <h2>Give the page a rhythm</h2>
                        <p>
                            Group related paragraphs under a heading. In a longer guide, add
                            <a iexPageFragment="typography-details">links to sections</a>
                            readers may want to revisit.
                        </p>
                        <blockquote>
                            <p>
                                Leave a little more space above a heading than below it. The eye
                                will group it with the text that follows.
                            </p>
                        </blockquote>
                        <h3>Review a draft</h3>
                        <ul>
                            <li>Read the headings on their own.</li>
                            <li>
                                Check the page at two widths.
                                <ol>
                                    <li>On a phone, look for broken words.</li>
                                    <li>On a larger screen, check the line length.</li>
                                </ol>
                            </li>
                        </ul>
                        <h4>Set the type</h4>
                        <p>
                            Use
                            <code>uiTypography</code>
                            on the article to style its headings, paragraphs and lists together.
                        </p>
                        <pre
                            tabindex="0"
                            aria-label="Command example"
                        ><code>pnpm exec iex-ui add typography</code></pre>
                        <h5>Reading mode</h5>
                        <p>
                            Choose Reading above to increase the type size and the space between
                            lines.
                        </p>
                        <h6>Editor’s note</h6>
                        <p>
                            <small class="text-sm font-medium">
                                Check captions and footnotes at the smallest size, too.
                            </small>
                        </p>
                        <hr />
                        <details id="typography-details">
                            <summary>When to use each setting</summary>
                            <dl>
                                <dt>Default</dt>
                                <dd>Everyday documentation and short articles.</dd>
                                <dt>Compact</dt>
                                <dd>Short messages in a limited space.</dd>
                                <dt>Reading</dt>
                                <dd>Longer essays and guides.</dd>
                            </dl>
                            <p>
                                Press
                                <kbd>Tab</kbd>
                                to move to the next control.
                            </p>
                        </details>
                    </article>
                }
                @case ('utilities') {
                    <div uiTypography [preset]="preset()" data-example="typography-utilities">
                        <p class="text-xl text-muted-foreground">Introductory text — Lead</p>
                        <p class="text-lg font-semibold">Large emphasis — Large</p>
                        <p>
                            <small class="text-sm leading-none font-medium">
                                Short label — Small
                            </small>
                        </p>
                        <p class="text-sm text-muted-foreground">Supporting text — Muted</p>
                    </div>
                }
                @case ('table') {
                    <div uiTypography [preset]="preset()" data-example="typography-table">
                        <h2>Choosing a text size</h2>
                        <table class="type-sizes">
                            <caption>Typography modes</caption>
                            <thead>
                                <tr>
                                    <th scope="col">Mode</th>
                                    <th scope="col">Purpose</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <th scope="row">Default</th>
                                    <td>Guides and reference</td>
                                </tr>
                                <tr>
                                    <th scope="row">Compact</th>
                                    <td>Short messages</td>
                                </tr>
                                <tr>
                                    <th scope="row">Reading</th>
                                    <td>Articles and detailed descriptions</td>
                                </tr>
                            </tbody>
                        </table>
                        <h3>Wide tables</h3>
                        <p>
                            Scroll within the table to read the remaining columns on a narrow
                            screen.
                        </p>
                        <div
                            class="typeset-scroll"
                            tabindex="0"
                            role="region"
                            aria-label="Table with horizontal scrolling"
                        >
                            <table>
                                <thead>
                                    <tr>
                                        <th scope="col">Document</th>
                                        <th scope="col">Updated</th>
                                        <th scope="col">Editor</th>
                                        <th scope="col">State</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>Complete design guide</td>
                                        <td>September 12</td>
                                        <td>Editorial team</td>
                                        <td>Published</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <h3>Long identifiers</h3>
                        <p>
                            <code>{{ longIdentifier }}</code>
                        </p>
                    </div>
                }
                @case ('html') {
                    <div
                        uiTypography
                        [preset]="preset()"
                        [innerHTML]="htmlContent"
                        data-example="typography-html"
                    ></div>
                }
                @case ('exclusion') {
                    <div uiTypography [preset]="preset()" data-example="typography-exclusion">
                        <h2>Embedded controls</h2>
                        <p>
                            Change the text size above. The surrounding article responds while the
                            widget keeps its own spacing.
                        </p>
                        <div
                            data-not-typeset
                            class="mt-4 rounded-lg border p-3 text-sm leading-5"
                            data-example="typography-widget"
                        >
                            <h4 class="text-base font-medium">Independent card</h4>
                            <p class="mt-2 text-muted-foreground">
                                It keeps its own sizing and spacing.
                            </p>
                            <button
                                type="button"
                                uiButton
                                size="sm"
                                variant="outline"
                                class="mt-3"
                                [attr.aria-pressed]="saved()"
                                (click)="saved.set(!saved())"
                            >
                                {{ saved() ? 'Saved' : 'Save article' }}
                            </button>
                            <div
                                uiTypography
                                class="mt-3 text-sm"
                                data-example="typography-nested-exclusion"
                            >
                                <p>The nested container is also excluded from typography styles.</p>
                            </div>
                        </div>
                    </div>
                }
                @case ('stream') {
                    <div class="mb-6 flex flex-wrap gap-2">
                        <button
                            type="button"
                            uiButton
                            size="sm"
                            variant="outline"
                            [disabled]="paragraphs().length >= 5"
                            (click)="appendParagraph()"
                        >
                            Add paragraph
                        </button>
                        <button
                            type="button"
                            uiButton
                            size="sm"
                            variant="ghost"
                            [disabled]="paragraphs().length === 1"
                            (click)="resetParagraphs()"
                        >
                            Reset text
                        </button>
                    </div>
                    <div uiTypography [preset]="preset()" data-example="typography-stream">
                        <h2>Growing document</h2>
                        @for (paragraph of paragraphs(); track $index) {
                            <p>{{ paragraph }}</p>
                        }
                    </div>
                }
                @case ('rtl') {
                    <article
                        uiTypography
                        [preset]="preset()"
                        dir="rtl"
                        lang="ar"
                        data-example="typography-rtl"
                    >
                        <h2>نص واضح وسهل القراءة</h2>
                        <p>تتبع المسافات والقوائم اتجاه النص تلقائياً.</p>
                        <blockquote>
                            <p>يساعد التنسيق الجيد على فهم المحتوى.</p>
                        </blockquote>
                        <ol>
                            <li>الفكرة الأساسية</li>
                            <li>التفاصيل الإضافية</li>
                        </ol>
                    </article>
                }
            }
        </div>
    `,
    styles: `
        :host {
            display: block;
            width: 100%;
            min-width: 0;
            container-type: inline-size;
            --paper: var(--background);
            --ink: var(--foreground);
        }
        .reading-controls {
            display: grid;
            grid-template-columns: minmax(0, 12rem) auto 2.25rem;
            align-items: center;
            gap: 0.75rem;
            padding-block-end: 1.25rem;
            border-block-end: 1px solid var(--border);
        }
        .contrast {
            height: 2.25rem;
            box-shadow: none;
            width: 2.25rem;
        }
        .reading-size {
            justify-self: end;
            display: flex;
            padding: 3px;
            border: 1px solid var(--border);
            border-radius: var(--radius);
        }
        .reading-size button {
            flex: auto;
            padding-inline: clamp(0.375rem, 2cqi, 0.875rem);
            color: var(--muted-foreground);
        }
        .reading-size button[aria-pressed='true'],
        .contrast[aria-pressed='true'] {
            background: var(--muted);
            color: var(--foreground);
        }
        .reading-sample {
            min-width: 0;
            max-width: 68ch;
            margin: clamp(1.5rem, 5cqi, 2.75rem) auto 0;
        }
        .inverted {
            --background: var(--ink);
            --foreground: var(--paper);
            --muted: color-mix(in oklab, var(--paper) 12%, var(--ink));
            --muted-foreground: color-mix(in oklab, var(--paper) 76%, var(--ink));
            --border: color-mix(in oklab, var(--paper) 28%, var(--ink));
            --accent: var(--muted);
            --accent-foreground: var(--paper);
            background: var(--background);
            color: var(--foreground);
            border-radius: var(--radius);
            padding: clamp(0.75rem, 4cqi, 2rem);
        }
        @container (width < 22rem) {
            .type-sizes {
                font-size: 0.875em;
            }
            .type-sizes :is(th, td) {
                padding-inline: 0;
            }
            .type-sizes th:first-child {
                width: 42%;
                padding-inline-end: 0.375rem;
            }
        }
        @container (width < 35rem) {
            .reading-controls {
                grid-template-columns: minmax(0, 1fr) 2.25rem;
                gap: 0.625rem;
            }
            .reading-size {
                grid-column: 1 / -1;
                grid-row: 2;
                justify-self: stretch;
                flex-wrap: wrap;
            }
            .contrast {
                grid-column: 2;
                grid-row: 1;
            }
        }
    `,
})
export class TypographyExamplesComponent {
    protected readonly contrastIcon = Contrast;
    protected readonly samples = [
        { value: 'article', label: 'Article' },
        { value: 'utilities', label: 'Text styles' },
        { value: 'table', label: 'Tables' },
        { value: 'html', label: 'HTML content' },
        { value: 'exclusion', label: 'Nested widget' },
        { value: 'stream', label: 'Live updates' },
        { value: 'rtl', label: 'Right to left' },
    ] as const;
    protected readonly sample = signal<(typeof this.samples)[number]['value']>('article');
    protected readonly inverted = signal(false);
    protected readonly saved = signal(false);

    /**
     * Accepts supported options only. Unknown keys leave the current article visible.
     * @param value Selected identifier emitted by the text sample listbox.
     */
    protected chooseSample(value: UiSelectValue): void {
        for (const option of this.samples) {
            if (option.value === value) {
                this.sample.set(option.value);
                return;
            }
        }
    }

    /**
     * The public API type ties labels to supported modes. Switching modes updates the component
     * input and preserves the example markup.
     */
    protected readonly presets: readonly {
        readonly value: UiTypographyPreset;
        readonly label: string;
    }[] = [
        { value: 'default', label: 'Default' },
        { value: 'compact', label: 'Compact' },
        { value: 'reading', label: 'Reading' },
    ];

    protected readonly preset = signal<UiTypographyPreset>('default');

    protected readonly paragraphs = signal<readonly string[]>([
        'The first paragraph keeps its position when another is added.',
    ]);
    protected readonly longIdentifier =
        'document_reference_0123456789_abcdefghijklmnopqrstuvwxyz_0123456789_abcdefghijklmnopqrstuvwxyz';
    protected readonly htmlContent = `
        <h2>Existing markup</h2>
        <p>Styles also work with the standard <strong>innerHTML</strong>.</p>
        <ul>
            <li>Headings</li>
            <li>Paragraphs and lists</li>
        </ul>
    `;

    /**
     * Appends a paragraph without replacing earlier nodes. A limit keeps the demo document
     * manageable.
     */
    protected appendParagraph(): void {
        if (this.paragraphs().length >= 5) {
            return;
        }

        this.paragraphs.update((current) => [
            ...current,
            `Paragraph ${current.length + 1}. New content adds its own spacing.`,
        ]);
    }

    /**
     * Restores the original paragraph so users can repeat the example. Keeping the first array
     * element lets Angular reuse its DOM node.
     */
    protected resetParagraphs(): void {
        this.paragraphs.update((current) => current.slice(0, 1));
    }
}
