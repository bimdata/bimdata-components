import { useI18n } from "vue-i18n";
import { OTHER_KIND } from "../utils/fileIndex.js";

const TRANSLATED_KINDS = ["POINT_CLOUD", "PHOTOSPHERE", OTHER_KIND];
const DISPLAY = { GLTF: "glTF" };

/**
 * Human readable label of a file kind (see `getFileKind`).
 */
export function useKindLabel() {
  const { t } = useI18n();
  return kind => {
    if (TRANSLATED_KINDS.includes(kind)) return t(`FileManager.kinds.${kind}`);
    return DISPLAY[kind] ?? kind;
  };
}
