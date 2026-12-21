<template>
  <div ref="rootEl" class="fm-filters" role="group" :aria-label="$t('FileManager.filters')">
    <div class="fm-filters__rows">
      <!-- File types: always all displayed -->
      <template v-if="kinds.length">
      <span :id="`${uid}-kinds`" class="fm-filters__label">{{ $t("FileManager.sort.kind") }}</span>
      <div
        ref="kindsRow"
        class="fm-filters__chips"
        role="group"
        :aria-labelledby="`${uid}-kinds`"
      >
        <button
          v-for="item of visibleKinds"
          :key="item.kind"
          type="button"
          class="fm-chip"
          data-chip
          :class="{ 'fm-chip--on': selectedKinds.includes(item.kind) }"
          :aria-pressed="String(selectedKinds.includes(item.kind))"
          :disabled="!item.count && !selectedKinds.includes(item.kind)"
          @click="emit('toggle-kind', item.kind)"
        >
          <BIMDataFileIcon :fileName="kindFileName(item.kind)" :size="10" />
          <span>{{ kindLabel(item.kind) }}</span>
          <span class="fm-chip__count">{{ item.count }}</span>
        </button>
        <button
          v-if="hiddenKinds.length"
          type="button"
          class="fm-chip fm-chip--more"
          @click="emit('more-kinds', $event.currentTarget)"
        >
          {{ $t("FileManager.moreTypes", hiddenKinds.length) }}
        </button>
      </div>
      </template>

      <!-- Project tags: on their own line, the least used ones in a menu -->
      <template v-if="tags.length">
      <span :id="`${uid}-tags`" class="fm-filters__label">{{ $t("FileManager.tags") }}</span>
      <div class="fm-filters__chips" role="group" :aria-labelledby="`${uid}-tags`">
        <button
          v-for="item of visibleTags"
          :key="item.tag.id"
          type="button"
          class="fm-chip"
          :class="{ 'fm-chip--on': selectedTags.includes(item.tag.id) }"
          :aria-pressed="String(selectedTags.includes(item.tag.id))"
          :disabled="!item.count && !selectedTags.includes(item.tag.id)"
          :title="item.tag.name"
          @click="emit('toggle-tag', item.tag.id)"
        >
          <span class="fm-chip__dot" :style="{ backgroundColor: tagColor(item.tag) }" />
          <span class="fm-chip__label">{{ item.tag.name }}</span>
          <span class="fm-chip__count">{{ item.count }}</span>
        </button>
        <button
          v-if="hiddenTagCount"
          type="button"
          class="fm-chip fm-chip--more"
          @click="emit('more-tags', $event.currentTarget)"
        >
          <BIMDataIconTag size="xxxs" fill color="granite" />
          {{ $t("FileManager.moreTags", hiddenTagCount) }}
        </button>
      </div>
      </template>
    </div>

    <!-- Always takes its space: showing it never moves the chips -->
    <button
      type="button"
      class="fm-chip fm-chip--clear"
      :class="{ 'fm-chip--hidden': !active, 'fm-chip--icon': layout === 'compact' }"
      :aria-hidden="active ? undefined : 'true'"
      :tabindex="active ? undefined : -1"
      :title="$t('FileManager.clearFilters')"
      :aria-label="$t('FileManager.clearFilters')"
      @click="emit('clear')"
    >
      <BIMDataIconClose size="xxxs" fill color="granite" />
      <span v-if="layout !== 'compact'">{{ $t("FileManager.clearFilters") }}</span>
    </button>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useKindLabel } from "../composables/useKindLabel.js";
import { kindFileName, tagColor } from "../utils/fileIndex.js";
import { uniqueId } from "../utils/uid.js";

const props = defineProps({
  /** [{ kind, count }] sorted by count */
  kinds: { type: Array, default: () => [] },
  /** [{ tag, count }] sorted by count */
  tags: { type: Array, default: () => [] },
  selectedKinds: { type: Array, default: () => [] },
  selectedTags: { type: Array, default: () => [] },
  layout: { type: String, default: "wide" },
});

const emit = defineEmits(["toggle-kind", "toggle-tag", "clear", "more-tags", "more-kinds"]);

/** Number of project tags displayed inline, per layout. */
const TAG_LIMITS = { compact: 3, medium: 5, wide: 8 };

const kindLabel = useKindLabel();
const uid = uniqueId("fm-filters");

/**
 * The most used tags are shown inline; selected tags are always visible.
 * When only one tag would be hidden, show it instead of a "+1" button.
 */
const visibleTags = computed(() => {
  const limit = TAG_LIMITS[props.layout] ?? TAG_LIMITS.wide;
  const visible = props.tags.filter(
    (item, i) => i < limit || props.selectedTags.includes(item.tag.id)
  );
  return props.tags.length - visible.length <= 1 ? props.tags : visible;
});
const hiddenTagCount = computed(() => props.tags.length - visibleTags.value.length);

