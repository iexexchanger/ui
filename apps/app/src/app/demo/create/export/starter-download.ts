import type { ExportPlan } from './export-plan';
import { projectZip } from './project-zip';
import { starterFiles } from './starter-project';
import { sources } from './starter-sources.mjs';

/**
 * Keeps source handling and ZIP creation in a lazy module. Archive creation requires neither an
 * external API nor a file system.
 *
 * @param plan Settings captured when the user requested the download.
 * @returns Browser-generated ZIP with an application folder ready to extract.
 */
export function starterArchive(plan: ExportPlan): Blob {
    const data = projectZip(plan.name, starterFiles(plan, sources));
    return new Blob([data], { type: 'application/zip' });
}
