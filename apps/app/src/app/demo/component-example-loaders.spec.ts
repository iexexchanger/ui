import { EXAMPLE_LOADERS } from './examples/example-loaders';
import { CATALOG } from './catalog';
import { NgComponentOutlet, ViewportScroller } from '@angular/common';
import { Component } from '@angular/core';
import type { OnDestroy, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { ParamMap } from '@angular/router';
import { BehaviorSubject, EMPTY } from 'rxjs';
import { ComponentPageComponent } from './component-page.component';
import { COMPONENT_EXAMPLE_LOADERS } from './examples/example-loaders';
import type { ExampleLoaders } from './examples/example-loaders';
import { DemoAssetsService } from './demo-assets.service';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';

/**
 * Tracks creation of the requested example and cleanup of its outlet during navigation.
 */
@Component({ template: '<span>First component family</span>' })
class FirstDetailedExamples implements OnDestroy {
    static destroyed = 0;

    /**
     * Records when Angular destroys the previous example in the outlet.
     */
    ngOnDestroy(): void {
        FirstDetailedExamples.destroyed += 1;
    }
}

/**
 * Distinguishes the current route from a late response for the previous route.
 */
@Component({ template: '<span>Second component family</span>' })
class SecondDetailedExamples {}

/**
 * Creates a controllable import promise without timers or network requests.
 *
 * @returns The component promise and a function to resolve it on demand.
 */
function deferredExample(): {
    promise: Promise<Type<unknown>>;
    resolve: (value: Type<unknown>) => void;
} {
    let complete: ((value: Type<unknown>) => void) | undefined;
    const promise = new Promise<Type<unknown>>((resolve) => {
        complete = resolve;
    });
    return {
        promise,
        resolve: (value): void => {
            if (!complete) throw new Error('The example loader did not start.');
            complete(value);
        },
    };
}

/**
 * Isolates example loading from HTTP and page layout. The test template keeps the real flow
 * from the route through switchMap and toSignal to the outlet. Supply the page's actual
 * CSS inline because this JIT fixture runs outside the Angular application builder.
 *
 * @param loaders Lazy entry points for the component families under test.
 * @returns The rendered view and a source for subsequent navigation events.
 */
async function setupExamples(loaders: ExampleLoaders): Promise<{
    fixture: ComponentFixture<ComponentPageComponent>;
    parameters: BehaviorSubject<ParamMap>;
}> {
    const parameters = new BehaviorSubject(convertToParamMap({ component: 'button' }));
    TestBed.configureTestingModule({
        providers: [
            { provide: COMPONENT_EXAMPLE_LOADERS, useValue: loaders },
            {
                provide: DemoAssetsService,
                useValue: { reference: () => EMPTY, source: () => EMPTY },
            },
            { provide: ViewportScroller, useValue: { scrollToAnchor: vi.fn() } },
            {
                provide: ActivatedRoute,
                useValue: {
                    paramMap: parameters,
                    fragment: new BehaviorSubject<string | null>(null),
                    snapshot: { paramMap: parameters.value, fragment: null },
                },
            },
        ],
    });
    TestBed.overrideTemplate(
        ComponentPageComponent,
        `
        @if (exampleComponent(); as component) { <ng-container [ngComponentOutlet]="component" /> }
        @if (exampleState().status === 'error') { <button (click)="retryExamples()">Retry</button> }
    `,
    );
    const styleUrl = './component-page.component.css';
    TestBed.overrideComponent(ComponentPageComponent, { remove: { styleUrl } });
    TestBed.overrideComponent(ComponentPageComponent, {
        set: {
            imports: [NgComponentOutlet],
            styles: [readFileSync(resolve('apps/app/src/app/demo', styleUrl), 'utf8')],
        },
    });
    const fixture = TestBed.createComponent(ComponentPageComponent);
    await fixture.whenStable();
    return { fixture, parameters };
}

describe('Lazy loading of detailed examples', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        FirstDetailedExamples.destroyed = 0;
    });
    it('provides a separate entry point for every component family in the catalog', () => {
        expect(Object.keys(EXAMPLE_LOADERS).sort()).toEqual(
            CATALOG.map((entry) => entry.name).sort(),
        );
    });

    it('imports only the matching example entry point through the lightweight manifest', () => {
        const source = ts.createSourceFile(
            'example-loaders.ts',
            readFileSync(resolve('apps/app/src/app/demo/examples/example-loaders.ts'), 'utf8'),
            ts.ScriptTarget.Latest,
            true,
        );
        const paths: string[] = [];
        /**
         * Checks the actual chunk boundaries that a mock loader cannot exercise.
         *
         * @param node Syntax node in the loader manifest.
         */
        function visit(node: ts.Node): void {
            if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
                expect(node.moduleSpecifier.text).toBe('@angular/core');
            }
            if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
                const argument = node.arguments[0];
                if (!argument || !ts.isStringLiteral(argument)) {
                    throw new Error('Each family must use import() with a static path.');
                }
                paths.push(argument.text);
            }
            ts.forEachChild(node, visit);
        }
        visit(source);
        expect(paths.sort()).toEqual(
            CATALOG.map((entry) => `./${entry.name}-examples.component`).sort(),
        );
    });

    it('loads only the requested family and leaves its siblings and parent section unloaded', async () => {
        const button = vi
            .fn<() => Promise<Type<unknown>>>()
            .mockResolvedValue(FirstDetailedExamples);
        const checkbox = vi
            .fn<() => Promise<Type<unknown>>>()
            .mockResolvedValue(SecondDetailedExamples);
        const foundations = vi
            .fn<() => Promise<Type<unknown>>>()
            .mockResolvedValue(SecondDetailedExamples);
        const { fixture } = await setupExamples({ button, checkbox, foundations });
        const root: HTMLElement = fixture.nativeElement;
        expect(root.textContent).toContain('First component family');
        expect(button).toHaveBeenCalledOnce();
        expect(checkbox).not.toHaveBeenCalled();
        expect(foundations).not.toHaveBeenCalled();
    });

    it('ignores a late import after a route change', async () => {
        const pending = deferredExample();
        const { fixture, parameters } = await setupExamples({
            button: () => pending.promise,
            checkbox: () => Promise.resolve(SecondDetailedExamples),
        });
        parameters.next(convertToParamMap({ component: 'checkbox' }));
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.textContent).toContain('Second component family');
        pending.resolve(FirstDetailedExamples);
        await fixture.whenStable();
        expect(root.textContent).toContain('Second component family');
        expect(root.textContent).not.toContain('First component family');
    });

    it('retries only the failed import and clears the previous outlet', async () => {
        const button = vi
            .fn<() => Promise<Type<unknown>>>()
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce(FirstDetailedExamples);
        const { fixture, parameters } = await setupExamples({
            button,
            checkbox: () => Promise.resolve(SecondDetailedExamples),
        });
        const root: HTMLElement = fixture.nativeElement;
        const retry = root.querySelector('button');
        if (!retry) throw new Error('A failed import must offer a retry.');
        retry.click();
        await fixture.whenStable();
        expect(button).toHaveBeenCalledTimes(2);
        expect(root.textContent).toContain('First component family');

        parameters.next(convertToParamMap({ component: 'checkbox' }));
        await fixture.whenStable();
        expect(root.textContent).toContain('Second component family');
        expect(FirstDetailedExamples.destroyed).toBe(1);
    });

    it('offers a retry after a synchronous loader error and restores the example', async () => {
        const button = vi
            .fn<() => Promise<Type<unknown>>>()
            .mockImplementationOnce(() => {
                throw new Error('The loader could not start the import');
            })
            .mockResolvedValueOnce(FirstDetailedExamples);
        const { fixture } = await setupExamples({ button });
        const root: HTMLElement = fixture.nativeElement;
        const retry = root.querySelector('button');
        if (!retry) throw new Error('A synchronous failure must offer a retry.');

        retry.click();
        await fixture.whenStable();

        expect(button).toHaveBeenCalledTimes(2);
        expect(root.textContent).toContain('First component family');
        expect(root.querySelector('button')).toBeNull();
    });

    it('releases examples when navigating to an unknown component family', async () => {
        const load = vi.fn<() => Promise<Type<unknown>>>().mockResolvedValue(FirstDetailedExamples);
        const { fixture, parameters } = await setupExamples({ button: load });
        const root: HTMLElement = fixture.nativeElement;
        expect(root.textContent).toContain('First component family');
        parameters.next(convertToParamMap({ component: 'unknown-family' }));
        await fixture.whenStable();
        expect(root.textContent).not.toContain('First component family');
        expect(FirstDetailedExamples.destroyed).toBe(1);
        expect(load).toHaveBeenCalledOnce();
    });
});
