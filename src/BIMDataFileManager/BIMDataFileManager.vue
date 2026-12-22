<template>
  <div
    ref="root"
    class="bimdata-file-manager"
    :class="`bimdata-file-manager--${layout}`"
    tabindex="-1"
    @keydown="onRootKeyDown"
    @dragenter="onDragEnter"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <BIMDataPDFViewer
      class="bimdata-file-manager__pdf-viewer"
      v-if="pdfToView"
      :pdf="pdfToView"
      :toolbar="false"
      header
    >
      <template #header-left>
        <BIMDataButton
          class="m-l-12"
          width="32px"
          height="32px"
          color="primary"
          ghost
          radius
          icon
          @click="pdfToView = null"
        >
          <BIMDataIconArrow size="xxs" />
        </BIMDataButton>
      </template>
    </BIMDataPDFViewer>

    <!-- Toolbar -->
    <div class="fm-toolbar" :class="{ 'fm-toolbar--labels': showModeLabels }">
      <div v-if="headerSearch" class="fm-toolbar__search" :style="searchFieldStyle">
        <div
          class="fm-toolbar__search__input"
          @focusin="onSearchFocus"
          @focusout="searchFocused = false"
          @keydown="onSearchKeyDown"
        >
          <BIMDataSearch
            ref="search"
            v-model="searchText"
            :color="searchColor"
            width="100%"
            :height="controlHeight"
            :placeholder="$t('FileManager.searchPlaceholder')"
            clear
            radius
          />
          <RecentFiles
            v-if="recentOpen"
            :id="recentId"
            :entries="recentEntries"
            :activeIndex="recentIndex"
            @hover="recentIndex = $event"
            @pick="pickRecent"
          />
        </div>
        <FilterToggle
          ref="filterToggle"
          class="fm-toolbar__search__filters"
          :visible="filtersVisible"
          :disabled="!index || !hasFilterOptions"
          :count="activeFilterCount"
          :label="layout === 'wide'"
          @toggle="toggleFiltersVisible"
        />
      </div>

      <div class="fm-toolbar__display">
        <div class="fm-segmented-icons" role="radiogroup" :aria-label="$t('FileManager.contentMode')">
          <button
            v-for="m of CONTENT_MODES"
            :key="m.key"
            type="button"
            role="radio"
            class="fm-segmented-icons__btn"
            :class="{ 'fm-segmented-icons__btn--on': contentMode === m.key }"
            :aria-checked="String(contentMode === m.key)"
            :title="$t(`FileManager.contentModes.${m.key}.hint`)"
            :aria-label="$t(`FileManager.contentModes.${m.key}.label`)"
            :disabled="!index"
            @click="setContentMode(m.key)"
          >
            <component :is="m.icon" size="xs" fill :color="contentMode === m.key ? 'primary' : 'granite'" />
            <span v-if="showModeLabels">{{ $t(`FileManager.contentModes.${m.key}.label`) }}</span>
          </button>
        </div>

        <div class="fm-segmented-icons" role="radiogroup" :aria-label="$t('FileManager.viewMode')">
          <button
            v-for="v of VIEWS"
            :key="v.key"
            type="button"
            role="radio"
            class="fm-segmented-icons__btn"
            :class="{ 'fm-segmented-icons__btn--on': view === v.key }"
            :aria-checked="String(view === v.key)"
            :title="$t(`FileManager.views.${v.key}`)"
            :aria-label="$t(`FileManager.views.${v.key}`)"
            @click="setView(v.key)"
          >
            <component :is="v.icon" size="xs" fill :color="view === v.key ? 'primary' : 'granite'" />
          </button>
        </div>

        <!-- Without search bar, the filter toggle goes with the display buttons -->
        <div v-if="!headerSearch" class="fm-segmented-icons">
          <FilterToggle
            :visible="filtersVisible"
            :disabled="!index || !hasFilterOptions"
            :count="activeFilterCount"
            :label="layout === 'wide'"
            @toggle="toggleFiltersVisible"
          />
        </div>
      </div>

      <div v-if="headerButtons" class="fm-toolbar__create">
        <NewFolderButton
          :compact="layout !== 'wide'"
          :height="controlHeight"
          :disabled="!canCreateHere"
          :projectId="projectId"
          :spaceId="spaceId"
          :apiClient="apiClient"
          :folder="currentFolder"
          @success="onNewFolder"
          @error="$emit('error', $event)"
        />
        <UploadFileButton
          class="bimdata-file-manager__header__upload"
          :width="layout === 'wide' ? 'auto' : controlHeight"
          :height="controlHeight"
          :disabled="!canCreateHere"
          :title="$t('FileManager.addFileButtonText')"
          :aria-label="$t('FileManager.addFileButtonText')"
          multiple
          @upload="uploadFiles"
        >
          <BIMDataIconAddFile size="xs" :margin="layout === 'wide' ? '0 6px 0 0' : '0'" />
          <span v-if="layout === 'wide'">{{ $t("FileManager.addFileButtonText") }}</span>
        </UploadFileButton>
      </div>
    </div>

    <!-- Body -->
    <template v-if="index">
      <FilterBar
        v-if="showFilterBar"
        :kinds="kindCounts"
        :tags="tagCounts"
        :selectedKinds="kindFilter"
        :selectedTags="tagFilter"
        :layout="layout"
        @toggle-kind="toggleKind"
        @toggle-tag="toggleTag"
        @clear="clearFilters"
        @more-tags="openTagPicker"
        @more-kinds="openKindPicker"
      />
      <LocationBar
        :root="index.root"
        :current="currentEntry"
        :ancestors="currentAncestors"
        :findActive="terms.length > 0"
        :filtersActive="filtersActive"
        :resultCount="displayedEntries.length"
        :scope="scope"
        :canScope="canScope"
        :layout="layout"
        @navigate="navigate"
        @up="goUp"
        @scope="scope = $event"
        @clear="clearFind"
        @more="openBreadcrumbMenu"
      />

      <FileRows
        v-if="view === 'list' && rows.length"
        ref="viewRef"
        :rows="rows"
        :tree="rowsAsTree"
        :layout="layout"
        :terms="terms"
        :showTags="index.tags.length > 0"
        :sort="effectiveSort"
        :contextKey="contextKey"
        :select="select"
        :multi="multi"
        :isSelected="isFileSelected"
        :isDisabled="isDisabled"
        :isSuccess="isFileSucess"
        :pageLabelOf="pdfPageBadge"
        :canMenu="canMenu"
        :flashKey="flashKey"
        :ariaLabel="viewLabel"
        @activate="activate"
        @toggle-expand="toggleExpand"
        @menu="openEntryMenu"
        @reveal="reveal"
        @sort="onSortSelect"
        @up="goUp"
      />
      <FileGrid
        v-else-if="view === 'grid' && displayedEntries.length"
        ref="viewRef"
        :entries="displayedEntries"
        :layout="layout"
        :sort="effectiveSort"
        :terms="terms"
        :showPath="flat"
        :contextKey="contextKey"
        :select="select"
        :multi="multi"
        :isSelected="isFileSelected"
        :isDisabled="isDisabled"
        :isSuccess="isFileSucess"
        :pageLabelOf="pdfPageBadge"
        :canMenu="canMenu"
        :flashKey="flashKey"
        :ariaLabel="viewLabel"
        @activate="activate"
        @menu="openEntryMenu"
        @reveal="reveal"
        @sort="onSortSelect"
        @up="goUp"
      />

      <div v-else class="fm-empty">
        <template v-if="findActive">
          <BIMDataIconSearch size="xxl" fill color="silver" />
          <strong>{{ $t("FileManager.noResults") }}</strong>
          <span>{{ $t("FileManager.noResultsHint") }}</span>
          <div class="fm-empty__actions">
            <BIMDataButton
              v-if="terms.length && canScope && scope === 'folder'"
              color="primary"
              outline
              radius
              @click="scope = 'project'"
            >
              {{ $t("FileManager.searchEverywhere") }}
            </BIMDataButton>
            <BIMDataButton
              v-if="filtersActive"
              color="primary"
              outline
              radius
              @click="clearFilters"
            >
              {{ $t("FileManager.clearFilters") }}
            </BIMDataButton>
          </div>
        </template>
        <template v-else-if="contentMode === 'files'">
          <BIMDataIconDescription size="xxl" fill color="silver" />
          <span>{{ $t("FileManager.noFiles") }}</span>
        </template>
        <template v-else-if="contentMode === 'folders'">
          <BIMDataIconFolderOpen size="xxl" fill color="silver" />
          <span>{{ $t("FileManager.noFolders") }}</span>
        </template>
        <template v-else>
          <BIMDataIconFolderOpen size="xxl" fill color="silver" />
          <span>{{ $t("FileManager.emptyFolder") }}</span>
          <span v-if="canDrop" class="fm-empty__hint">
            {{ $t("FileManager.emptyFolderHint") }}
          </span>
        </template>
      </div>
    </template>

    <div v-else-if="loadError" class="fm-empty">
      <BIMDataIconWarning size="xxl" fill color="high" />
      <span>{{ $t("FileManager.loadError") }}</span>
      <BIMDataButton color="primary" outline radius @click="fetchTree">
        {{ $t("FileManager.retry") }}
      </BIMDataButton>
    </div>
    <BIMDataLoading v-else />

    <!-- Selection summary -->
    <!--
      Below the list, never over it: when it appears, the list gets shorter
      and is scrolled so that the selected file stays visible.
    -->
    <div v-if="select && selectedFiles.length" class="fm-selection-bar" aria-live="polite">
      <BIMDataIconSuccess size="xxs" fill color="primary" />
      <!-- One file (possibly several pages of a PDF): its name and pages -->
      <template v-if="selectedDocumentCount === 1">
        <span class="fm-selection-bar__text">{{ selectedFiles[0].document.name }}</span>
        <span v-if="selectionPagesLabel" class="fm-selection-bar__page">
          {{ selectionPagesLabel }}
        </span>
      </template>
      <span v-else class="fm-selection-bar__text">
        {{ $t("FileManager.selected", selectedFiles.length) }}
      </span>
      <span class="fm-selection-bar__spacer" />
      <button type="button" class="fm-selection-bar__clear" @click="clearSelection">
        <BIMDataIconClose size="xxxs" fill color="granite" />
        <span>{{ $t("FileManager.clear") }}</span>
      </button>
    </div>

    <!-- Drag & drop upload -->
    <div v-if="dragDepth > 0" class="fm-drop-overlay">
      <BIMDataIconUpload size="xxl" fill color="primary" />
      <span>{{ $t("FileManager.dropFiles", { name: currentFolderLabel }) }}</span>
    </div>

    <ActionsMenu
      v-if="menu"
      :items="menuItems"
      :anchor="menu.anchor"
      :title="menu.title"
      :sheet="menu.sheet"
      :searchable="menu.searchable"
      :searchPlaceholder="menu.searchPlaceholder"
      :multi="menu.multi"
      :containerWidth="menu.width"
      :containerHeight="menu.height"
      @select="onMenuSelect"
      @close="closeMenu"
    />

    <div
      v-if="pdfPageSelectorDisplayed"
      class="bimdata-file-manager__pdf-page-selector"
    >
      <PdfPageSelector
        :model="pdfModel"
        :selectedPages="pdfModelSelectedPages"
        :multi="multi"
        @select="selectPdfPage"
        @close="selectPdfPage"
      />
    </div>
    <div class="bimdata-file-manager__modal" v-if="modalDisplayed">
      <RenameModal
        v-if="entityRenown"
        :projectId="projectId"
        :spaceId="spaceId"
        :apiClient="apiClient"
        :entity="entityRenown"
        @close="entityRenown = null"
        @success="onRenameSuccess"
        @error="$emit('error', $event)"
      />
      <DeleteModal
        v-else-if="entityDeletable"
        :projectId="projectId"
        :spaceId="spaceId"
        :apiClient="apiClient"
        :entity="entityDeletable"
        @close="entityDeletable = null"
        @success="onDeleteSuccess"
        @error="$emit('error', $event)"
      />
    </div>
  </div>
