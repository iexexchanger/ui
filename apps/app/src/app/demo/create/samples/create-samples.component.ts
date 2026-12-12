import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ComponentPreviewComponent } from '../../component-preview.component';
import { EXAMPLE_LOADERS } from '../../examples/example-loaders';
import { COMPONENT_PREVIEW_LOADERS, PREVIEW_LOADERS } from '../../previews/preview-loaders';
import type { CreateDesign } from '../create-design';
import { StyleSamplesComponent } from './style-samples.component';
import { WorkspaceSamplesComponent } from './workspace-samples.component';

/**
 * Resolves a collection or component by name from the editor. A local provider adds detailed
 * catalog examples to the compact previews. The shared loader handles retries, network errors,
 * and cancellation when users switch families quickly.
 */
@Component({
    selector: 'iex-create-samples',
    imports: [ComponentPreviewComponent, StyleSamplesComponent, WorkspaceSamplesComponent],
    providers: [
        {
            provide: COMPONENT_PREVIEW_LOADERS,
            useValue: { ...EXAMPLE_LOADERS, ...PREVIEW_LOADERS },
        },
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @switch (design().sample) {
            @case ('preview-02') {
                <iex-workspace-samples [design]="design()" />
            }
            @case ('preview') {
                <iex-style-samples [design]="design()" />
            }
            @default {
                <div class="component-preview-frame" [attr.data-family]="design().sample">
                    <div class="component-preview-stage">
                        <iex-component-preview
                            [name]="design().sample"
                            [class.doc-full-examples]="!compact(design().sample)"
                        />
                    </div>
                </div>
            }
        }
    `,
    styles: `
        :host {
            display: block;
            min-width: 0;
            font-family: var(--font-sans);
            color: var(--foreground);
        }

        .component-preview-frame {
            border: 0;
            max-width: 56rem;
            margin-inline: auto;
        }

        .component-preview-stage {
            min-height: min(60svh, 34rem);
            padding-inline: 0;
        }

        /* The switch hit area extends 12 px beyond the visible track. */
        .component-preview-frame[data-family='field'] .component-preview-stage {
            padding-inline: 0.75rem;
        }

        .doc-full-examples {
            width: var(--sample-width, 100%);
        }
    `,
})
export class CreateSamplesComponent {
    readonly design = input.required<CreateDesign>();

    /**
     * Detailed examples include their own cards. Give them the same responsive layout they use
     * in the component reference.
     * @param family Component name in the catalog.
     */
    protected compact(family: string): boolean {
        return Object.hasOwn(PREVIEW_LOADERS, family);
    }
}
