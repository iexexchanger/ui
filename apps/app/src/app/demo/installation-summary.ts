/**
 * Installation footprint for a component's documentation. File and byte totals include
 * transitive dependencies and count each path once.
 */
export interface InstallationSummary {
    readonly files: number;
    readonly bytes: number;
    readonly direct: readonly string[];
    readonly transitive: readonly string[];
    readonly packages: readonly string[];
}
