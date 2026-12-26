import type { UiDynamicField, UiDynamicOption } from './dynamic-form.types';
import { identifier, record } from './field-guards';

/**
 * A top-level control becomes a named property of its native form. Do not let a
 * schema mask the methods and collections used for event handling or submission.
 * Dotted paths in nested groups cannot collide with these property names.
 */
const nativeFormKeys = new Set([
    'submit',
    'requestSubmit',
    'reset',
    'checkValidity',
    'reportValidity',
    'elements',
    'addEventListener',
    'removeEventListener',
    'dispatchEvent',
    'querySelector',
    'querySelectorAll',
    'getAttribute',
    'setAttribute',
    'removeAttribute',
    'attributes',
    'action',
    'method',
    'target',
    'enctype',
    'encoding',
    'noValidate',
    'ownerDocument',
]);

/**
 * Check a schema before rendering, with bounded nesting, option lists and total fields.
 * Accept the original array or a version 2 envelope containing fields and version.
 * Unknown wire versions, ambiguous paths and executable configuration are rejected.
 * @throws When the input is not a supported form schema.
 */
export function parseUiFields(input: unknown): readonly UiDynamicField[] {
    let remaining = 300;
    /**
     * Validate one level and resolve conditions only against already known siblings.
     */
    function fields(value: unknown, depth: number): value is readonly UiDynamicField[] {
        if (!Array.isArray(value) || depth > 6 || value.length > remaining) return false;
        remaining -= value.length;
        const names = new Set<string>();
        const editors = new Set<string>();
        for (const candidate of value) {
            const item: unknown = candidate;
            if (!record(item)) return false;
            const allowed = ['name', 'label', 'type', 'when', 'step'];
            if (item['type'] === 'repeat' || item['type'] === 'group') allowed.push('fields');
            else allowed.push('required', 'validator', 'requiredWhen', 'compute', 'dependsOn');
            if (item['type'] === 'custom') allowed.push('template');
            if (item['type'] === 'decimal') allowed.push('scale');
            if (
                ['select', 'combobox', 'multi-select', 'radio'].some(
                    (type) => type === item['type'],
                )
            )
                allowed.push('options', 'source');
            if (Object.keys(item).some((key) => !allowed.includes(key))) return false;
            const { name, label, step, when, type, required, validator, options, scale, template } =
                item;
            if (!identifier(name) || names.has(name) || typeof label !== 'string' || !label.trim())
                return false;
            const container = type === 'group' || type === 'repeat';
            if (!depth && !container && nativeFormKeys.has(name)) return false;
            if (
                step !== undefined &&
                (depth !== 0 || typeof step !== 'number' || !Number.isSafeInteger(step) || step < 1)
            )
                return false;
            const dependencies = item['dependsOn'];
            if (
                dependencies !== undefined &&
                (!Array.isArray(dependencies) ||
                    dependencies.length > editors.size ||
                    new Set(dependencies).size !== dependencies.length ||
                    !dependencies.every((name) => identifier(name) && editors.has(name)))
            )
                return false;
            if (
                item['compute'] !== undefined &&
                (!identifier(item['compute']) ||
                    !['text', 'number', 'email'].some((editor) => editor === type))
            )
                return false;
            for (const condition of [when, item['requiredWhen']]) {
                if (
                    condition !== undefined &&
                    (!record(condition) ||
                        Object.keys(condition).length !== 2 ||
                        !identifier(condition['field']) ||
                        !editors.has(condition['field']) ||
                        typeof condition['equals'] !== 'string')
                )
                    return false;
            }
            names.add(name);
            if (!container && type !== 'password' && type !== 'file' && type !== 'otp')
                editors.add(name);
            if (required !== undefined && typeof required !== 'boolean') return false;
            if (validator !== undefined && !identifier(validator)) return false;
            switch (type) {
                case 'group':
                case 'repeat':
                    if (!fields(item['fields'], depth + 1)) return false;
                    break;
                case 'select':
                case 'radio':
                case 'multi-select':
                case 'combobox':
                    if (item['source'] !== undefined) {
                        if (!identifier(item['source']) || options !== undefined) return false;
                    } else if (!validChoices(options)) return false;
                    break;
                case 'decimal':
                    if (
                        scale !== undefined &&
                        (typeof scale !== 'number' ||
                            !Number.isInteger(scale) ||
                            scale < 0 ||
                            scale > 38)
                    )
                        return false;
                    break;
                case 'custom':
                    if (!identifier(template)) return false;
                    break;
                case 'textarea':
                case 'password':
                case 'number':
                case 'date':
                case 'date-range':
                case 'time':
                case 'checkbox':
                case 'switch':
                case 'color':
                case 'file':
                case 'otp':
                case 'slider':
                case 'email':
                case 'text':
                    break;
                default:
                    return false;
            }
        }
        return true;
    }
    const list =
        record(input) && input['version'] === 2 && Object.keys(input).length === 2
            ? input['fields']
            : input;
    if (!fields(list, 0)) throw new Error('Invalid UI form schema.');
    return list;
}

/**
 * A remote response must meet the same shape and unique-value constraints as an inline list.
 */
export function validChoices(value: unknown, limit = 2000): value is readonly UiDynamicOption[] {
    if (!Array.isArray(value) || value.length > limit) return false;
    const seen = new Set<string>();
    for (const item of value) {
        if (
            !record(item) ||
            Object.keys(item).length !== 2 ||
            typeof item['value'] !== 'string' ||
            !item['value'] ||
            seen.has(item['value']) ||
            typeof item['label'] !== 'string' ||
            !item['label'].trim()
        )
            return false;
        seen.add(item['value']);
    }
    return true;
}
