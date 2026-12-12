import { validProjectName } from './export-plan';

export type ProjectFiles = Readonly<Record<string, string | Uint8Array>>;

const LOCAL_HEADER = 30;
const DIRECTORY_HEADER = 46;
const DIRECTORY_END = 22;

/**
 * Computes the standard ZIP checksum over the file's encoded bytes. A small source archive can
 * skip the extra CRC lookup table.
 *
 * @param bytes Contents of one file without headers.
 * @returns Unsigned CRC-32 for both the local file header and the central directory.
 */
function checksum(bytes: Uint8Array): number {
    let crc = 0xffffffff;
    for (const byte of bytes) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) {
            crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
    }
    return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Stores a known set of source files and local fonts without compression. ZIP fields use
 * little-endian byte order and a fixed date for reproducible exports.
 *
 * @param root Name of the project's single root folder.
 * @param files Binary data or source text keyed by relative path.
 * @returns ZIP data to save as a Blob entirely in the browser.
 * @throws Error if the project name is invalid or a path escapes its folder.
 */
export function projectZip(root: string, files: ProjectFiles): ArrayBuffer {
    if (!validProjectName(root)) {
        throw new Error('Invalid project name.');
    }
    const encoder = new TextEncoder();
    const entries = Object.entries(files).map(([path, content]) => {
        if (
            path.includes('\\') ||
            path.includes(':') ||
            path.split('/').some((part) => !part || part === '.' || part === '..')
        ) {
            throw new Error('Invalid project file path.');
        }
        return {
            name: encoder.encode(root + '/' + path),
            bytes: typeof content === 'string' ? encoder.encode(content) : content,
        };
    });
    const offset = entries.reduce(
        (size, file) => size + LOCAL_HEADER + file.name.length + file.bytes.length,
        0,
    );
    const directorySize = entries.reduce(
        (size, file) => size + DIRECTORY_HEADER + file.name.length,
        0,
    );
    const archive = new Uint8Array(offset + directorySize + DIRECTORY_END);
    const view = new DataView(archive.buffer);

    let file = 0;
    let directory = offset;
    for (const { name, bytes } of entries) {
        view.setUint32(file, 0x04034b50, true);
        view.setUint16(file + 4, 20, true);
        view.setUint16(file + 6, 0x0800, true); // UTF-8
        view.setUint16(file + 12, 33, true); // January 1, 1980
        view.setUint32(file + 14, checksum(bytes), true);
        view.setUint32(file + 18, bytes.length, true);
        view.setUint32(file + 22, bytes.length, true);
        view.setUint16(file + 26, name.length, true);
        archive.set(name, file + LOCAL_HEADER);
        archive.set(bytes, file + LOCAL_HEADER + name.length);

        view.setUint32(directory, 0x02014b50, true);
        view.setUint16(directory + 4, 20, true);
        // Both headers share the version, flags, date, CRC, file sizes, and filename length.
        archive.copyWithin(directory + 6, file + 4, file + LOCAL_HEADER);
        view.setUint32(directory + 42, file, true);
        archive.set(name, directory + DIRECTORY_HEADER);
        file += LOCAL_HEADER + name.length + bytes.length;
        directory += DIRECTORY_HEADER + name.length;
    }

    view.setUint32(directory, 0x06054b50, true);
    view.setUint16(directory + 8, entries.length, true);
    view.setUint16(directory + 10, entries.length, true);
    view.setUint32(directory + 12, directorySize, true);
    view.setUint32(directory + 16, offset, true);
    return archive.buffer;
}