</template>

<script setup>
import { makeBIMDataApiClient } from "@bimdata/typescript-fetch-api-client";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  reactive,
  ref,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import {
  buildIndex,
  entryKey,
  getAncestors,
  getFileKind,
  isDescendantOf,
  isFolder,
  kindFileName,
  matchEntry,
  parseQuery,
  sortEntries,
  tagColor,
} from "./utils/fileIndex.js";
import { downloadFiles } from "./utils/files.js";
import getFlattenTree from "./utils/flattenTree.js";
import { uploadDocument } from "./utils/upload.js";

import BIMDataPDFViewer from "../BIMDataPDFViewer/BIMDataPDFViewer.vue";
import ActionsMenu from "./components/ActionsMenu.vue";
import FileGrid from "./components/FileGrid.vue";
import FileRows from "./components/FileRows.vue";
import FilterBar from "./components/FilterBar.vue";
import FilterToggle from "./components/FilterToggle.vue";
import { uniqueId } from "./utils/uid.js";
import { useKindLabel } from "./composables/useKindLabel.js";
import LocationBar from "./components/LocationBar.vue";
import DeleteModal from "./components/modals/DeleteModal.vue";
import RenameModal from "./components/modals/RenameModal.vue";
import NewFolderButton from "./components/newFolder/NewFolderButton.vue";
import PdfPageSelector from "./components/PdfPageSelector.vue";
import RecentFiles from "./components/RecentFiles.vue";
import UploadFileButton from "./components/UploadFileButton.vue";

const COMPACT = 520;
const WIDE = 820;
const COMPACT_LABELS = 300;
const SUCCESS_TIME = 3000;
const FLASH_TIME = 1800;
const RECENT_COUNT = 8;
const STORAGE_KEY = "bimdata-file-manager";

const VIEWS = [
  { key: "list", icon: "BIMDataIconList" },
  { key: "grid", icon: "BIMDataIconGrid" },
];
/**
 * - browse: content of the current folder, subfolders can be expanded
 * - files: every file of the current folder and its subfolders, flattened
 * - folders: folders only
 */
