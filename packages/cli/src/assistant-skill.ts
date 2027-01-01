import { join } from 'node:path';
import type { CliContext } from './commands.js';
import { readTextFile } from './fs.js';

export const ASSISTANT_SKILL_PATH = 'skills/iex-ui/SKILL.md';

/**
 * Print the public skill from the launcher's catalog without inspecting the consumer's
 * own skill files. The output stream supplies the final newline for shell redirection.
 *
 * @param context Checkout or installed catalog and the caller's output stream.
 * @param values Positional arguments, which this read-only command does not accept.
 */
export function printAssistantSkill(context: CliContext, values: readonly string[]): void {
    if (values.length) throw new Error('Usage: iex-ui skill');
    context.stdout(readTextFile(join(context.rootDir, ASSISTANT_SKILL_PATH)).trimEnd());
}