/* File types: as many as fit on MAX_KIND_LINES lines, the rest in a menu. */
const MAX_KIND_LINES = 2;

const rootEl = ref(null);
const kindsRow = ref(null);
const kindLimit = ref(Infinity);

const visibleKinds = computed(() =>
  kindLimit.value >= props.kinds.length
    ? props.kinds
    : props.kinds.filter(
        (item, i) => i < kindLimit.value || props.selectedKinds.includes(item.kind)
      )
);
const hiddenKinds = computed(() =>
  props.kinds.filter(item => !visibleKinds.value.includes(item))
);

const lineTops = elements => [
  ...new Set(elements.map(el => Math.round(el.getBoundingClientRect().top))),
].sort((a, b) => a - b);

/**
 * Render every chip, find the ones fitting on the allowed lines, then keep
 * room for the "+N" button. All of this happens before the browser paints.
 */
let measuring = false;
let measureAgain = false;
const measureKinds = async () => {
  if (measuring) {
    measureAgain = true;
    return;
  }
  measuring = true;
  try {
    kindLimit.value = Infinity;
    await nextTick();
    const row = kindsRow.value;
    if (!row) return;
    const chips = [...row.querySelectorAll("[data-chip]")];
    const tops = lineTops(chips);
    if (tops.length <= MAX_KIND_LINES) return;
    const maxTop = tops[MAX_KIND_LINES - 1];
    let limit = chips.filter(el => Math.round(el.getBoundingClientRect().top) <= maxTop).length;
    while (limit > 1) {
      limit--;
      kindLimit.value = limit;
      await nextTick();
      if (lineTops([...row.children]).length <= MAX_KIND_LINES) break;
    }
  } finally {
    measuring = false;
    if (measureAgain) {
      measureAgain = false;
      measureKinds();
    }
  }
};

watch(
  () => [
    props.kinds.map(item => `${item.kind}:${item.count}`).join(),
    props.selectedKinds.join(),
    props.layout,
  ],
  measureKinds
);

let resizeObserver = null;
let lastWidth = 0;
onMounted(() => {
  measureKinds();
  if (typeof ResizeObserver === "undefined") return;
  resizeObserver = new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    if (width === lastWidth) return; // height changes come from the measure
    lastWidth = width;
    measureKinds();
  });
  resizeObserver.observe(rootEl.value);
});
onBeforeUnmount(() => resizeObserver?.disconnect());

const active = computed(
  () => props.selectedKinds.length > 0 || props.selectedTags.length > 0
);
</script>

<style scoped lang="scss">
.fm-filters {
  flex-shrink: 0;
  padding: 0 var(--spacing-unit) calc(var(--spacing-unit) / 2);
  display: flex;
  align-items: flex-start;
  gap: calc(var(--spacing-unit) / 2);

  // Row labels (Type, Tags) in their own column, chips aligned after them
  &__rows {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
    gap: 4px var(--spacing-unit);
  }

  &__label {
    height: 22px;
    display: flex;
    align-items: center;
    color: var(--color-granite);
    font-size: 10px;
    font-weight: bold;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;

    @media (pointer: coarse) {
      height: 30px;
    }
  }

  &__chips {
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }
}

.fm-chip {
  box-sizing: border-box;
  max-width: 100%;
  height: 22px;
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--color-silver);
  border-radius: 4px;
  background-color: var(--color-white);
  color: var(--color-granite-dark, var(--color-granite));
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.1s, border-color 0.1s, color 0.1s;

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }

  @media (hover: hover) {
    &:not(:disabled):not(.fm-chip--on):hover {
      border-color: var(--color-primary);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-light, var(--color-primary));
    outline-offset: 1px;
  }

  :deep(.file-icon) {
    flex-shrink: 0;
  }

  &__dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  &__label {
    min-width: 0;
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__count {
    font-size: 10px;
    color: var(--color-granite);
  }

  &--on {
    border-color: var(--color-primary);
    background-color: var(--color-primary);
    color: var(--color-white);

    .fm-chip__count {
      color: var(--color-white);
      opacity: 0.8;
    }
  }

  &--more {
    border-style: dashed;
    color: var(--color-granite);
  }

  &--clear {
    flex-shrink: 0;
    border-style: dashed;
  }

  &--icon {
    width: 22px;
    padding: 0;
    justify-content: center;
  }

  &--hidden {
    visibility: hidden;
  }

  @media (pointer: coarse) {
    height: 30px;
    padding: 0 10px;
    font-size: 12px;

    &--icon {
      width: 30px;
      padding: 0;
    }
  }
}
</style>