const CONTENT_MODES = [
  { key: "browse", icon: "BIMDataIconTree" },
  { key: "files", icon: "BIMDataIconDescription" },
  { key: "folders", icon: "BIMDataIconFolder" },
];
const DEFAULT_DIR = { name: 1, kind: 1, date: -1, size: -1, relevance: -1 };

const props = defineProps({
  locale: {
    type: String,
    default: "en",
  },
  apiUrl: {
    type: String,
    default: "https://api.bimdata.io",
  },
  spaceId: {
    type: Number,
    required: true,
  },
  projectId: {
    type: Number,
    required: true,
  },
  accessToken: {
    type: String,
    required: true,
  },
  select: {
    type: Boolean,
    default: false,
  },
  multi: {
    type: Boolean,
    default: false,
  },
  searchColor: {
    type: String,
    default: "primary",
  },
  headerButtons: {
    type: Boolean,
    default: true,
  },
  headerSearch: {
    type: Boolean,
    default: true,
  },
  alreadySelectedIds: {
    type: Array,
    default: () => [],
  },
  alreadySelectedModelIds: {
    type: Array,
    default: () => [],
  },
  initSelection: {
    type: Array,
    default: () => [],
  },
  selectableFileTypes: {
    type: Array,
    default: () => [],
  },
  /**
   * Display the files that cannot be selected (see `selectableFileTypes`),
   * greyed out. Hidden by default: they are then not listed anywhere
   * (results, filter counts, recent files).
   */
  showDisabled: {
    type: Boolean,
    default: false,
  },
  viewPdf: {
    type: Boolean,
    default: false,
  },
  pdfPageSelect: {
    type: Boolean,
    default: false,
  },
  filter: {
    type: Function,
    default: null,
  },
  /**
   * Initial view: "list" or "grid".
   * The last view chosen by the user is remembered and takes precedence.
   */
  defaultView: {
    type: String,
    default: "list",
    validator: value => ["list", "grid"].includes(value),
  },
});

/**
 * - selection-change: the selected files, `[{ document, pdfPage }]`. With
 *   `multi` and `pdfPageSelect`, several pages of a PDF give several items
 *   with the same document.
 * - selection-pending: `true` while a selection is being completed (PDF
 *   model being fetched, page being chosen). A "validate" button should wait
 *   for `false` (the final selection is emitted before).
 */
const emit = defineEmits(["error", "selection-change", "selection-pending", "success"]);

const { t } = useI18n();

const apiClient = makeBIMDataApiClient({
  apiUrl: props.apiUrl,
  accessToken: props.accessToken,
});

/* ------------------------------------------------------------------------ */
/* Preferences                                                              */
/* ------------------------------------------------------------------------ */

const loadPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
};
const savePrefs = () => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ view: view.value, sort: sort.value, filters: filtersVisible.value })
    );
  } catch {
    // storage unavailable (private mode, sandboxed iframe...): ignore
  }
};
const prefs = loadPrefs();

/* ------------------------------------------------------------------------ */
/* State                                                                    */
/* ------------------------------------------------------------------------ */

// Template refs
const root = ref(null);
// Popovers that must not be clipped by the scrolling views are rendered here
provide("fmPopoverContainer", root);
const search = ref(null);
const viewRef = ref(null);

const fileStructure = ref(null);
const loadError = ref(null);
const currentKey = ref(null);
const contentMode = ref("browse");
const view = ref(VIEWS.some(v => v.key === prefs.view) ? prefs.view : props.defaultView);
const sort = ref(
  prefs.sort && DEFAULT_DIR[prefs.sort.key] && prefs.sort.key !== "relevance"
    ? prefs.sort
    : { key: "name", dir: 1 }
);
const searchSort = ref(null); // sort explicitly chosen while searching
const searchText = ref("");
const scope = ref("project"); // "project" | "folder"
const kindFilter = ref([]);
const tagFilter = ref([]);
const filtersVisible = ref(prefs.filters !== false);
const expanded = ref(new Set());
const uploads = ref([]);
const flashKey = ref(null);
const width = ref(0);
const menu = ref(null);
const dragDepth = ref(0);
const isCoarse = ref(false);
const searchFocused = ref(false);
const recentDismissed = ref(false);
const recentIndex = ref(-1);
const recentId = uniqueId("bimdata-fm-recent");

const selectedFiles = ref([]);
const entityRenown = ref(false);
const entityDeletable = ref(false);
const successFileIds = ref([]);
const pdfToView = ref(null);
const pdfModel = ref(null);
const pdfModelSelectedPages = ref([]);
const pdfPageSelectorDisplayed = ref(false);

let uploadId = 0;
let resizeObserver;
const timeouts = new Set();
const later = (fn, ms) => {
  const id = setTimeout(() => {
    timeouts.delete(id);
    fn();
  }, ms);
  timeouts.add(id);
};

/* ------------------------------------------------------------------------ */
/* Layout                                                                   */
/* ------------------------------------------------------------------------ */

const layout = computed(() =>
  width.value < COMPACT ? "compact" : width.value < WIDE ? "medium" : "wide"
);
/**
 * Content mode labels: on wide screens when there is room, and on small
 * screens where the display buttons have their own row.
 */
const showModeLabels = computed(() =>
  layout.value === "compact" ? width.value >= COMPACT_LABELS : layout.value === "wide"
);
/** Height of the toolbar controls, bigger for fingers. */
const controlHeight = computed(() => (isCoarse.value ? "40px" : "32px"));

/** Reserve room at the end of the search input for the filter toggle. */
const filterToggle = ref(null);
const filterToggleWidth = ref(0);
const searchFieldStyle = computed(() => ({
  "--fm-search-end": `${filterToggleWidth.value + 8}px`,
}));
let toggleObserver = null;
watch(
  () => filterToggle.value?.$el,
  el => {
    toggleObserver?.disconnect();
    if (!el || typeof ResizeObserver === "undefined") return;
    toggleObserver = new ResizeObserver(() => (filterToggleWidth.value = el.offsetWidth));
    toggleObserver.observe(el);
  }
);

const setView = key => {
  view.value = key;
  savePrefs();
};

const setContentMode = key => {
  contentMode.value = key;
};

const onResize = entries => {
  entries.forEach(entry => {
    width.value = entry.target.clientWidth;
  });
};

/* ------------------------------------------------------------------------ */
/* Index & navigation                                                       */
/* ------------------------------------------------------------------------ */

/** Entries kept in the index: the others are never displayed nor counted. */
const keepNode = node =>
  (!props.filter || props.filter(node)) &&
  (props.showDisabled || isFolder(node) || !isDisabled(node));

const index = computed(() =>
  fileStructure.value ? buildIndex(fileStructure.value, keepNode) : null
);
const currentEntry = computed(
  () => index.value?.byKey.get(currentKey.value) ?? index.value?.root
);
const currentFolder = computed(() => currentEntry.value?.node ?? null);
const currentAncestors = computed(() =>
  currentEntry.value ? getAncestors(currentEntry.value).slice(1) : []
);
const currentFolderLabel = computed(() =>
  currentEntry.value === index.value?.root
    ? t("FileManager.projectFiles")
    : currentFolder.value?.name
);

