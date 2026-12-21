/**
 * Pure helpers used by the file manager to index, search, filter and sort
 * the project DMS tree. Nothing here touches the DOM or the API.
 */

export const FOLDER = "Folder";
export const OTHER_KIND = "OTHER";

export const isFolder = node => node?.nature === FOLDER;

/**
 * Folder ids and document ids come from different tables and may collide,
 * so every entry gets a key that includes its nature.
 */
export const entryKey = node => (isFolder(node) ? "f" : "d") + node.id;

/**
 * Lowercase and strip diacritics so that "etage" matches "Étage".
 */
export function normalize(text = "") {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const EXTENSION_ALIASES = {
  jpg: "JPEG",
  jpeg: "JPEG",
  tif: "TIFF",
  tiff: "TIFF",
  glb: "GLTF",
  gltf: "GLTF",
};

export function getExtension(node) {
  const match = (node.file_name || node.name || "").match(/\.([0-9a-z]+)$/i);
  return match ? match[1].toLowerCase() : "";
}

/**
 * "Kind" of an entry: the model type when the document has been converted
 * into a model (IFC, PDF, DWG, ...), otherwise its extension (DOCX, XLSX, ...).
 */
/** Design System polychrome icons available for file kinds. */
const POLYCHROME_ICONS = {
  IFC: "BIMDataIconFileIfcPolychrome",
  DWG: "BIMDataIconFileDwgPolychrome",
  DXF: "BIMDataIconFileDxfPolychrome",
  PDF: "BIMDataIconFilePdfPolychrome",
  JPEG: "BIMDataIconFileJpegPolychrome",
  PNG: "BIMDataIconFilePngPolychrome",
  POINT_CLOUD: "BIMDataIconFilePointCloudPolychrome",
  PHOTOSPHERE: "BIMDataIconFilePhotospherePolychrome",
};

/** Name of the polychrome icon component of a kind, or null. */
export function kindPolychromeIcon(kind) {
  return POLYCHROME_ICONS[kind] ?? null;
}

export function getFileKind(node) {
  if (isFolder(node)) return FOLDER;
  if (node.model_type && node.model_type !== "null") return node.model_type;
  const ext = getExtension(node);
  if (!ext) return OTHER_KIND;
  return EXTENSION_ALIASES[ext] ?? ext.toUpperCase();
}

/**
 * Walk the tree once and build a flat index.
 *
 * Entries matching `filter` are kept; a folder rejected by `filter` hides its
 * whole subtree (same behaviour as before: it could not be opened).
 *
 * @param {Object} root DMS root folder
 * @param {Function} [filter]
 */
export function buildIndex(root, filter) {
  const entries = [];
  const documents = [];
  const byKey = new Map();
  const tags = new Map();

  const rootEntry = {
    node: root,
    key: entryKey(root),
    parent: null,
    path: [],
    depth: -1,
    children: [],
    kind: FOLDER,
  };
  byKey.set(rootEntry.key, rootEntry);

  const walk = parentEntry => {
    const children = parentEntry.node.children;
    if (!Array.isArray(children)) return;
    const path =
      parentEntry.depth < 0 ? [] : [...parentEntry.path, parentEntry.node];
    const normPath = path.map(n => normalize(n.name)).join(" / ");

    for (const node of children) {
      if (filter && !filter(node)) continue;

      const kind = getFileKind(node);
      const nodeTags = Array.isArray(node.tags) ? node.tags : [];
      for (const tag of nodeTags) {
        if (!tags.has(tag.id)) tags.set(tag.id, tag);
      }

      const entry = {
        node,
        key: entryKey(node),
        parent: parentEntry,
        path,
        depth: parentEntry.depth + 1,
        children: [],
        kind,
        normName: normalize(node.name),
        normPath,
        normExtra: normalize(
          [
            node.file_name,
            kind,
            node.description,
            ...nodeTags.map(t => t.name),
          ]
            .filter(Boolean)
            .join(" ")
        ),
      };

      parentEntry.children.push(entry);
      entries.push(entry);
      byKey.set(entry.key, entry);

      if (isFolder(node)) {
        walk(entry);
      } else {
        documents.push(entry);
      }
    }
  };
  walk(rootEntry);

  return {
    root: rootEntry,
    entries,
    documents,
    byKey,
    tags: Array.from(tags.values()),
  };
}

export function isDescendantOf(entry, ancestor) {
  for (let p = entry.parent; p; p = p.parent) {
    if (p === ancestor) return true;
  }
  return false;
}

export function getAncestors(entry) {
  const ancestors = [];
  for (let p = entry?.parent; p; p = p.parent) ancestors.unshift(p);
  return ancestors;
}

/* ------------------------------------------------------------------------ */
/* Search                                                                   */
/* ------------------------------------------------------------------------ */

export function parseQuery(text) {
  return normalize(text).split(/\s+/).filter(Boolean);
}

const WORD_SEPARATOR = /[\s._\-()[\]/]/;

/**
 * Every term must match the name, the metadata (file name, kind, tags) or the
 * folder path. Returns a relevance score, or -1 when the entry does not match.
 */
export function matchEntry(entry, terms) {
  let score = 0;
  for (const term of terms) {
    const i = entry.normName.indexOf(term);
    if (i === 0) {
      score += 4;
    } else if (i > 0) {
      score += WORD_SEPARATOR.test(entry.normName[i - 1]) ? 3 : 2;
    } else if (entry.normExtra.includes(term)) {
      score += 1;
    } else if (entry.normPath.includes(term)) {
      score += 0.5;
    } else {
      return -1;
    }
  }
  if (entry.normName === terms.join(" ")) score += 4; // exact name match
  return score;
}

/**
 * Split `text` into segments flagged as matching one of the search terms.
 * Rendering segments (instead of injecting HTML) keeps the output safe.
 */
export function highlightSegments(text = "", terms = []) {
  text = String(text ?? "");
  if (!terms.length || !text) return [{ text, match: false }];

  const norm = normalize(text);
  // Some characters change length when normalized: do not risk misalignment.
  if (norm.length !== text.length) return [{ text, match: false }];

  const marks = new Array(text.length).fill(false);
  for (const term of terms) {
    let i = norm.indexOf(term);
    while (i !== -1) {
      marks.fill(true, i, i + term.length);
      i = norm.indexOf(term, i + term.length);
    }
  }

  const segments = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || marks[i] !== marks[start]) {
      segments.push({ text: text.slice(start, i), match: marks[start] });
      start = i;
    }
  }
  return segments;
}

