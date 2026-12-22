<template>
  <div
    class="file-card"
    :class="{
      'file-card--selected': selected,
      'file-card--disabled': disabled,
      'file-card--clickable': clickable,
      'file-card--flash': flash,
    }"
    role="option"
    :aria-selected="select ? String(selected) : undefined"
    :aria-disabled="disabled ? 'true' : undefined"
    :aria-label="node.name"
    :tabindex="0"
    @click="emit('activate', $event.currentTarget, 'click')"
    @keydown.enter.prevent.self="emit('activate', $event.currentTarget, 'key')"
    @keydown.space.prevent.self="emit('activate', $event.currentTarget, 'key')"
  >
    <div class="file-card__preview">
      <div class="file-card__corner file-card__corner--left">
        <KindTag v-if="!folder" :kind="entry.kind" />
      </div>
      <div class="file-card__corner file-card__corner--right">
        <!-- Menu first: the status (progress, success, selection mark) is always in the corner -->
        <button
          v-if="canMenu && !uploading"
          type="button"
          class="file-card__menu-btn"
          :aria-label="$t('FileManager.actions')"
          @click.stop="emit('menu', $event.currentTarget)"
          @keydown.stop
        >
          <BIMDataIconEllipsis size="m" fill color="granite" />
        </button>
        <!-- Fixed slot: centered at the same distance from the top and right edges -->
        <span v-if="uploading || success || (select && !folder)" class="file-card__status">
          <PieProgressSpinner
            v-if="uploading"
            class="file-card__progress"
            :progress="node.progress || 0"
          />
          <BIMDataIconSuccess v-else-if="success" size="s" fill color="success" />
          <SelectMark v-else :checked="selected" :multi="multi" :disabled="disabled" />
        </span>
      </div>

      <BIMDataIconFolder v-if="folder" size="xxl" fill color="primary" />
      <component v-else-if="polychromeIcon" :is="polychromeIcon" size="xl" />
      <BIMDataFileIcon v-else :fileName="node.file_name || node.name" :size="34" />

      <span v-if="pageLabel" class="file-card__page">
        {{ pageLabel }}
      </span>
    </div>

    <div class="file-card__body">
      <div class="file-card__name" :title="node.name">
        <HighlightText :text="node.name" :terms="terms" />
      </div>
      <button
        v-if="showPath"
        type="button"
        class="file-card__path"
        :title="$t('FileManager.showInFolder') + ' — ' + pathText"
        @click.stop="emit('reveal')"
        @keydown.stop
      >
        <BIMDataIconFolder size="xxxs" fill color="granite-light" />
        <span>{{ pathText }}</span>
      </button>
      <div class="file-card__meta">
        <span v-if="uploading">{{ $t("FileManager.uploading") }}</span>
        <span v-else-if="folder">{{ $t("FileManager.items", itemCount) }}</span>
        <span v-else :title="fullDate">{{ date }}</span>
        <span v-if="initials" class="file-card__initials" :title="authorName">
          {{ initials }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { formatDate, formatFullDate, isFolder, kindPolychromeIcon } from "../utils/fileIndex.js";
import HighlightText from "./HighlightText.vue";
import KindTag from "./KindTag.vue";
import PieProgressSpinner from "./PieProgressSpinner.vue";
import SelectMark from "./SelectMark.vue";

const props = defineProps({
  entry: { type: Object, required: true },
  terms: { type: Array, default: () => [] },
  showPath: { type: Boolean, default: false },
  select: { type: Boolean, default: false },
  multi: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  success: { type: Boolean, default: false },
  pageLabel: { type: String, default: null },
  canMenu: { type: Boolean, default: false },
  flash: { type: Boolean, default: false },
});

const emit = defineEmits(["activate", "menu", "reveal"]);

const { t, locale } = useI18n();

const node = computed(() => props.entry.node);
const folder = computed(() => isFolder(node.value));
const polychromeIcon = computed(() => kindPolychromeIcon(props.entry.kind));
const uploading = computed(() => Boolean(node.value.fileToLoad));
const clickable = computed(
  () => folder.value || (!props.disabled && !uploading.value)
);
// Displayed children only (filtered / hidden files are not counted)
const itemCount = computed(() => props.entry.children?.length ?? 0);
const date = computed(() =>
  formatDate(node.value.updated_at, locale.value, t("FileManager.justNow"))
);
const fullDate = computed(() => formatFullDate(node.value.updated_at, locale.value));
const pathText = computed(() =>
  props.entry.path.length
    ? props.entry.path.map(n => n.name).join(" / ")
    : t("FileManager.projectFiles")
);
const authorName = computed(() => {
  const user = node.value.created_by;
  return user ? `${user.firstname || ""} ${user.lastname || ""}`.trim() : "";
});
const initials = computed(() => {
  const user = node.value.created_by;
  if (!user) return "";
  return `${user.firstname?.[0] || ""}${user.lastname?.[0] || ""}`.toUpperCase();
});
</script>

<style scoped lang="scss">
.file-card {
  position: relative;
  box-sizing: border-box;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 2px solid transparent;
  border-radius: 4px;
  background-color: var(--color-white);
  box-shadow: var(--box-shadow);
  outline: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition: box-shadow 0.15s, border-color 0.15s;

  &--clickable {
    cursor: pointer;
  }

  @media (hover: hover) {
    &--clickable:hover {
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
    }
  }

  &:focus-visible {
    border-color: var(--color-primary-light, var(--color-primary));
  }

  &--selected {
    border-color: var(--color-primary);
  }

  &--disabled {
    cursor: not-allowed;
    .file-card__preview > :not(.file-card__corner),
    .file-card__body {
      opacity: 0.45;
      filter: grayscale(100%);
    }
  }

  &--flash {
    animation: fm-card-flash 1.6s ease-out;
  }

  &__preview {
    position: relative;
    height: 84px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-bottom: 1px solid var(--color-silver-light);
  }

  &__corner {
    position: absolute;
    top: 4px;
    display: flex;
    align-items: center;

    &--left {
      left: 6px;
      max-width: calc(50% - 6px);
    }

    &--right {
      right: 4px;
      min-height: 32px;
    }
  }

  // 32px box at 4px from the edges: its content is centered 20px from the
  // top and from the right
  &__status {
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__progress {
    display: flex;
    color: var(--color-primary);
  }

  // Narrow (the icon is a vertical ellipsis), close to the status slot
  &__menu-btn {
    width: 24px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: none;
    cursor: pointer;
    touch-action: manipulation;

    @media (hover: hover) {
      &:hover {
        background-color: var(--color-silver-light);
      }
    }

    // Overlaps the empty part of the status slot: dots next to the mark
    &:not(:last-child) {
      margin-right: -8px;
    }

    @media (pointer: coarse) {
      // Bigger touch target, same layout size (stays aligned with the mark)
      width: 32px;
      height: 40px;
      margin: -4px 0;

      &:not(:last-child) {
        margin-right: -10px;
      }
    }
  }

  &__page {
    position: absolute;
    right: 6px;
    bottom: 6px;
    padding: 0 4px;
    border-radius: 3px;
    font-size: 11px;
    white-space: nowrap;
    color: var(--color-white);
    background-color: var(--color-primary);
  }

  &__body {
    flex: 1;
    min-height: 0;
    padding: calc(var(--spacing-unit) / 2) calc(var(--spacing-unit) * 0.75);
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12px;
  }

  &__name {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-height: 2.6em;
    line-height: 1.3em;
    font-weight: bold;
    color: var(--color-granite-dark, var(--color-granite));
    word-break: break-word;
  }

  &__path {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 0;
    border: none;
    background: none;
    color: var(--color-granite);
    font: inherit;
    font-size: 11px;
    cursor: pointer;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    @media (hover: hover) {
      &:hover {
        color: var(--color-primary);
        text-decoration: underline;
      }
    }

    @media (pointer: coarse) {
      pointer-events: none;
    }
  }

  &__meta {
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    color: var(--color-granite-light);
    white-space: nowrap;

    > span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__initials {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    font-size: 9px;
    color: var(--color-silver-light);
    background-color: var(--color-primary);
  }
}

@keyframes fm-card-flash {
  0%,
  40% {
    box-shadow: 0 0 0 4px var(--color-secondary-light, #fff1a8);
  }
}
</style>
