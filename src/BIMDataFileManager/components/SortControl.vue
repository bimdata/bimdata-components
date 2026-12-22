<template>
  <span
    class="fm-sort-control"
    :class="{ 'fm-sort-control--sorted': active, 'fm-sort-control--center': center }"
  >
    <span class="fm-sort-control__label" @click="emit('sort')">{{ label }}</span>
    <BIMDataButton
      class="fm-sort-control__btn"
      :class="{ active }"
      color="primary"
      ghost
      rounded
      icon
      width="24px"
      height="24px"
      tabindex="-1"
      :aria-label="label"
      @mousedown.prevent
      @click.stop="emit('sort')"
    >
      <BIMDataIconCaret
        :rotate="active && dir < 0 ? 180 : 0"
        size="xxxs"
        fill
        color="default"
      />
    </BIMDataButton>
  </span>
</template>

<script setup>
/**
 * Column label + sort caret, styled like the BIMData platform tables
 * (design-system ColumnSorting).
 */
defineProps({
  label: { type: String, required: true },
  active: { type: Boolean, default: false },
  dir: { type: Number, default: 1 },
  center: { type: Boolean, default: false },
});

const emit = defineEmits(["sort"]);
</script>

<style scoped lang="scss">
.fm-sort-control {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;

  &--center {
    justify-content: center;
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  &__btn {
    flex-shrink: 0;

    &.active {
      background-color: #e0eef9;
    }

    :deep(svg) {
      transition: transform 0.15s;
    }
  }
}
</style>
