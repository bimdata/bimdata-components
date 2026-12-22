<template>
  <div class="fm-sortbar">
    <SortControl
      v-for="column of columns"
      :key="column.key"
      :label="column.label"
      :active="sort.key === column.key"
      :dir="sort.dir"
      @sort="emit('sort', column.key)"
    />
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import SortControl from "./SortControl.vue";

/**
 * Sort controls for layouts without table columns (grid, narrow list).
 */
const props = defineProps({
  sort: { type: Object, required: true },
  keys: { type: Array, default: () => ["name", "kind", "date", "size"] },
});

const emit = defineEmits(["sort"]);

const { t } = useI18n();

const columns = computed(() =>
  props.keys.map(key => ({ key, label: t(`FileManager.sort.${key}`) }))
);
</script>

<style scoped lang="scss">
.fm-sortbar {
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 var(--spacing-unit);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--spacing-unit);
  border-bottom: 1px solid var(--color-silver);
  color: var(--color-primary);
  font-size: 12px;
  font-weight: bold;
}
</style>