/* ------------------------------------------------------------------------ */
/* Sort                                                                     */
/* ------------------------------------------------------------------------ */

const collator = new Intl.Collator(undefined, {
  numeric: true, // "Level 2" < "Level 10"
  sensitivity: "base",
});

const time = date => (date instanceof Date ? date.getTime() : new Date(date || 0).getTime()) || 0;

const comparators = {
  name: (a, b) => collator.compare(a.node.name || "", b.node.name || ""),
  date: (a, b) => time(a.node.updated_at) - time(b.node.updated_at),
  size: (a, b) => (a.node.size || 0) - (b.node.size || 0),
  kind: (a, b) => collator.compare(a.kind, b.kind),
  relevance: (a, b) => (a.score || 0) - (b.score || 0),
};

/**
 * @param {Array} entries
 * @param {{ key: string, dir: 1 | -1 }} sort
 * @param {boolean} [foldersFirst=true]
 */
export function sortEntries(entries, { key, dir }, foldersFirst = true) {
  const compare = comparators[key] ?? comparators.name;
  return [...entries].sort((a, b) => {
    if (foldersFirst) {
      const fa = isFolder(a.node);
      const fb = isFolder(b.node);
      if (fa !== fb) return fa ? -1 : 1;
    }
    return dir * compare(a, b) || comparators.name(a, b);
  });
}

/* ------------------------------------------------------------------------ */
/* Formatting                                                               */
/* ------------------------------------------------------------------------ */

const UNITS = ["B", "KB", "MB", "GB", "TB"];

export function formatSize(bytes, locale) {
  if (bytes == null || isNaN(bytes)) return "";
  let value = Number(bytes);
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${value.toLocaleString(locale, { maximumFractionDigits: digits })} ${UNITS[unit]}`;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Relative date for the last week ("3 hours ago", "yesterday"),
 * short absolute date otherwise.
 */
export function formatDate(date, locale, justNowLabel = "") {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d)) return "";
  const diff = Date.now() - d.getTime();

  try {
    if (diff >= 0 && diff < 7 * DAY) {
      if (diff < MINUTE && justNowLabel) return justNowLabel;
      const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
      if (diff < HOUR) return rtf.format(-Math.round(diff / MINUTE), "minute");
      if (diff < DAY) return rtf.format(-Math.round(diff / HOUR), "hour");
      return rtf.format(-Math.round(diff / DAY), "day");
    }
    return d.toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d.toLocaleDateString();
  }
}

export function formatFullDate(date, locale) {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d)) return "";
  try {
    return d.toLocaleString(locale);
  } catch {
    return d.toLocaleString();
  }
}

/* ------------------------------------------------------------------------ */
/* Display helpers                                                          */
/* ------------------------------------------------------------------------ */

const KIND_EXTENSIONS = {
  IFC: "ifc",
  PDF: "pdf",
  DWG: "dwg",
  DXF: "dxf",
  JPEG: "jpg",
  PNG: "png",
  TIFF: "tiff",
  POINT_CLOUD: "las",
  PHOTOSPHERE: "jpg",
};

/** A fake file name, used to display the icon matching a file kind. */
export function kindFileName(kind) {
  if (kind === OTHER_KIND) return "";
  return `file.${KIND_EXTENSIONS[kind] ?? String(kind).toLowerCase()}`;
}

/**
 * CSS color of a tag. The API stores hexadecimal colors without "#";
 * named design system colors are supported too.
 */
export function tagColor(tag) {
  const color = tag?.color;
  if (!color) return "var(--color-granite)";
  if (/^#?[0-9a-f]{3,8}$/i.test(color)) {
    return color.startsWith("#") ? color : `#${color}`;
  }
  if (/^[a-z-]+$/i.test(color)) return `var(--color-${color}, ${color})`;
  return color;
}
