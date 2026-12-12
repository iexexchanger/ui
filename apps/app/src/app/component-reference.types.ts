/** Public component API extracted from TypeScript when the docs are built. */
export interface ComponentMemberReference {
    readonly name: string;
    readonly binding: string;
    readonly kind: 'input' | 'model' | 'output';
    readonly type: string;
    /** Display type with Angular's internal signal wrappers removed. */
    readonly valueType: string;
    /** Default value read from the syntax tree at build time. */
    readonly defaultValue: string;
    readonly declaration: string;
    readonly description: string;
}

export interface ComponentPartReference {
    readonly name: string;
    readonly selector: string;
    readonly source: string;
    readonly members: readonly ComponentMemberReference[];
}

export interface ComponentReference {
    readonly name: string;
    readonly parts: readonly ComponentPartReference[];
    readonly keys: readonly string[];
    readonly exampleRoute: string;
    readonly exampleSource: string;
    readonly example: string;
    /** Exact markup for the compact preview, or null to show the full example. */
    readonly preview: string | null;
}

/** Send only the fields the demo uses to the browser. */
export type DemoMemberReference = Pick<
    ComponentMemberReference,
    'name' | 'binding' | 'kind' | 'valueType' | 'defaultValue'
>;

export interface DemoPartReference extends Pick<ComponentPartReference, 'name' | 'selector'> {
    readonly members: readonly DemoMemberReference[];
}

export interface DemoComponentReference extends Pick<
    ComponentReference,
    'name' | 'keys' | 'example' | 'preview'
> {
    readonly parts: readonly DemoPartReference[];
}