const canCreateHere = computed(
  () => Boolean(currentFolder.value) && currentFolder.value.user_permission >= 100
);
const canDrop = computed(() => props.headerButtons && canCreateHere.value);

const toggleExpand = entry => {
  // Folders containing results are open by default: remember collapsed ones
  if (treeFind.value && findTree.value?.shown.has(entry.key)) {
    if (findCollapsed.value.has(entry.key)) findCollapsed.value.delete(entry.key);
    else findCollapsed.value.add(entry.key);
    return;
  }
  if (expanded.value.has(entry.key)) expanded.value.delete(entry.key);
  else expanded.value.add(entry.key);
};

/** Make `entry` the current folder. */
const navigate = entry => {
  if (!entry) return;
  currentKey.value = entry.key;
  searchText.value = "";
};

const goUp = () => {
  if (findActive.value) return;
  const parent = currentEntry.value?.parent;
  if (parent) navigate(parent);
};

const flash = key => {
  flashKey.value = key;
  later(() => {
    if (flashKey.value === key) flashKey.value = null;
  }, FLASH_TIME);
};

/** Open the folder containing `entry` and highlight it. */
const reveal = entry => {
  const parent = entry.parent ?? index.value.root;
  searchText.value = "";
  kindFilter.value = [];
  tagFilter.value = [];
  if (contentMode.value === "files" || (contentMode.value === "folders" && !isFolder(entry.node))) {
    contentMode.value = "browse";
  }
  currentKey.value = parent.key;
  flash(entry.key);
};

/* ------------------------------------------------------------------------ */
/* Search, filters, sort                                                    */
/* ------------------------------------------------------------------------ */

const terms = computed(() => parseQuery(searchText.value));
const filtersActive = computed(
  () => kindFilter.value.length > 0 || tagFilter.value.length > 0
);
const findActive = computed(() => terms.value.length > 0 || filtersActive.value);
/** Results are a flat, recursive list (path displayed on each entry). */
const flat = computed(() => findActive.value || contentMode.value === "files");
/**
 * Searching / filtering in the list view of the tree modes: results are
 * displayed in the folder tree, expanded down to them.
 */
const treeFind = computed(
  () => findActive.value && view.value === "list" && contentMode.value !== "files"
);
const rowsAsTree = computed(() => !flat.value || treeFind.value);
/** Folders of the result tree collapsed by the user. */
const findCollapsed = ref(new Set());
const canScope = computed(
  () => terms.value.length > 0 && currentEntry.value !== index.value?.root
);

watch(terms, (value, old) => {
  if (!value.length || !old.length) searchSort.value = null;
});

/** Does the entry belong to the current content mode? */
const inMode = entry => {
  if (contentMode.value === "files") return !isFolder(entry.node);
  if (contentMode.value === "folders") return isFolder(entry.node);
  return true;
};

/**
 * Entries on which type / tag filters apply (and are counted): the
 * current folder subtree, or the whole project when searching everywhere.
 */
const filterBase = computed(() => {
  const idx = index.value;
  if (!idx) return [];
  const scopeRoot =
    terms.value.length && scope.value === "project" ? idx.root : currentEntry.value;
  let candidates =
    scopeRoot === idx.root
      ? idx.entries
      : idx.entries.filter(e => isDescendantOf(e, scopeRoot));

  if (contentMode.value === "browse" && !terms.value.length) {
    // Filtering without searching lists the matching files of the subtree
    candidates = candidates.filter(e => !isFolder(e.node));
  } else {
    candidates = candidates.filter(inMode);
  }

  if (!terms.value.length) return candidates;
  const results = [];
  for (const entry of candidates) {
    const score = matchEntry(entry, terms.value);
    if (score >= 0) results.push({ ...entry, score });
  }
  return results;
});

const makeUploadEntry = (upload, parent) => ({
  node: upload,
  key: `u${upload.id}`,
  kind: getFileKind(upload),
  parent,
  path: [],
  children: [],
  depth: parent.depth + 1,
});

const uploadsByFolder = computed(() => {
  const map = new Map();
  if (!index.value || contentMode.value === "folders") return map;
  for (const upload of uploads.value) {
    const parent = index.value.byKey.get(upload.folderKey);
    if (!parent) continue;
    const list = map.get(parent.key) ?? [];
    list.push(makeUploadEntry(upload, parent));
    map.set(parent.key, list);
  }
  return map;
});

const matchesFilters = entry => {
  if (kindFilter.value.length && !kindFilter.value.includes(entry.kind)) return false;
  if (tagFilter.value.length) {
    const tags = entry.node.tags || [];
    if (!tags.some(tag => tagFilter.value.includes(tag.id))) return false;
  }
  return true;
};

const effectiveSort = computed(() => {
  if (terms.value.length) return searchSort.value ?? { key: "relevance", dir: -1 };
  return sort.value;
});

/** Top level entries (grid items, list roots). */
const displayedEntries = computed(() => {
  if (!index.value) return [];
  if (!flat.value) {
    const children = sortEntries(
      currentEntry.value.children.filter(inMode),
      effectiveSort.value
    );
    return [...(uploadsByFolder.value.get(currentEntry.value.key) ?? []), ...children];
  }
  return sortEntries(filterBase.value.filter(matchesFilters), effectiveSort.value, true);
});

/**
 * Filter chips are the same wherever the user is (the layout must not change
 * while navigating), in a stable order: by number of uses in the project.
 * Counts are those of the current scope; chips without match are disabled.
 */
const projectKinds = computed(() => {
  const counts = new Map();
  for (const entry of index.value?.documents ?? []) {
    counts.set(entry.kind, (counts.get(entry.kind) || 0) + 1);
  }
  return Array.from(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([kind]) => kind);
});
const projectTags = computed(() => {
  const idx = index.value;
  if (!idx?.tags.length) return [];
  const counts = new Map();
  for (const entry of idx.entries) {
    for (const tag of entry.node.tags || []) {
      counts.set(tag.id, (counts.get(tag.id) || 0) + 1);
    }
  }
  return [...idx.tags].sort(
    (a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0) || a.name.localeCompare(b.name)
  );
});

const kindCounts = computed(() => {
  const counts = new Map();
  for (const entry of filterBase.value) {
    if (isFolder(entry.node)) continue;
    counts.set(entry.kind, (counts.get(entry.kind) || 0) + 1);
  }
  const kinds = [...projectKinds.value];
  for (const kind of kindFilter.value) {
    if (!kinds.includes(kind)) kinds.push(kind);
  }
  return kinds.map(kind => ({ kind, count: counts.get(kind) || 0 }));
});

const tagCounts = computed(() => {
  const counts = new Map();
  for (const entry of filterBase.value) {
    for (const tag of entry.node.tags || []) {
      counts.set(tag.id, (counts.get(tag.id) || 0) + 1);
    }
  }
  return projectTags.value.map(tag => ({ tag, count: counts.get(tag.id) || 0 }));
});

