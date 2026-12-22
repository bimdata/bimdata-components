<template>
  <div class="fm-grid" :class="{ 'fm-grid--compact': layout === 'compact' }">
    <!-- Outside the scrolling area: never moves, even on overscroll -->
    <SortBar class="fm-grid__sortbar" :sort="sort" @sort="emit('sort', $event)" />
    <div
      ref="scroller"
      class="fm-grid__body"
      role="listbox"
      :aria-multiselectable="select && multi ? 'true' : undefined"
      :aria-label="ariaLabel"
    >
    <div class="fm-grid__items">
      <FileCard
        v-for="entry of visibleEntries"
        :key="entry.key"
        :ref="el => setRef(entry.key, el)"
        :entry="entry"
        :terms="terms"
        :showPath="showPath"
        :select="select"
        :multi="multi"
        :selected="isSelected(entry.node)"
        :disabled="isDisabled(entry.node)"
        :success="isSuccess(entry.node)"
        :pageLabel="pageLabelOf(entry.node)"
        :canMenu="canMenu(entry)"
        :flash="entry.key === flashKey"
        @activate="(el, kind) => onActivate(entry, el, kind)"
        @menu="el => emit('menu', entry, el)"
        @reveal="emit('reveal', entry)"
        @keydown.backspace.self="emit('up')"
      />
    </div>
    <div
      v-if="visibleEntries.length < entries.length"
      ref="sentinel"
      class="fm-grid__more"
    >
      <BIMDataSpinner />
    </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useDoubleClick } from "../composables/useDoubleClick.js";
import FileCard from "./FileCard.vue";
import SortBar from "./SortBar.vue";

const PAGE_SIZE = 120;

const props = defineProps({
  entries: { type: Array, required: true },
  layout: { type: String, default: "wide" },
  sort: { type: Object, required: true },
  terms: { type: Array, default: () => [] },
  showPath: { type: Boolean, default: false },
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

const emit = defineEmits(["activate", "menu", "reveal", "up", "sort"]);

const isDouble = useDoubleClick();
const onActivate = (entry, el, kind) => {
  if (kind === "click" && isDouble(entry.key)) kind = "double";
  emit("activate", entry, el, kind);
};

const scroller = ref(null);
const sentinel = ref(null);
const limit = ref(PAGE_SIZE);
const refs = new Map();

const setRef = (key, el) => {
  if (el) refs.set(key, el.$el ?? el);
  else refs.delete(key);
};

const visibleEntries = computed(() => props.entries.slice(0, limit.value));

watch(
  () => props.contextKey,
  () => {
    limit.value = PAGE_SIZE;
    if (scroller.value) scroller.value.scrollTop = 0;
  }
);

let observer;
const observeSentinel = () => {
  observer?.disconnect();
  if (sentinel.value) observer?.observe(sentinel.value);
};
onMounted(() => {
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) limit.value += PAGE_SIZE;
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

watch(
  () => props.flashKey,
  async key => {
    if (!key) return;
    const index = props.entries.findIndex(e => e.key === key);
    if (index < 0) return;
    if (index >= limit.value) {
      limit.value = Math.ceil((index + 1) / PAGE_SIZE) * PAGE_SIZE;
    }
    await nextTick();
    refs.get(key)?.scrollIntoView?.({ block: "center" });
  },
  { flush: "post" }
);

defineExpose({
  focus: () => scroller.value?.querySelector(".file-card")?.focus(),
  /** Scroll the grid (only) so that the entry is visible. */
  ensureVisible: key => refs.get(key)?.scrollIntoView?.({ block: "nearest" }),
});
</script>

<style scoped lang="scss">
.fm-grid {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  &__sortbar {
    flex-shrink: 0;
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }

  &__items {
    padding: var(--spacing-unit);
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--spacing-unit);
  }

  &--compact &__items {
    padding: calc(var(--spacing-unit) / 2);
    grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
    gap: calc(var(--spacing-unit) / 2);
  }

  &__more {
    display: flex;
    justify-content: center;
    padding: var(--spacing-unit);
  }
}
</style>
