import { parseUiDecimal } from '../decimal-field/decimal';
import type {
    UiDynamicEditor,
    UiDynamicField,
    UiDynamicValue,
    UiFieldInputs,
    UiFieldCalculation,
} from './dynamic-form.types';

/**
 * Every editor owns one native field path. Structural rows render a heading or a button.
 */
export type FormRow = {
    readonly path: string;
    readonly step: number;
    readonly label: string;
    readonly key: string;
} & (
    | {
          readonly kind: 'editor';
          readonly field: UiDynamicEditor;
          readonly value: string;
          readonly required: boolean;
          readonly inputs: UiFieldInputs;
      }
    | { readonly kind: 'group' }
    | { readonly kind: 'add'; readonly canAdd: boolean }
    | { readonly kind: 'remove'; readonly group: string; readonly index: number }
);

/**
 * Reject malformed branches without coercing objects to text.
 */
function isGroup(value: unknown): value is UiDynamicValue {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reserve the cost of hidden sections too. Revealing one must never push a previously
 * valid draft over the rendering limit. Include every repeat item, even an empty group.
 */
function remainingCapacity(
    fields: readonly UiDynamicField[],
    draft: UiDynamicValue,
): ReadonlySet<UiDynamicField> {
    let available = 2000;
    let options = 20000;
    const costs = new Map<UiDynamicField, { fields: number; options: number }>();
    /**
     * Count the editors and options once for each existing row, and once for a potential
     * empty row per repeat definition. Nested repeats start empty.
     */
    function reserve(definitions: readonly UiDynamicField[], source: UiDynamicValue): void {
        for (const field of definitions) {
            available--;
            options -= choiceCost(field);
            if (available < 0 || options < 0)
                throw new Error('Too many rendered form fields or options.');
            if (!('fields' in field)) continue;
            const value = source[field.name];
            if (field.type === 'group') {
                reserve(field.fields, isGroup(value) ? value : {});
                continue;
            }
            const items: readonly UiDynamicValue[] = Array.isArray(value) ? value : [];
            if (items.length > 100) throw new Error('Too many repeat rows.');
            available -= items.length;
            if (available < 0) throw new Error('Too many rendered form fields.');
            for (const item of items) reserve(field.fields, isGroup(item) ? item : {});
            if (!costs.has(field)) {
                const cost = emptyRowCost(field.fields);
                costs.set(field, cost);
            }
        }
    }
    reserve(fields, draft);
    const allowed = new Set<UiDynamicField>();
    for (const [field, cost] of costs) {
        if (cost.fields <= available && cost.options <= options) allowed.add(field);
    }
    return allowed;
}

/**
 * Include a remove button for the new row and reserve all initially collapsed choices.
 */
function emptyRowCost(fields: readonly UiDynamicField[]): { fields: number; options: number } {
    const cost = { fields: 1, options: 0 };
    for (const field of fields) {
        cost.fields++;
        cost.options += choiceCost(field);
        if (field.type === 'group') {
            const nested = emptyRowCost(field.fields);
            cost.fields += nested.fields - 1;
            cost.options += nested.options;
        }
    }
    return cost;
}

/**
 * Collect visible rows and construct an allowlisted submission in the same traversal.
 * Suppressed fields stay in the draft but never enter a validator or a submitted value.
 *
 * @param identityPrefix A fresh prefix remounts native controls after a browser reset
 * without changing field paths, labels or submitted names.
 */
export function buildUiForm(
    fields: readonly UiDynamicField[],
    draft: UiDynamicValue,
    keys: ReadonlyMap<string, readonly number[]>,
    calculations: Readonly<Record<string, UiFieldCalculation>> = {},
    identityPrefix = '',
): { rows: readonly FormRow[]; data: UiDynamicValue; steps: readonly number[] } {
    const rows: FormRow[] = [];
    const available = remainingCapacity(fields, draft);
    /**
     * Repeat identity is independent of the row's current numerical form index.
     */
    function visit(
        definitions: readonly UiDynamicField[],
        source: UiDynamicValue,
        prefix: string,
        identity: string,
        parentStep?: number,
    ): UiDynamicValue {
        const data: Record<string, UiDynamicValue[string]> = {};
        for (const field of definitions) {
            if (field.when && data[field.when.field] !== field.when.equals) continue;
            const path = prefix + field.name;
            const key = identity + field.name;
            const step = parentStep ?? field.step ?? 1;
            const value = source[field.name];
            const meta = { path, key, step, label: field.label };
            if ('fields' in field) {
                rows.push({ ...meta, kind: 'group' });
                if (field.type === 'group') {
                    data[field.name] = visit(
                        field.fields,
                        isGroup(value) ? value : {},
                        path + '.',
                        key + '.',
                        step,
                    );
                    continue;
                }
                const items: readonly UiDynamicValue[] = Array.isArray(value) ? value : [];
                data[field.name] = items.map((item, index) => {
                    const itemPath = path + '.' + index;
                    const itemKey = key + '.' + (keys.get(key)?.[index] ?? index);
                    const child = visit(
                        field.fields,
                        isGroup(item) ? item : {},
                        itemPath + '.',
                        itemKey + '.',
                        step,
                    );
                    rows.push({
                        ...meta,
                        kind: 'remove',
                        path: itemPath,
                        key: itemKey,
                        group: path,
                        index,
                    });
                    return child;
                });
                rows.push({
                    ...meta,
                    kind: 'add',
                    canAdd: items.length < 100 && available.has(field),
                });
            } else {
                const inputs: Record<string, string> = {};
                for (const name of field.dependsOn ?? []) {
                    const sourceValue = data[name];
                    inputs[name] = typeof sourceValue === 'string' ? sourceValue : '';
                }
                const required =
                    !!field.required ||
                    (!!field.requiredWhen &&
                        data[field.requiredWhen.field] === field.requiredWhen.equals);
                let text = typeof value === 'string' ? value : '';
                if (field.compute) {
                    const calculate = calculations[field.compute];
                    if (!calculate) throw new Error('Unknown form calculation.');
                    text = calculate(inputs);
                    if (typeof text !== 'string')
                        throw new Error('Invalid form calculation result.');
                }
                if (field.type === 'file') text = '';
                if (field.type === 'color' && !text) text = '#000000';
                if (field.type === 'slider' && !text) text = '50';
                if ((field.type === 'switch' || field.type === 'checkbox') && !text) text = 'false';
                rows.push({ ...meta, kind: 'editor', field, value: text, required, inputs });
                if (field.type === 'file') continue;
                if (field.type === 'decimal') {
                    const parsed = parseUiDecimal(text, { scale: field.scale ?? 2 });
                    data[field.name] = parsed.kind === 'valid' ? parsed.value : text;
                } else data[field.name] = text;
            }
        }
        return data;
    }
    const data = visit(fields, draft, '', identityPrefix);
    const steps = [...new Set(rows.map((row) => row.step))].sort((a, b) => a - b);
    return { rows, data, steps: steps.length ? steps : [1] };
}

/**
 * Copy only the changed path. Callers pass paths produced by the validated schema.
 * A numeric segment can only address an existing repeat row.
 */
export function updateUiForm(
    data: UiDynamicValue,
    path: string,
    update: (value: UiDynamicValue[string] | undefined) => UiDynamicValue[string],
): UiDynamicValue {
    const parts = path.split('.');
    const name = parts[0];
    const current = data[name];
    if (parts.length === 1) return { ...data, [name]: update(current) };
    if (Array.isArray(current)) {
        const index = Number(parts[1]);
        const rows: readonly UiDynamicValue[] = current;
        return {
            ...data,
            [name]: rows.map((row, i) =>
                i === index ? updateUiForm(row, parts.slice(2).join('.'), update) : row,
            ),
        };
    }
    return {
        ...data,
        [name]: updateUiForm(isGroup(current) ? current : {}, parts.slice(1).join('.'), update),
    };
}

/**
 * Reserve all remotely supplied choices in advance, including invisible repeats.
 */
function choiceCost(field: UiDynamicField): number {
    if ('source' in field && field.source) return 200;
    return 'options' in field ? (field.options?.length ?? 0) : 0;
}
