<template>
  <div
    class="fm-rows"
    :style="{ '--fm-columns': columns, '--fm-scrollbar': `${scrollbarWidth}px` }"
  >
    <!-- Outside the scrolling area: never moves, even on overscroll -->
    <SortBar
      v-if="layout === 'compact'"
      class="fm-rows__sortbar"
      :sort="sort"
      :keys="['name', 'date', 'size']"
      @sort="emit('sort', $event)"
    />
    <div v-else class="fm-rows__header" role="presentation">
      <template v-for="column of headerColumns" :key="column.key">
        <SortControl
          v-if="column.sortable"
          class="fm-rows__header__cell"
          :label="column.label"
          :active="sort.key === column.key"
          :dir="sort.dir"
          :center="column.key !== 'name'"
          @sort="emit('sort', column.key)"
        />
        <span v-else class="fm-rows__header__cell fm-rows__header__cell--center">
          {{ column.label }}
        </span>
      </template>
      <span />
    </div>

    <div
      ref="scroller"
      class="fm-rows__body"
      role="tree"
      :aria-multiselectable="select && multi ? 'true' : undefined"
      :aria-activedescendant="activeIndex >= 0 ? rowId(activeIndex) : undefined"
      :aria-label="ariaLabel"
      tabindex="0"
      @keydown="onKeyDown"
      @focus="onFocus"
    >
    <FileRow
      v-for="(row, i) of visibleRows"
      :key="row.entry.key"
      :id="rowId(i)"
      :ref="el => setRowRef(row.entry.key, el)"
      :entry="row.entry"
      :depth="row.depth || 0"
      :expandable="row.expandable"
      :expanded="row.expanded"
      :showPath="row.showPath"
      :tree="tree"
      :layout="layout"
      :terms="terms"
      :showTags="showTags"
      :select="select"
      :multi="multi"
      :selected="isSelected(row.entry.node)"
      :disabled="isDisabled(row.entry.node)"
      :success="isSuccess(row.entry.node)"
      :pageLabel="pageLabelOf(row.entry.node)"
      :canMenu="canMenu(row.entry)"
      :active="i === activeIndex"
      :flash="row.entry.key === flashKey"
      @activate="el => onClick(i, el)"
      @toggle-expand="emit('toggle-expand', row.entry)"
      @menu="el => emit('menu', row.entry, el)"
      @reveal="emit('reveal', row.entry)"
    />

    <div
      v-if="visibleRows.length < rows.length"
      ref="sentinel"
      class="fm-rows__more"
    >
      <BIMDataSpinner />
    </div>
    </div>
  </div>
</template>

<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { isFolder } from "../utils/fileIndex.js";
import { uniqueId } from "../utils/uid.js";
import { useDoubleClick } from "../composables/useDoubleClick.js";
import FileRow from "./FileRow.vue";
import SortBar from "./SortBar.vue";
import SortControl from "./SortControl.vue";

const PAGE_SIZE = 150;

const props = defineProps({
  rows: { type: Array, required: true },
  layout: { type: String, default: "wide" },
  terms: { type: Array, default: () => [] },
  /** Display folder expanders and indentation. */
  tree: { type: Boolean, default: false },
  showTags: { type: Boolean, default: false },
  sort: { type: Object, required: true },
  contextKey: { type: String, default: "" },
  select: { type: Boolean, default: false },
  multi: { type: Boolean, default: false },
  isSelected: { type: Function, required: true },
  isDisabled: { type: Function, required: true },
  isSuccess: { type: Function, required: true },
  /** Label of the selected PDF pages of a file ("p.2"), or null. */
  pageLabelOf: { type: Function, required: true },
  canMenu: { type: Function, required: true },
  flashKey: { type: String, default: null },
  ariaLabel: { type: String, default: "" },
});

/**
 * activate(entry, element, kind): kind is "click", "double" (second click /
 * tap on the same entry) or "key" (Enter / Space).
 */
const emit = defineEmits([
  "activate",
  "toggle-expand",
  "menu",
  "reveal",
  "sort",
  "up",
]);

const { t } = useI18n();

const id = uniqueId("bimdata-fm-rows");
const rowId = i => `${id}-${i}`;

