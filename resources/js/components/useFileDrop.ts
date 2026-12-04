import { useState, type DragEvent } from 'react';

const carriesFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

// Props to spread on the area that takes dropped Archivos; without them the browser would open the Archivo instead.
export function useFileDrop(onFiles: (files: File[]) => void) {
    const [active, setActive] = useState(false);

    return {
        active,
        props: {
            onDragOver: (event: DragEvent) => {
                if (carriesFiles(event)) {
                    event.preventDefault();
                    setActive(true);
                }
            },
            onDragLeave: (event: DragEvent<HTMLElement>) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setActive(false);
                }
            },
            onDrop: (event: DragEvent) => {
                if (carriesFiles(event)) {
                    event.preventDefault();
                    setActive(false);
                    onFiles([...event.dataTransfer.files]);
                }
            },
        },
    };
}
