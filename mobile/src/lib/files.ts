import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";

/** Write text to a temp file and open the share sheet (save to Files, Drive, email…). */
export async function shareTextFile(filename: string, content: string, mimeType: string) {
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename, UTI: mimeType === "text/csv" ? "public.comma-separated-values-text" : "public.json" });
}

/** Let the user pick a text file and return its contents, or null if cancelled. */
export async function pickTextFile(kind: "json" | "csv" = "json"): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: kind === "csv" ? ["text/*", "application/csv", "application/vnd.ms-excel"] : ["application/json", "text/plain", "*/*"], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  return new File(res.assets[0].uri).text();
}
