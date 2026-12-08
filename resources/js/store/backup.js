// The export file: { app: "blank", version: 1, exportedAt, notes: [...] }.

export const BACKUP_VERSION = 1;

export class BackupError extends Error {}

/** @param {import('./note-store.js').Note[]} notes */
export function toBackup(notes, now = new Date()) {
    return JSON.stringify({ app: 'blank', version: BACKUP_VERSION, exportedAt: now.toISOString(), notes }, null, 2);
}

function isNote(note, validDoc) {
    return (
        typeof note?.id === 'string' &&
        note.id !== '' &&
        typeof note.token === 'string' &&
        /^[a-z0-9]+$/.test(note.token) &&
        typeof note.title === 'string' &&
        Number.isFinite(note.updated) &&
        note.doc?.type === 'doc' &&
        validDoc(note.doc)
    );
}

/**
 * Reads a backup file. All of it must be sound, or none of it is imported.
 *
 * @param {string} text
 * @param {(doc: object) => boolean} validDoc Whether the editor can show a document.
 * @returns {import('./note-store.js').Note[]}
 */
export function parseBackup(text, validDoc) {
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        data = null;
    }

    if (data?.app !== 'blank') {
        throw new BackupError('That file is not a Blank backup. Nothing was imported.');
    }
    if (data.version !== BACKUP_VERSION) {
        throw new BackupError(`This backup is version ${data.version}, which can't be read here. Nothing was imported.`);
    }
    if (!Array.isArray(data.notes) || !data.notes.every((note) => isNote(note, validDoc))) {
        throw new BackupError('This backup is damaged. Nothing was imported.');
    }

    return data.notes.map(({ id, token, title, updated, doc }) => ({ id, token, title, updated, doc }));
}