/** Whether there is anything to filter on (or filters to undo). */
const hasFilterOptions = computed(
  () => filtersActive.value || projectKinds.value.length > 1 || projectTags.value.length > 0
);
const showFilterBar = computed(() => filtersVisible.value && hasFilterOptions.value);
const activeFilterCount = computed(() => kindFilter.value.length + tagFilter.value.length);
const toggleFiltersVisible = () => {
  filtersVisible.value = !filtersVisible.value;
  savePrefs();
};

const toggleKind = kind => {
  kindFilter.value = kindFilter.value.includes(kind)
    ? kindFilter.value.filter(k => k !== kind)
    : [...kindFilter.value, kind];
};
const toggleTag = id => {
  tagFilter.value = tagFilter.value.includes(id)
    ? tagFilter.value.filter(k => k !== id)
    : [...tagFilter.value, id];
};
const clearFilters = () => {
  kindFilter.value = [];
  tagFilter.value = [];
};
const clearFind = () => {
  searchText.value = "";
  clearFilters();
};

/**
 * Same behaviour as the platform tables: a new column sorts in its default
 * order, the same column toggles the order. While searching, a third click
 * goes back to relevance.
 */
const onSortSelect = key => {
  if (!DEFAULT_DIR[key]) return;
  const current = effectiveSort.value;
  let next;
  if (current.key !== key) {
    next = { key, dir: DEFAULT_DIR[key] };
  } else if (terms.value.length && current.dir !== DEFAULT_DIR[key]) {
    next = null; // back to relevance
  } else {
    next = { key, dir: -current.dir };
  }
  if (terms.value.length) {
    searchSort.value = next;
  } else {
    sort.value = next;
    savePrefs();
  }
};

/* ------------------------------------------------------------------------ */
/* Recent files                                                             */
/* ------------------------------------------------------------------------ */

const recentEntries = computed(() =>
  index.value
    ? sortEntries(index.value.documents, { key: "date", dir: -1 }, false).slice(0, RECENT_COUNT)
    : []
);
const recentOpen = computed(
  () =>
    searchFocused.value &&
    !searchText.value &&
    !recentDismissed.value &&
    recentEntries.value.length > 0
);
// Recent files are proposed when the search gets focus, not when the user
// erases a query (the dropdown would then cover the results).
watch(searchText, () => {
  recentDismissed.value = true;
  recentIndex.value = -1;
});

const onSearchFocus = () => {
  searchFocused.value = true;
  recentDismissed.value = false;
  recentIndex.value = -1;
};

const onSearchKeyDown = event => {
  if (!recentOpen.value) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusView();
    }
    return;
  }
  const count = recentEntries.value.length;
  switch (event.key) {
    case "ArrowDown":
      recentIndex.value = (recentIndex.value + 1) % count;
      break;
    case "ArrowUp":
      recentIndex.value = recentIndex.value <= 0 ? count - 1 : recentIndex.value - 1;
      break;
    case "Enter":
      if (recentIndex.value < 0) return;
      pickRecent(recentEntries.value[recentIndex.value]);
      break;
    case "Escape":
      recentDismissed.value = true;
      break;
    default:
      return;
  }
  event.preventDefault();
  event.stopPropagation();
};

const pickRecent = entry => {
  recentDismissed.value = true;
  reveal(entry);
  if (props.select && !isFileSelected(entry.node) && !isDisabled(entry.node) && !isFileSucess(entry.node)) {
    onToggleFileSelect(entry.node);
  }
  nextTick(focusView);
};

/* ------------------------------------------------------------------------ */
/* Rows                                                                     */
/* ------------------------------------------------------------------------ */

/**
 * Tree of the results: for each folder (by key), the entries to display in
 * it, i.e. the results and the folders leading to them.
 */
const findTree = computed(() => {
  if (!treeFind.value || !index.value) return null;
  const idx = index.value;
  const scopeRoot =
    terms.value.length && scope.value === "project" ? idx.root : currentEntry.value;
  const shown = new Map();
  const scores = new Map();
  for (const match of displayedEntries.value) {
    let child = idx.byKey.get(match.key) ?? match;
    const score = match.score ?? 0;
    while (child !== scopeRoot && child.parent) {
      // A folder is as relevant as its best result
      if (!(scores.get(child.key) >= score)) scores.set(child.key, score);
      const parent = child.parent;
      let list = shown.get(parent.key);
      if (!list) shown.set(parent.key, (list = new Map()));
      list.set(child.key, child);
      child = parent;
    }
  }
  return { root: scopeRoot, shown, scores };
});

watch(
  () => [searchText.value, scope.value, kindFilter.value.join(), tagFilter.value.join()],
  () => (findCollapsed.value = new Set())
);

const rows = computed(() => {
  if (!index.value) return [];
  const out = [];
  const hasContent = entry =>
    entry.children.some(inMode) || uploadsByFolder.value.has(entry.key);

  // Content of folders, subfolders can be expanded inline
  const walkBrowse = (entries, depth) => {
    for (const entry of entries) {
      const expandable = isFolder(entry.node) && hasContent(entry);
      const open = expandable && expanded.value.has(entry.key);
      out.push({ entry, depth, expandable, expanded: open });
      if (open) {
        walkBrowse(
          [
            ...(uploadsByFolder.value.get(entry.key) ?? []),
            ...sortEntries(entry.children.filter(inMode), effectiveSort.value),
          ],
          depth + 1
        );
      }
    }
  };

  // Results in their folder tree
  const walkFind = (folderKey, depth) => {
    const { shown, scores } = findTree.value;
    const list = shown.get(folderKey);
    if (!list) return;
    const children = sortEntries(
      Array.from(list.values(), entry => ({ ...entry, score: scores.get(entry.key) ?? 0 })),
      effectiveSort.value
    );
    for (const entry of children) {
      if (shown.has(entry.key)) {
        const open = !findCollapsed.value.has(entry.key);
        out.push({ entry, depth, expandable: true, expanded: open });
        if (open) walkFind(entry.key, depth + 1);
      } else {
        // A result without results inside (a matching folder): browse it
        walkBrowse([entry], depth);
      }
    }
  };

  if (treeFind.value) {
    walkFind(findTree.value.root.key, 0);
  } else if (flat.value) {
    return displayedEntries.value.map(entry => ({ entry, showPath: true }));
  } else {
    walkBrowse(displayedEntries.value, 0);
  }
  return out;
});

const contextKey = computed(() =>
  [
    contentMode.value,
    currentEntry.value?.key,
    view.value,
    terms.value.join(" "),
    scope.value,
    kindFilter.value.join(),
    tagFilter.value.join(),
  ].join("|")
);

const viewLabel = computed(() => {
  if (terms.value.length) return t("FileManager.results", displayedEntries.value.length);
  return currentFolderLabel.value;
});

const focusView = () => viewRef.value?.focus?.();
const focusSearch = () => {
  const input = search.value?.$el?.querySelector?.("input");
  input?.focus();
  input?.select?.();
};

