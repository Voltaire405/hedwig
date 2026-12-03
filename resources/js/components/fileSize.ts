const units = ['B', 'KB', 'MB', 'GB'];

export function fileSize(bytes: number) {
    let size = bytes;
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit += 1;
    }
    const digits = unit === 0 || size >= 10 ? 0 : 1;

    return `${size.toLocaleString('es', { maximumFractionDigits: digits })} ${units[unit]}`;
}
