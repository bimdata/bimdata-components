<template>
  <!--
    Same behaviour as the platform files table: tags are displayed in full
    while they fit on two lines, as small colored pills otherwise (the full
    list is then displayed on hover).
  -->
  <div ref="cell" class="fm-tags" @mouseenter="onEnter" @mouseleave="over = false">
    <div v-if="!pills" class="fm-tags__list">
      <span
        v-for="tag of tags"
        :key="tag.id"
        class="fm-tags__tag"
        :style="tagStyle(tag)"
        :title="tag.name"
      >
        {{ tag.name }}
      </span>
    </div>
    <div v-else class="fm-tags__pills" role="img" :aria-label="names">
      <template v-for="(tag, i) of tags.slice(0, MAX_PILLS)" :key="tag.id">
        <span v-if="tags.length > MAX_PILLS && i === MAX_PILLS - 1" class="fm-tags__ellipsis">
          <BIMDataIconEllipsis size="m" fill color="granite" />
        </span>
        <span v-else class="fm-tags__pill" :style="pillStyle(tag)" />
      </template>
    </div>

    <!-- Invisible full rendering, used to know whether tags fit -->
    <div ref="measure" class="fm-tags__list fm-tags__measure" aria-hidden="true">
      <span v-for="tag of tags" :key="tag.id" class="fm-tags__tag">{{ tag.name }}</span>
    </div>

    <Teleport v-if="over && pills && container" :to="container">
      <div class="fm-tags__over" :class="`fm-tags__over--${overPlacement}`" :style="overStyle">
        <span
          v-for="tag of tags"
          :key="tag.id"
          class="fm-tags__tag"
          :style="tagStyle(tag)"
        >
          {{ tag.name }}
        </span>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref } from "vue";
import { tagColor } from "../utils/fileIndex.js";

/** Two lines of tags (2 x 20px + gap), as on the platform. */
const MAX_HEIGHT = 43;
const MAX_PILLS = 9;
const OVER_WIDTH = 150;

const props = defineProps({
  tags: { type: Array, default: () => [] },
});

/** Element the hover list is rendered in (not clipped by the list scroll). */
const container = inject("fmPopoverContainer", ref(null));

const cell = ref(null);
const measure = ref(null);
const pills = ref(false);
const over = ref(false);
const overStyle = ref({});
const overPlacement = ref("below");

const names = computed(() => props.tags.map(tag => tag.name).join(", "));

const tagStyle = tag => {
  const color = tagColor(tag);
  return { color, borderColor: color };
};
const pillStyle = tag => {
  const color = tagColor(tag);
  return {
    borderColor: color,
    backgroundColor: `color-mix(in srgb, ${color} 25%, transparent)`,
  };
};

let observer = null;
onMounted(() => {
  const check = () => {
    if (measure.value) pills.value = measure.value.offsetHeight > MAX_HEIGHT;
  };
  check();
  if (typeof ResizeObserver === "undefined") return;
  observer = new ResizeObserver(check);
  observer.observe(measure.value);
});
onBeforeUnmount(() => observer?.disconnect());

const onEnter = () => {
  if (!pills.value || !container.value || !cell.value) return;
  const rootRect = container.value.getBoundingClientRect();
  const rect = cell.value.getBoundingClientRect();
  const half = OVER_WIDTH / 2 + 8;
  const center = rect.left + rect.width / 2 - rootRect.left;
  const left = Math.min(Math.max(center, half), rootRect.width - half);
  const below = rootRect.bottom - rect.bottom >= 120 || rect.top - rootRect.top < 120;
  overPlacement.value = below ? "below" : "above";
  overStyle.value = below
    ? { left: `${left}px`, top: `${rect.bottom - rootRect.top + 4}px` }
    : { left: `${left}px`, bottom: `${rootRect.bottom - rect.top + 4}px` };
  over.value = true;
};
</script>

<style scoped lang="scss">
.fm-tags {
  position: relative;
  width: 100%;
  min-width: 0;

  &__list {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 3px;
  }

  &__tag {
    box-sizing: border-box;
    max-width: 100%;
    height: 20px;
    padding: 2px 5px;
    border: 1px solid var(--color-silver);
    border-radius: 4px;
    font-size: 10px;
    line-height: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__measure {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    visibility: hidden;
    pointer-events: none;
  }

  &__pills {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 3px;
  }

  &__pill {
    box-sizing: border-box;
    width: 25px;
    height: 10px;
    border: 1px solid;
    border-radius: 4px;
  }

  &__ellipsis {
    width: 25px;
    height: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: visible;
  }

  &__over {
    position: absolute;
    z-index: 5;
    box-sizing: border-box;
    width: 150px;
    padding: 6px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 3px;
    transform: translateX(-50%);
    border-radius: 4px;
    background-color: var(--color-white);
    box-shadow: var(--box-shadow, 0 2px 10px rgba(0, 0, 0, 0.15));
    pointer-events: none;
  }
}
</style>