/* ------------------------------------------------------------------------ */
/* Activation & actions                                                     */
/* ------------------------------------------------------------------------ */

/**
 * @param {Object} entry
 * @param {HTMLElement} el
 * @param {"click" | "double" | "key"} kind
 */
const activate = (entry, el, kind) => {
  const node = entry.node;
  if (isFolder(node)) {
    // A single click does nothing: folders are opened with a double
    // click / tap or Enter, and expanded with their chevron.
    if (kind !== "click") navigate(index.value.byKey.get(entry.key) ?? entry);
    return;
  }
  if (kind === "double" || node.fileToLoad) return;
  if (props.select) {
    if (!isDisabled(node) && !isFileSucess(node)) onToggleFileSelect(node);
    return;
  }
  if (props.viewPdf && node.model_type === "PDF") {
    onView(node);
    return;
  }
  openEntryMenu(entry, el?.querySelector?.(".fm-icon-btn, .file-card__menu-btn") ?? el);
};

const parentNode = entry => (entry.parent?.node ?? fileStructure.value);
const canWrite = entry => parentNode(entry)?.user_permission >= 100;
/** 1: no access, 50: read only, 100: read & write */
const canRead = entry => (entry.node.user_permission ?? 100) >= 50;

const entryActions = entry => {
  if (entry.node.fileToLoad) return [];
  const node = entry.node;
  const folder = isFolder(node);
  const items = [];
  // Folders open with a double click / Enter, results are revealed in their
  // folder from their path: no menu items for that
  if (!folder && props.viewPdf && node.model_type === "PDF") {
    items.push({ key: "view", label: t("BIMDataComponents.t.see"), icon: "BIMDataIconShow" });
  }
  // Selection mode is for picking files: no download / edition there
  if (!props.select) {
    if (canRead(entry)) {
      items.push({
        key: "download",
        label: t("BIMDataComponents.t.download"),
        icon: "BIMDataIconDownload",
      });
    }
    if (canWrite(entry)) {
      items.push({ key: "rename", label: t("BIMDataComponents.t.rename"), icon: "BIMDataIconRename" });
      items.push({
        key: "delete",
        label: t("BIMDataComponents.t.delete"),
        icon: "BIMDataIconDelete",
        danger: true,
      });
    }
  }
  return items;
};

const canMenu = entry => entryActions(entry).length > 0;

const ENTRY_HANDLERS = {
  view: entry => onView(entry.node),
  download: entry => onDownload(entry.node),
  rename: entry => onRename(entry.node),
  delete: entry => onDelete(entry.node),
};

let menuReturnFocus = null;

/**
 * @param {{
 *   getItems: () => Array, anchorEl?: HTMLElement, title: string,
 *   onSelect: (key: string) => void, keepOpen?: boolean,
 *   searchable?: boolean, searchPlaceholder?: string, multi?: boolean
 * }} options
 */
const openMenu = ({ anchorEl, ...options }) => {
  const rootRect = root.value.getBoundingClientRect();
  const rect = anchorEl?.getBoundingClientRect?.();
  const anchor = rect
    ? {
        top: rect.top - rootRect.top,
        bottom: rect.bottom - rootRect.top,
        left: rect.left - rootRect.left,
        right: rect.right - rootRect.left,
      }
    : {
        top: rootRect.height / 3,
        bottom: rootRect.height / 3,
        left: rootRect.width / 2,
        right: rootRect.width / 2 + 110,
      };
  menuReturnFocus = document.activeElement;
  menu.value = {
    ...options,
    anchor,
    sheet: layout.value === "compact" || (isCoarse.value && layout.value !== "wide"),
    width: rootRect.width,
    height: rootRect.height,
  };
};

const menuItems = computed(() => menu.value?.getItems() ?? []);

const closeMenu = () => {
  menu.value = null;
  if (menuReturnFocus && root.value?.contains(menuReturnFocus)) {
    menuReturnFocus.focus?.({ preventScroll: true });
  }
  menuReturnFocus = null;
};

const onMenuSelect = key => {
  const { onSelect, keepOpen } = menu.value;
  if (!keepOpen) closeMenu();
  onSelect(key);
};

const openEntryMenu = (entry, anchorEl) => {
  const items = entryActions(entry);
  if (!items.length) return;
  openMenu({
    getItems: () => items,
    anchorEl,
    title: entry.node.name,
    onSelect: key => ENTRY_HANDLERS[key]?.(entry),
  });
};

const openTagPicker = anchorEl => {
  openMenu({
    getItems: () =>
      tagCounts.value.map(({ tag, count }) => ({
        key: String(tag.id),
        label: tag.name,
        color: tagColor(tag),
        suffix: String(count),
        checked: tagFilter.value.includes(tag.id),
        disabled: !count && !tagFilter.value.includes(tag.id),
      })),
    anchorEl,
    title: t("FileManager.tags"),
    searchable: true,
    searchPlaceholder: t("FileManager.searchTags"),
    multi: true,
    keepOpen: true,
    onSelect: key => toggleTag(tagCounts.value.find(item => String(item.tag.id) === key)?.tag.id),
  });
};

const kindLabel = useKindLabel();
const openKindPicker = anchorEl => {
  openMenu({
    getItems: () =>
      kindCounts.value.map(({ kind, count }) => ({
        key: kind,
        label: kindLabel(kind),
        fileIcon: kindFileName(kind),
        suffix: String(count),
        checked: kindFilter.value.includes(kind),
        disabled: !count && !kindFilter.value.includes(kind),
      })),
    anchorEl,
    title: t("FileManager.sort.kind"),
    searchable: true,
    searchPlaceholder: t("FileManager.searchTypes"),
    multi: true,
    keepOpen: true,
    onSelect: toggleKind,
  });
};

const openBreadcrumbMenu = (anchorEl, entries) => {
  openMenu({
    getItems: () =>
      entries.map(entry => ({
        key: entry.key,
        label: entry.node.name,
        icon: "BIMDataIconFolder",
      })),
    anchorEl,
    title: t("FileManager.location"),
    onSelect: key => navigate(index.value.byKey.get(key)),
  });
};

/* ------------------------------------------------------------------------ */
/* Keyboard                                                                 */
/* ------------------------------------------------------------------------ */

const isTyping = target =>
  target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName);

const onRootKeyDown = event => {
  if (menu.value || modalDisplayed.value || pdfPageSelectorDisplayed.value) return;
  if (event.key === "/" && !isTyping(event.target) && props.headerSearch) {
    event.preventDefault();
    focusSearch();
  } else if (event.key === "Escape") {
    if (searchText.value) {
      searchText.value = "";
      focusSearch();
    } else if (filtersActive.value) {
      clearFilters();
    } else {
      return;
    }
    event.stopPropagation();
  }
};

/* ------------------------------------------------------------------------ */
/* Upload & drag and drop                                                   */
/* ------------------------------------------------------------------------ */

/**
 * @param { File[] } files
 */
