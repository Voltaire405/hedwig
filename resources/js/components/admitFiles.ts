import { fileSize } from '@/components/fileSize';

export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 1024 ** 3;

// The batch that would pass MAX_FILES is dropped whole, so the Usuario never has to guess which of its Archivos made it.
export function admitFiles(current: File[], incoming: File[]) {
    const notices: string[] = [];
    const admissible = incoming.filter((file) => {
        if (file.size === 0) {
            notices.push(`«${file.name}» está vacío.`);
        } else if (file.size > MAX_FILE_BYTES) {
            notices.push(`«${file.name}» supera el máximo de ${fileSize(MAX_FILE_BYTES)}.`);
        } else {
            return true;
        }

        return false;
    });
    if (admissible.length > 0 && current.length + admissible.length > MAX_FILES) {
        notices.push(`Un Mensaje lleva como máximo ${MAX_FILES} Archivos.`);

        return { files: current, notices };
    }

    return { files: [...current, ...admissible], notices };
}