const scroller = ref(null);
const sentinel = ref(null);
const activeIndex = ref(-1);
const limit = ref(PAGE_SIZE);
const rowRefs = new Map();

const setRowRef = (key, el) => {
  if (el) rowRefs.set(key, el.$el ?? el);
  else rowRefs.delete(key);
};

const visibleRows = computed(() => props.rows.slice(0, limit.value));

const columns = computed(() => {
  switch (props.layout) {
    case "compact":
      return "minmax(0, 1fr) 40px";
    case "medium":
      return "minmax(0, 1fr) 84px 118px 40px";
    default:
      return props.showTags
        ? "minmax(0, 1fr) 84px minmax(0, 180px) 130px 96px 40px"
        : "minmax(0, 1fr) 84px 130px 96px 40px";
  }
});

const headerColumns = computed(() => {
  const cols = [
    { key: "name", label: t("FileManager.sort.name"), sortable: true },
    { key: "kind", label: t("FileManager.sort.kind"), sortable: true },
  ];
  if (props.layout === "wide" && props.showTags) {
    cols.push({ key: "tags", label: t("FileManager.tags"), sortable: false });
  }
  cols.push({ key: "date", label: t("FileManager.sort.date"), sortable: true });
  if (props.layout === "wide") {
    cols.push({ key: "size", label: t("FileManager.sort.size"), sortable: true });
  }
  return cols;
});

// Reset progressive rendering and keyboard position when the context changes
watch(
  () => props.contextKey,
  () => {
    limit.value = PAGE_SIZE;
    activeIndex.value = -1;
    if (scroller.value) scroller.value.scrollTop = 0;
  }
);
watch(
  () => props.rows.length,
  length => {
    if (activeIndex.value >= length) activeIndex.value = length - 1;
  }
);

/* Progressive rendering -------------------------------------------------- */

let observer;
const observeSentinel = () => {
  observer?.disconnect();
  if (sentinel.value) observer?.observe(sentinel.value);
};
onMounted(() => {
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          limit.value += PAGE_SIZE;
        }
      },
      { root: scroller.value, rootMargin: "300px" }
    );
    observeSentinel();
  } else {
    limit.value = Infinity;
  }
});
onBeforeUnmount(() => observer?.disconnect());
watch(sentinel, observeSentinel, { flush: "post" });

const ensureRendered = index => {
  if (index >= limit.value) {
    limit.value = Math.ceil((index + 1) / PAGE_SIZE) * PAGE_SIZE;
  }
};

/* Pointer ---------------------------------------------------------------- */

const isDouble = useDoubleClick();

const onClick = (index, el) => {
  activeIndex.value = index;
  const entry = props.rows[index].entry;
  emit("activate", entry, el, isDouble(entry.key) ? "double" : "click");
};

/* Keyboard navigation ---------------------------------------------------- */

const scrollToIndex = async (index, block = "nearest") => {
  ensureRendered(index);
  await nextTick();
  const row = props.rows[index];
  const el = row && rowRefs.get(row.entry.key);
  el?.scrollIntoView?.({ block });
};

const moveTo = index => {
  if (!props.rows.length) return;
  activeIndex.value = Math.max(0, Math.min(props.rows.length - 1, index));
  scrollToIndex(activeIndex.value);
};

// Do not show the keyboard focus ring when the list is focused by a tap
let isTouching = false;
const onTouchStart = () => {
  isTouching = true;
  setTimeout(() => (isTouching = false), 600);
};
// Width of a classic (non overlay) scrollbar, to keep the header aligned
const scrollbarWidth = ref(0);
let scrollbarObserver = null;
const measureScrollbar = () => {
  const el = scroller.value;
  if (el) scrollbarWidth.value = el.offsetWidth - el.clientWidth;
};
onMounted(() => {
  scroller.value?.addEventListener("touchstart", onTouchStart, { passive: true });
  if (typeof ResizeObserver !== "undefined" && scroller.value) {
    scrollbarObserver = new ResizeObserver(measureScrollbar);
    scrollbarObserver.observe(scroller.value);
  }
  measureScrollbar();
});
onBeforeUnmount(() => {
  scroller.value?.removeEventListener("touchstart", onTouchStart);
  scrollbarObserver?.disconnect();
});

