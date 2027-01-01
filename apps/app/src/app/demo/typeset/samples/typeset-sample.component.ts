import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Sample IDs shared by the page URL and preview switcher. Each ID selects one document
 * regardless of text styling.
 */
export type TypesetSample =
    'docs' | 'chat' | 'article' | 'changelog' | 'notes' | 'recipe' | 'elements' | 'tailwind';

/**
 * Displays the selected document inside .typeset. Angular compiles the text and markup with the
 * template. Inherited typefaces and spacing let the preview change styles without losing
 * document state. Keyboard users can focus and scroll wide tables, code and equations
 * independently of the sample.
 */
@Component({
    selector: 'iex-typeset-sample',
    imports: [RouterLink],
    host: { lang: 'en' },
    templateUrl: './typeset-sample.component.html',
    styleUrl: './typeset-sample.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypesetSampleComponent {
    readonly sample = input.required<TypesetSample>();

    /**
     * Pass snippets with angle brackets and braces as text. Interpolation preserves indentation
     * in pre and avoids instantiating nested components.
     */
    protected readonly progressState = `import { Component, signal } from '@angular/core';
import { UiProgressComponent } from '@ui/components/progress';

@Component({
    selector: 'app-upload-queue',
    imports: [UiProgressComponent],
    templateUrl: './upload-queue.html',
})
export class UploadQueue {
    readonly completed = signal(5);
    readonly total = 12;
}`;

    protected readonly progressTemplate = `<ui-progress
    label="Uploading recordings"
    labelPosition="top"
    [value]="completed()"
    [max]="total"
    showLabel
    showValue
/>`;

    protected readonly inspectWidth = `const article = document.querySelector('article');
console.log(article.clientWidth, article.scrollWidth);`;

    protected readonly gridStyles = `@media (width >= 48rem) {
    .layout {
        display: grid;
        grid-template-columns: 12rem minmax(0, 1fr);
    }
}

pre {
    overflow-x: auto;
}`;

    protected readonly migration = `- compare(draft, proof);
+ compare({ left: proof, right: draft });`;

    protected readonly readingColumn = `<main class="px-5">
    <article class="typeset mx-auto max-w-[60ch]">
        <h1>A walk through the market</h1>
        <p>At six, the first stall opens.</p>
    </article>
</main>`;

    protected readonly headingStyle = `<h2 class="text-2xl leading-tight text-balance">
    The baker who opens the market every morning
</h2>`;
}