const uploadFiles = (files = []) => {
  const folderEntry = currentEntry.value;
  const folder = folderEntry.node;
  if (contentMode.value === "folders") contentMode.value = "browse";
  for (const file of files) {
    const upload = reactive({
      id: `${uploadId++}`,
      name: file.name,
      nature: "Document",
      updated_at: new Date(file.lastModified || Date.now()),
      size: file.size,
      progress: 0,
      fileToLoad: file,
      folderKey: folderEntry.key,
    });
    uploads.value.push(upload);

    uploadDocument({
      apiUrl: props.apiUrl,
      spaceId: props.spaceId,
      projectId: props.projectId,
      accessToken: props.accessToken,
      folderId: folder.id,
      file,
      onProgress: progress => (upload.progress = progress),
    })
      .then(document => onFileLoaded(folder, document))
      .catch(error => emit("error", error))
      .finally(() => {
        uploads.value = uploads.value.filter(u => u.id !== upload.id);
      });
  }
};

const onFileLoaded = (folder, loadedFile) => {
  if (!folder.children) folder.children = [];
  folder.children.push(loadedFile);

  emit("success", {
    type: "fileCreated",
    message: t("FileManager.newFileSuccess"),
    content: loadedFile,
  });

  successFileIds.value.push(loadedFile.id);
  later(() => {
    successFileIds.value = successFileIds.value.filter(id => id !== loadedFile.id);
  }, SUCCESS_TIME);
};

const hasFiles = event => Array.from(event.dataTransfer?.types ?? []).includes("Files");

const onDragEnter = event => {
  if (!hasFiles(event) || !canDrop.value) return;
  event.preventDefault();
  dragDepth.value++;
};
const onDragOver = event => {
  if (!hasFiles(event) || !canDrop.value) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
};
const onDragLeave = () => {
  if (dragDepth.value > 0) dragDepth.value--;
};
const onDrop = event => {
  if (!hasFiles(event) || !canDrop.value) return;
  event.preventDefault();
  dragDepth.value = 0;
  const items = Array.from(event.dataTransfer.items ?? []);
  const files = Array.from(event.dataTransfer.files).filter((file, i) => {
    // Folders cannot be uploaded as documents
    const entry = items[i]?.webkitGetAsEntry?.();
    return !entry?.isDirectory;
  });
  if (files.length) uploadFiles(files);
};

/* ------------------------------------------------------------------------ */
/* CRUD                                                                     */
/* ------------------------------------------------------------------------ */

const modalDisplayed = computed(() => entityRenown.value || entityDeletable.value);

const onNewFolder = newFolder => {
  if (!newFolder.children) newFolder.children = [];
  if (!currentFolder.value.children) currentFolder.value.children = [];
  currentFolder.value.children.push(newFolder);
  if (contentMode.value === "files") contentMode.value = "browse";
  emit("success", {
    type: "folderCreated",
    message: t("FileManager.newFolderSuccess"),
    content: newFolder,
  });
  nextTick(() => flash(`f${newFolder.id}`));
};

const onDownload = async entity => {
  try {
    await downloadFiles(getFlattenTree(entity), {
      apiUrl: props.apiUrl,
      spaceId: props.spaceId,
      projectId: props.projectId,
      accessToken: props.accessToken,
    });
  } catch (error) {
    emit("error", error);
  }
};

const onDelete = entity => {
  entityDeletable.value = entity;
};
const onDeleteSuccess = () => {
  const entity = entityDeletable.value;
  const isFolderEntity = isFolder(entity);
  const entry = index.value.byKey.get((isFolderEntity ? "f" : "d") + entity.id);
  const parent = entry?.parent?.node ?? getParent(fileStructure.value, entity);

  // Leave the deleted folder if we were inside it
  if (isFolderEntity && entry) {
    const current = currentEntry.value;
    if (current === entry || isDescendantOf(current, entry)) {
      currentKey.value = entry.parent?.key ?? null;
    }
  }

  if (parent) {
    parent.children = parent.children.filter(
      child => child.id !== entity.id || isFolder(child) !== isFolderEntity
    );
  }

  // Deleted documents cannot stay selected
  const removedIds = new Set(
    getFlattenTree(entity).filter(n => !isFolder(n)).map(n => n.id)
  );
  if (selectedFiles.value.some(({ document }) => removedIds.has(document.id))) {
    selectedFiles.value = selectedFiles.value.filter(({ document }) => !removedIds.has(document.id));
    emitSelection();
  }

  emit("success", {
    type: isFolderEntity ? "folderDeleted" : "fileDeleted",
    message: isFolderEntity
      ? t("FileManager.deleteFolderSuccess")
      : t("FileManager.deleteFileSuccess"),
    content: entity,
  });

  entityDeletable.value = null;
};

const onRename = entity => {
  entityRenown.value = entity;
};
const onRenameSuccess = () => {
  const isFolderEntity = isFolder(entityRenown.value);

  emit("success", {
    type: isFolderEntity ? "folderRenamed" : "fileRenamed",
    message: isFolderEntity
      ? t("FileManager.renameFolderSuccess")
      : t("FileManager.renameFileSuccess"),
    content: entityRenown.value,
  });

  entityRenown.value = null;
};

const onView = file => {
  pdfToView.value = file;
};

const getParent = (parent, child) => {
  if (!Array.isArray(parent?.children)) return;
  if (parent.children.includes(child)) return parent;
  for (const node of parent.children) {
    const found = getParent(node, child);
    if (found) return found;
  }
};

/* ------------------------------------------------------------------------ */
/* Selection                                                                */
/* ------------------------------------------------------------------------ */

/** Emitted selection: files being completed (PDF page) are not part of it yet. */
const emitSelection = () =>
  emit(
    "selection-change",
    selectedFiles.value.filter(({ document }) => !pendingFiles.value.has(document.id))
  );

// Function declaration: hoisted, used by the index (keepNode) above
function isDisabled(file) {
  if (!props.select) return false;
  if (props.selectableFileTypes.length === 0) return false;
  if (isFolder(file)) return false;

  const extensionMatch = file.file_name?.match(/\.(\w+$)/);
  const fileExtension = extensionMatch?.[1]?.toLowerCase();

  if (!fileExtension) return true;

  return props.selectableFileTypes.every(ext => ext.toLowerCase() !== fileExtension);
}

const isFileSucess = file => {
  if (isFolder(file)) return false;
  return (
    successFileIds.value.includes(file.id) ||
    (props.select &&
      (props.alreadySelectedIds?.includes(file.id) ||
        (file.model_id != null && props.alreadySelectedModelIds?.includes(file.model_id))))
  );
};

const isFileSelected = file =>
  !isFolder(file) && selectedFiles.value.some(({ document }) => document.id === file.id);

/**
 * Selected pages of a PDF, in page order. In `multi` mode several pages of a
 * multipage PDF can be selected: one selection item per page (each page is a
 * model), all with the same document.
 */
const getSelectedPdfPages = file =>
  isFolder(file)
    ? []
    : selectedFiles.value
        .filter(({ document, pdfPage }) => document.id === file.id && pdfPage)
        .map(({ pdfPage }) => pdfPage)
        .sort((a, b) => (a.page_number ?? 0) - (b.page_number ?? 0));