const onFocus = () => {
  if (activeIndex.value < 0 && props.rows.length && !isTouching) {
    activeIndex.value = 0;
  }
};

const activeRowEl = () => {
  const row = props.rows[activeIndex.value];
  return row && rowRefs.get(row.entry.key);
};

const onKeyDown = event => {
  const { key } = event;
  const row = props.rows[activeIndex.value];
  const page = Math.max(
    1,
    Math.floor((scroller.value?.clientHeight || 400) / 44) - 1
  );

  switch (key) {
    case "ArrowDown":
      moveTo(activeIndex.value + 1);
      break;
    case "ArrowUp":
      if (event.altKey) {
        emit("up");
        break;
      }
      moveTo(activeIndex.value - 1);
      break;
    case "PageDown":
      moveTo(activeIndex.value + page);
      break;
    case "PageUp":
      moveTo(activeIndex.value - page);
      break;
    case "Home":
      moveTo(0);
      break;
    case "End":
      moveTo(props.rows.length - 1);
      break;
    case "ArrowRight":
      if (!row || !isFolder(row.entry.node)) return;
      if (row.expandable && !row.expanded) emit("toggle-expand", row.entry);
      else if (row.expanded) moveTo(activeIndex.value + 1);
      break;
    case "ArrowLeft": {
      if (!row) return;
      if (row.expanded) {
        emit("toggle-expand", row.entry);
      } else {
        const parentIndex = props.rows.findIndex(
          r => r.entry.key === row.entry.parent?.key
        );
        if (parentIndex >= 0) moveTo(parentIndex);
      }
      break;
    }
    case "Enter":
      if (!row) return;
      emit("activate", row.entry, activeRowEl(), "key");
      break;
    case " ":
      if (!row) return;
      if (isFolder(row.entry.node)) {
        if (row.expandable) emit("toggle-expand", row.entry);
      } else {
        emit("activate", row.entry, activeRowEl(), "key");
      }
      break;
    case "Backspace":
      emit("up");
      break;
    case "ContextMenu":
      if (!row || !props.canMenu(row.entry)) return;
      emit("menu", row.entry, activeRowEl()?.querySelector(".fm-icon-btn"));
      break;
    default:
      return;
  }
  event.preventDefault();
  event.stopPropagation();
};

/* Reveal ----------------------------------------------------------------- */

// The revealed row may only appear once rows are recomputed: keep it pending
// until found, then leave the keyboard position alone.
let pendingFlash = null;
const tryFlash = () => {
  if (!pendingFlash) return;
  const index = props.rows.findIndex(r => r.entry.key === pendingFlash);
  if (index >= 0) {
    pendingFlash = null;
    activeIndex.value = index;
    scrollToIndex(index, "center");
  }
};
watch(
  () => props.flashKey,
  key => {
    pendingFlash = key;
    tryFlash();
  },
  { flush: "post", immediate: true }
);
watch(() => props.rows, tryFlash, { flush: "post" });

defineExpose({
  focus: () => scroller.value?.focus(),
  /** Scroll the list (only) so that the entry is visible. */
  ensureVisible: key => {
    const index = props.rows.findIndex(row => row.entry.key === key);
    if (index >= 0) scrollToIndex(index);
  },
});
</script>

<style scoped lang="scss">
.fm-rows {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  &__body {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    outline: none;

    &:focus-visible {
      box-shadow: inset 0 0 0 2px var(--color-primary-light, var(--color-primary));
    }
  }

  &__sortbar,
  &__header {
    flex-shrink: 0;
  }

  &__header {
    box-sizing: border-box;
    height: 40px;
    // Stay aligned with the rows when the body has a classic scrollbar
    padding: 0 calc(var(--spacing-unit) / 2 + var(--fm-scrollbar, 0px)) 0 var(--spacing-unit);
    display: grid;
    grid-template-columns: var(--fm-columns);
    align-items: center;
    column-gap: calc(var(--spacing-unit) / 2);
    border-bottom: 1px solid var(--color-silver);
    color: var(--color-primary);
    font-size: 12px;
    font-weight: bold;

    &__cell {
      min-width: 0;

      &--center {
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }

  &__more {
    display: flex;
    justify-content: center;
    padding: var(--spacing-unit);
  }
}
</style>
