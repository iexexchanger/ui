/** JSON object with unknown values until its schema has been checked. */
export type JsonObject = Record<string, unknown>;

/** Reject arrays and null where a configuration object is required. */
function isJsonObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Narrows external data without assuming its application type. */
export function requireJsonObject(value: unknown, label: string): JsonObject {
    if (!isJsonObject(value)) {
        throw new Error(`${label} must be an object.`);
    }

    return value;
}

/** Rejects empty names, versions, and paths. */
export function requireNonEmptyString(value: unknown, label: string): string {
    if (typeof value !== 'string' || value.trim().length === 0) {
        throw new Error(`${label} must be a non-empty string.`);
    }

    return value;
}

/** Checks every array element so callers get a typed result. */
export function requireStringArray(value: unknown, label: string): string[] {
    if (!Array.isArray(value)) {
        throw new Error(`${label} must be an array of strings.`);
    }

    return value.map((entry: unknown, index: number) => requireNonEmptyString(entry, `${label}[${index}]`));
}

/** Builds a typed map from validated values and leaves the original object intact. */
export function requireStringRecord(value: unknown, label: string): Record<string, string> {
    const record = requireJsonObject(value, label);
    const entries = Object.entries(record).map(([key, entry]): [string, string] => [
        key,
        requireNonEmptyString(entry, `${label}.${key}`),
    ]);

    return Object.fromEntries(entries);
}
