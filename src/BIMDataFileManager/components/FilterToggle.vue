<template>
  <button
    type="button"
    class="fm-filter-toggle"
    :class="{ 'fm-filter-toggle--on': on, 'fm-filter-toggle--label': label }"
    :aria-pressed="String(visible)"
    :title="title"
    :aria-label="label ? undefined : title"
    :disabled="disabled"
    @click="emit('toggle')"
  >
    <BIMDataIconTag size="xs" fill :color="on ? 'primary' : 'granite'" />
    <span v-if="label">{{ $t("FileManager.filters") }}</span>
    <span v-if="count" class="fm-filter-toggle__count">{{ count }}</span>
  </button>
</template>

<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps({
  /** Whether the user wants the filter bar displayed. */
  visible: { type: Boolean, default: true },
  /** Nothing to filter on. */
  disabled: { type: Boolean, default: false },
  /** Number of active filters. */
  count: { type: Number, default: 0 },
  /** Display the "Filters" text next to the icon. */
  label: { type: Boolean, default: false },
});

const emit = defineEmits(["toggle"]);

const { t } = useI18n();

const on = computed(() => props.visible && !props.disabled);
const title = computed(() =>
  t(props.visible ? "FileManager.hideFilters" : "FileManager.showFilters")
);
</script>

<style scoped lang="scss">
.fm-filter-toggle {
  flex-shrink: 0;
  box-sizing: border-box;
  min-width: 28px;
  height: 26px;
  padding: 0 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  border-radius: 3px;
  background: none;
  color: var(--color-granite);
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.1s, box-shadow 0.1s;

  &--label {
    padding: 0 8px;
  }

  &--on {
    background-color: var(--color-white);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
    color: var(--color-primary);
    font-weight: bold;
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  @media (hover: hover) {
    &:not(:disabled):not(.fm-filter-toggle--on):hover {
      background-color: var(--color-silver);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-light, var(--color-primary));
    outline-offset: -2px;
  }

  &__count {
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    box-sizing: border-box;
    border-radius: 8px;
    background-color: var(--color-primary);
    color: var(--color-white);
    font-size: 10px;
    font-weight: bold;
    line-height: 16px;
    text-align: center;
  }

  @media (pointer: coarse) {
    min-width: 32px;
    height: 32px;
  }
}
</style>
