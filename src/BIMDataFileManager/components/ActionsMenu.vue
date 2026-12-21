<template>
  <div
    class="fm-menu-backdrop"
    :class="{ 'fm-menu-backdrop--sheet': sheet }"
    @click.self="emit('close')"
    @contextmenu.prevent.self="emit('close')"
  >
    <div
      ref="menu"
      class="fm-menu"
      :class="{ 'fm-menu--sheet': sheet, 'fm-menu--searchable': searchable }"
      :style="style"
      role="menu"
      :aria-label="title"
      @keydown="onKeyDown"
    >
      <div v-if="title && (sheet || searchable)" class="fm-menu__title">
        <span>{{ title }}</span>
      </div>
      <div v-if="searchable" class="fm-menu__search">
        <BIMDataIconSearch size="xxs" fill color="granite" />
        <input
          ref="searchInput"
          v-model="query"
          type="search"
          :placeholder="searchPlaceholder"
          :aria-label="searchPlaceholder"
          @keydown.down.prevent="focusable()[0]?.focus()"
        />
      </div>
      <div class="fm-menu__items">
        <button
          v-for="item of filteredItems"
          :key="item.key"
          type="button"
          :role="multi ? 'menuitemcheckbox' : 'menuitem'"
          :aria-checked="multi ? String(Boolean(item.checked)) : undefined"
          class="fm-menu__item"
          :class="{
            'fm-menu__item--danger': item.danger,
            'fm-menu__item--checked': item.checked && !multi,
          }"
          :disabled="item.disabled"
          @click="emit('select', item.key)"
        >
          <SelectMark v-if="multi" :checked="Boolean(item.checked)" multi />
          <BIMDataFileIcon v-if="item.fileIcon != null" :fileName="item.fileIcon" :size="13" />
          <span
            v-else-if="item.color"
            class="fm-menu__dot"
            :style="{ backgroundColor: item.color }"
          />
          <component
            :is="item.icon"
            v-else-if="item.icon"
            size="xs"
            fill
            :color="item.danger ? 'high' : item.checked ? 'primary' : 'granite'"
          />
          <span class="fm-menu__label" :title="item.label">{{ item.label }}</span>
          <span v-if="item.suffix" class="fm-menu__suffix">{{ item.suffix }}</span>
        </button>
        <div v-if="!filteredItems.length" class="fm-menu__empty">
          {{ $t("FileManager.noResults") }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from "vue";
import { normalize } from "../utils/fileIndex.js";
import SelectMark from "./SelectMark.vue";

const props = defineProps({
  items: { type: Array, required: true },
  /** Anchor rect, relative to the container. */
  anchor: { type: Object, default: null },
  containerWidth: { type: Number, default: 0 },
  containerHeight: { type: Number, default: 0 },
  sheet: { type: Boolean, default: false },
  title: { type: String, default: "" },
  /** Display a search input filtering the items. */
  searchable: { type: Boolean, default: false },
  searchPlaceholder: { type: String, default: "" },
  /** Items are toggles (checkbox look). */
  multi: { type: Boolean, default: false },
});

const emit = defineEmits(["select", "close"]);

const ITEM_HEIGHT = 36;
const GAP = 4;
const LIST_MAX_HEIGHT = 300;

const menu = ref(null);
const searchInput = ref(null);
const query = ref("");

const filteredItems = computed(() => {
  const q = normalize(query.value.trim());
  if (!q) return props.items;
  return props.items.filter(item => normalize(item.label).includes(q));
});

const style = computed(() => {
  if (props.sheet || !props.anchor) return {};
  const { anchor, containerWidth: cw, containerHeight: ch } = props;
  const width = Math.min(props.searchable ? 260 : 220, cw - 2 * GAP);
  const headerHeight = props.searchable ? 84 : 0;
  const estimated =
    Math.min(props.items.length * ITEM_HEIGHT, LIST_MAX_HEIGHT) + headerHeight + 2 * GAP;
  const left = Math.max(GAP, Math.min(anchor.right - width, cw - width - GAP));

  const below = anchor.bottom + GAP;
  if (below + estimated > ch && anchor.top - estimated - GAP >= 0) {
    return { left: `${left}px`, bottom: `${ch - anchor.top + GAP}px`, width: `${width}px` };
  }
  return {
    left: `${left}px`,
    top: `${Math.max(GAP, Math.min(below, ch - estimated - GAP))}px`,
    width: `${width}px`,
    maxHeight: `${ch - 2 * GAP}px`,
  };
});

const focusable = () =>
  Array.from(menu.value?.querySelectorAll(".fm-menu__item:not(:disabled)") ?? []);

onMounted(async () => {
  await nextTick();
  if (props.searchable && !props.sheet) searchInput.value?.focus({ preventScroll: true });
  else focusable()[0]?.focus({ preventScroll: true });
});

const onKeyDown = event => {
  const items = focusable();
  const index = items.indexOf(document.activeElement);
  let next;
  switch (event.key) {
    case "Escape":
      emit("close");
      break;
    case "Tab":
      if (props.searchable) return;
      emit("close");
      break;
    case "ArrowDown":
      next = items[(index + 1) % items.length];
      break;
    case "ArrowUp":
      if (index <= 0 && props.searchable) {
        searchInput.value?.focus();
        break;
      }
      next = items[(index - 1 + items.length) % items.length];
      break;
    case "Home":
      if (document.activeElement === searchInput.value) return;
      next = items[0];
      break;
    case "End":
      if (document.activeElement === searchInput.value) return;
      next = items[items.length - 1];
      break;
    default:
      return;
  }
  event.preventDefault();
  event.stopPropagation();
  next?.focus();
};
</script>

<style scoped lang="scss">
.fm-menu-backdrop {
  position: absolute;
  inset: 0;
  z-index: 20;

  &--sheet {
    background-color: rgba(0, 0, 0, 0.3);
    animation: fm-fade-in 0.15s ease-out;
  }
}

.fm-menu {
  position: absolute;
  box-sizing: border-box;
  padding: 4px 0;
  display: flex;
  flex-direction: column;
  border-radius: 4px;
  background-color: var(--color-white);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  animation: fm-pop-in 0.12s ease-out;

  &__items {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  &--searchable &__items {
    max-height: 300px;
  }

  &--sheet {
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 80%;
    padding: 4px 0 calc(8px + env(safe-area-inset-bottom, 0px));
    border-radius: 12px 12px 0 0;
    animation: fm-slide-up 0.18s ease-out;

    .fm-menu__items {
      max-height: none;
    }

    .fm-menu__item {
      min-height: 48px;
      font-size: 14px;
    }
  }

  &__title {
    flex-shrink: 0;
    padding: var(--spacing-unit) calc(var(--spacing-unit) * 1.25) calc(var(--spacing-unit) / 2);
    border-bottom: 1px solid var(--color-silver-light);
    font-weight: bold;
    color: var(--color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__search {
    flex-shrink: 0;
    margin: 6px calc(var(--spacing-unit) * 0.75);
    padding: 0 8px;
    height: 32px;
    display: flex;
    align-items: center;
    gap: 6px;
    border-radius: 3px;
    background-color: var(--color-silver-light);

    input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 13px;
    }
  }

  &__item {
    width: 100%;
    min-height: 36px;
    box-sizing: border-box;
    padding: 0 calc(var(--spacing-unit) * 1.25);
    display: flex;
    align-items: center;
    gap: calc(var(--spacing-unit) * 0.75);
    border: none;
    background: none;
    color: var(--color-text, var(--color-black));
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;

    &:disabled {
      opacity: 0.4;
      cursor: default;
    }

    &:focus-visible {
      outline: none;
      background-color: var(--color-silver-light);
    }

    @media (hover: hover) {
      &:not(:disabled):hover {
        background-color: var(--color-silver-light);
      }
    }

    &--danger {
      color: var(--color-high);
    }

    &--checked {
      color: var(--color-primary);
      font-weight: bold;
    }

    @media (pointer: coarse) {
      min-height: 44px;
    }
  }

  &__dot {
    flex-shrink: 0;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }

  &__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__suffix {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--color-granite);
  }

  &__empty {
    padding: var(--spacing-unit);
    font-size: 12px;
    color: var(--color-granite);
    text-align: center;
  }
}

@keyframes fm-fade-in {
  from {
    opacity: 0;
  }
}
@keyframes fm-pop-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
@keyframes fm-slide-up {
  from {
    transform: translateY(100%);
  }
}
</style>
