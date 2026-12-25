/* The picked CSV is handed to the import screen here: files are too large for route params. */
let text: string | null = null;
export const setCsvText = (t: string) => void (text = t);
export const getCsvText = () => text;
