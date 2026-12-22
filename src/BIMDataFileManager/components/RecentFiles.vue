<template>
  <div class="fm-recent" role="listbox" :id="id" :aria-label="$t('FileManager.recentFiles')">
    <div class="fm-recent__title">
      <BIMDataIconHistoryActivity size="xxs" fill color="granite" />
      <span>{{ $t("FileManager.recentFiles") }}</span>
    </div>
    <div
      v-for="(entry, i) of entries"
      :key="entry.key"
      :id="`${id}-${i}`"
      role="option"
      class="fm-recent__item"
      :class="{ 'fm-recent__item--active': i === activeIndex }"
      :aria-selected="String(i === activeIndex)"
      @mousedown.prevent
      @mouseenter="emit('hover', i)"
      @click="emit('pick', entry)"
    >
      <BIMDataFileIcon :fileName="entry.node.file_name || entry.node.name" :size="16" />
      <div class="fm-recent__text">
        <span class="fm-recent__name" :title="entry.node.name">{{ entry.node.name }}</span>
        <span class="fm-recent__sub">
          <span>{{ formatDate(entry.node.updated_at, locale, $t("FileManager.justNow")) }}</span>
          <span class="fm-recent__path">
            · {{ entry.path.length ? entry.path.map(n => n.name).join(" / ") : $t("FileManager.projectFiles") }}
          </span>
        </span>
      </div>
      <KindTag :kind="entry.kind" small />
    </div>
  </div>
</template>

<script setup>
import { useI18n } from "vue-i18n";
import { formatDate } from "../utils/fileIndex.js";
import KindTag from "./KindTag.vue";

defineProps({
  id: { type: String, required: true },
  entries: { type: Array, required: true },
  activeIndex: { type: Number, default: -1 },
});

const emit = defineEmits(["pick", "hover"]);

const { locale } = useI18n();
</script>

<style scoped lang="scss">
.fm-recent {
  position: absolute;
  z-index: 12;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: min(380px, 60vh);
  padding: 4px 0;
  overflow-y: auto;
  border-radius: 4px;
  background-color: var(--color-white);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
  animation: fm-recent-in 0.12s ease-out;

  &__title {
    padding: 6px var(--spacing-unit);
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: bold;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--color-granite);
  }

  &__item {
    min-height: 40px;
    padding: 4px var(--spacing-unit);
    display: flex;
    align-items: center;
    gap: calc(var(--spacing-unit) * 0.75);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;

    &--active {
      background-color: var(--color-silver-light);
    }

    @media (pointer: coarse) {
      min-height: 48px;
    }
  }

  &__text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
  }

  &__sub {
    display: flex;
    gap: 4px;
    min-width: 0;
    font-size: 11px;
    color: var(--color-granite);
    white-space: nowrap;

    > span:first-child {
      flex-shrink: 0;
    }
  }

  &__path {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

@keyframes fm-recent-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
</style>