const pageNumbers = pages => pages.map(page => page.page_number).join(", ");

/** Short label of the selected pages, displayed on the file ("p.2"). */
const pdfPageBadge = file => {
  const pages = getSelectedPdfPages(file);
  if (!pages.length) return null;
  return pages.length <= 3 ? `p.${pageNumbers(pages)}` : t("FileManager.pagesCount", pages.length);
};

const selectedDocumentCount = computed(
  () => new Set(selectedFiles.value.map(({ document }) => document.id)).size
);
const selectionPagesLabel = computed(() => {
  const pages = getSelectedPdfPages(selectedFiles.value[0]?.document ?? {});
  if (!pages.length) return null;
  return pages.length === 1
    ? t("FileManager.page", { n: pages[0].page_number })
    : t("FileManager.pages", { list: pageNumbers(pages) });
});

const clearSelection = () => {
  selectedFiles.value = [];
  pendingFiles.value.clear();
  emitSelection();
};

// The selection bar takes room at the bottom of the view when it appears:
// keep the file just selected visible.
watch(
  () => selectedFiles.value.length > 0,
  (has, had) => {
    if (!has || had) return;
    const { document } = selectedFiles.value[selectedFiles.value.length - 1];
    nextTick(() => viewRef.value?.ensureVisible?.(entryKey(document)));
  },
  { flush: "post" }
);

/* PDF pages ------------------------------------------------------------- */

/** PDF models (with their pages), fetched once per model. */
const pdfModels = new Map();
const fetchPdfModel = file => {
  let promise = pdfModels.get(file.model_id);
  if (!promise) {
    promise = apiClient.modelApi.getModel(props.spaceId, file.model_id, props.projectId);
    promise.catch(() => pdfModels.delete(file.model_id));
    pdfModels.set(file.model_id, promise);
  }
  return promise;
};

const needsPage = file =>
  props.pdfPageSelect && file.model_type === "PDF" && file.model_id != null;

/**
 * Selected files whose selection is being completed (page of a multipage
 * PDF), by document id. They are displayed as selected right away but are
 * emitted once complete.
 */
const pendingFiles = ref(new Map());
const selectionPending = computed(() => pendingFiles.value.size > 0);
watch(selectionPending, value => emit("selection-pending", value));

const removeFromSelection = file => {
  selectedFiles.value = selectedFiles.value.filter(({ document }) => document.id !== file.id);
  pendingFiles.value.delete(file.id);
};

// One page selector at a time
let pageSelectorQueue = Promise.resolve();
const askPdfPage = (model, page) => {
  const result = pageSelectorQueue.then(() => openPdfPageSelector(model, page));
  pageSelectorQueue = result.catch(() => {});
  return result;
};

/**
 * Fetch the PDF model in the background (no waiting before the file is
 * displayed as selected), then ask for the page if it has several pages.
 * Without a page, a multipage PDF is not selected.
 */
let pendingToken = 0;
const completePdfSelection = async (file, currentPages) => {
  // A number: an object would be wrapped in a proxy by the reactive Map
  const token = ++pendingToken;
  pendingFiles.value.set(file.id, token);
  const isCurrent = () => pendingFiles.value.get(file.id) === token && isFileSelected(file);
  try {
    const model = await fetchPdfModel(file);
    if (!isCurrent() || !model.children?.length) return;
    const result = await askPdfPage(model, currentPages);
    if (!isCurrent()) return;
    const pages = (Array.isArray(result) ? result : [result]).filter(Boolean);
    if (pages.length) {
      // One item per page, where the file was in the selection
      const index = selectedFiles.value.findIndex(({ document }) => document.id === file.id);
      const others = selectedFiles.value.filter(({ document }) => document.id !== file.id);
      others.splice(index, 0, ...pages.map(pdfPage => ({ document: file, pdfPage })));
      selectedFiles.value = others;
    } else {
      removeFromSelection(file);
    }
  } catch (error) {
    if (isCurrent()) removeFromSelection(file);
    emit("error", error);
  } finally {
    if (pendingFiles.value.get(file.id) === token) pendingFiles.value.delete(file.id);
    emitSelection();
  }
};

const onToggleFileSelect = file => {
  const selected = isFileSelected(file);
  const currentPages = getSelectedPdfPages(file);

  // A selected multipage PDF: change the pages (closing deselects it)
  if (selected && needsPage(file) && currentPages.length) {
    completePdfSelection(file, currentPages);
    return;
  }
  if (selected) {
    removeFromSelection(file);
    emitSelection();
    return;
  }
  if (!props.multi) {
    selectedFiles.value = [];
    pendingFiles.value.clear();
  }
  selectedFiles.value.push({ document: file, pdfPage: null });
  if (needsPage(file)) completePdfSelection(file, []);
  else emitSelection();
};

let selectPdfPage = () => {};
/** Resolves with the selected page (an array of pages if `multi`), or nothing. */
const openPdfPageSelector = async (model, pages) => {
  pdfModel.value = model;
  pdfModelSelectedPages.value = pages ?? [];
  pdfPageSelectorDisplayed.value = true;
  const result = await new Promise(res => (selectPdfPage = res));
  pdfPageSelectorDisplayed.value = false;
  pdfModelSelectedPages.value = [];
  pdfModel.value = null;
  return result;
};

watch(
  () => props.multi,
  () => clearSelection()
);
watch(
  () => props.select,
  () => clearSelection()
);
watch(
  () => props.accessToken,
  token => {
    apiClient.accessToken = token;
  }
);

/* ------------------------------------------------------------------------ */
/* Lifecycle                                                                */
/* ------------------------------------------------------------------------ */

const fetchTree = async () => {
  loadError.value = null;
  try {
    const tree = await apiClient.collaborationApi.getProjectDMSTree(
      props.spaceId,
      props.projectId
    );
    fileStructure.value = tree;
  } catch (error) {
    loadError.value = error;
    emit("error", error);
  }
};

fetchTree();

let coarseQuery;
const onCoarseChange = e => (isCoarse.value = e.matches);

onMounted(() => {
  resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(root.value);
  width.value = root.value.clientWidth;

  if (typeof window !== "undefined" && window.matchMedia) {
    coarseQuery = window.matchMedia("(pointer: coarse)");
    isCoarse.value = coarseQuery.matches;
    coarseQuery.addEventListener?.("change", onCoarseChange);
  }

  selectedFiles.value = [...(props.initSelection ?? [])];
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  toggleObserver?.disconnect();
  coarseQuery?.removeEventListener?.("change", onCoarseChange);
  timeouts.forEach(clearTimeout);
  timeouts.clear();
});

defineExpose({
  /** Reload the DMS tree from the API, keeping the current location. */
  refresh: fetchTree,
  /** Focus the search input. */
  focusSearch,
  /** Whether a selection is being completed (see `selection-pending`). */
  isSelectionPending: () => selectionPending.value,
});
</script>

<style scoped lang="scss" src="./BIMDataFileManager.scss"></style>
