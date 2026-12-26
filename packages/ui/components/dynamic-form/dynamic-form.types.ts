/**
 * Field names address siblings only. Nested objects and repeated groups keep their shape
 * in the model while native controls and server errors use dotted paths.
 */
export interface UiDynamicValue {
    readonly [key: string]: string | UiDynamicValue | readonly UiDynamicValue[];
}

/**
 * Options are plain strings so the native select, application model and FormData agree.
 */
export interface UiDynamicOption {
    readonly label: string;
    readonly value: string;
}

/**
 * A condition compares one sibling without evaluating code or following arbitrary paths.
 */
export interface UiFieldCondition {
    readonly field: string;
    readonly equals: string;
}

/**
 * The optional validator is a key in the host's trusted registry. Steps are one-based
 * and are inherited by all descendants of a group.
 */
interface FieldBase {
    readonly name: string;
    readonly label: string;
    readonly step?: number;
    readonly when?: UiFieldCondition;
}

/**
 * Editors retain text drafts. Only an approved custom template can supply another editor.
 */
export type UiDynamicEditor = FieldBase & {
    readonly required?: boolean;
    readonly requiredWhen?: UiFieldCondition;
    readonly dependsOn?: readonly string[];
    readonly compute?: string;
    readonly validator?: string;
} & (
        | {
              readonly type:
                  | 'text'
                  | 'email'
                  | 'textarea'
                  | 'password'
                  | 'number'
                  | 'date'
                  | 'date-range'
                  | 'time'
                  | 'checkbox'
                  | 'switch'
                  | 'color'
                  | 'file'
                  | 'otp'
                  | 'slider';
          }
        | { readonly type: 'decimal'; readonly scale?: number }
        | {
              readonly type: 'select' | 'combobox' | 'radio' | 'multi-select';
              readonly options?: readonly UiDynamicOption[];
              readonly source?: string;
          }
        | { readonly type: 'custom'; readonly template: string }
    );

/**
 * A group stores a nested object. Each repeat row stores its own such object.
 */
export type UiDynamicField =
    | UiDynamicEditor
    | (FieldBase & {
          readonly type: 'group' | 'repeat';
          readonly fields: readonly UiDynamicField[];
      });

/**
 * Templates receive the current string and a checked write callback. Use the supplied
 * ID, name and error ID for native form associations.
 */
export interface UiDynamicFieldContext {
    readonly $implicit: string;
    readonly id: string;
    readonly name: string;
    readonly disabled: boolean;
    readonly errorId: string | null;
    readonly update: (value: string) => void;
}

export type UiDynamicValidator = (
    value: string,
    data: UiDynamicValue,
    signal: AbortSignal,
) => string | null | Promise<string | null>;

/**
 * Inputs are copied from declared earlier siblings within the same repeat item.
 * Host callbacks, never strings in the schema, implement the actual operations.
 */
export type UiFieldInputs = Readonly<Record<string, string>>;
export type UiFieldCalculation = (inputs: UiFieldInputs) => string;
export type UiFieldSource = (
    inputs: UiFieldInputs,
    signal: AbortSignal,
) => Promise<readonly UiDynamicOption[]>;

/**
 * Native files remain outside the serializable model. Consumers can submit them
 * using the enclosing FormData or keep an application-owned upload session.
 */
export interface UiFieldFile {
    readonly path: string;
    readonly file: File | null;
}
