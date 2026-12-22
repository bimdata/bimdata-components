<template>
  <div
    class="fm-row"
    :class="{
      'fm-row--active': active,
      'fm-row--selected': selected,
      'fm-row--disabled': disabled,
      'fm-row--flash': flash,
      'fm-row--clickable': clickable,
      'fm-row--two-lines': hasSubLine,
    }"
    :role="tree ? 'treeitem' : 'option'"
    :aria-selected="select ? String(selected) : undefined"
    :aria-expanded="tree && expandable ? String(expanded) : undefined"
    :aria-level="tree ? depth + 1 : undefined"
    :aria-disabled="disabled ? 'true' : undefined"
    @click="emit('activate', $event.currentTarget)"
  >
    <div class="fm-row__main">
      <template v-if="tree">
        <span
          class="fm-row__indent"
          :style="{ width: `${depth * indent}px` }"
        />
        <span
          class="fm-row__expander"
          :class="{ 'fm-row__expander--hidden': !expandable }"
          @click.stop="expandable && emit('toggle-expand')"
        >
          <BIMDataIconChevron
            size="xxs"
            :rotate="expanded ? 90 : 0"
            color="granite"
          />
        </span>
      </template>

      <span v-if="showSelectSlot" class="fm-row__select">
        <BIMDataIconSuccess v-if="success" size="xs" fill color="success" />
        <SelectMark
          v-else
          :checked="selected"
          :multi="multi"
          :disabled="disabled"
        />
      </span>

      <span class="fm-row__icon">
        <PieProgressSpinner
          v-if="uploading"
          class="fm-row__progress"
          :progress="node.progress || 0"
        />
        <template v-else-if="folder">
          <BIMDataIconFolderOpen
            v-if="tree && expanded"
            size="s"
            fill
            color="primary"
          />
          <BIMDataIconFolder v-else size="s" fill color="primary" />
        </template>
        <BIMDataFileIcon v-else :fileName="node.file_name || node.name" :size="16" />
      </span>

      <div class="fm-row__text">
        <div class="fm-row__name" :title="node.name">
          <HighlightText :text="node.name" :terms="terms" />
          <span v-if="pageLabel" class="fm-row__page">
            {{ pageLabel }}
          </span>
        </div>
        <div v-if="hasSubLine" class="fm-row__sub">
          <template v-if="compact">
            <KindTag v-if="!folder" :kind="entry.kind" small />
            <span v-if="uploading">{{ $t("FileManager.uploading") }}</span>
            <span v-else-if="folder">{{ $t("FileManager.items", itemCount) }}</span>
            <span v-else :title="fullDate">{{ date }}</span>
          </template>
          <button
            v-if="showPath"
            type="button"
            class="fm-row__path"
            :title="$t('FileManager.showInFolder') + ' — ' + pathText"
            @click.stop="emit('reveal')"
          >
            <BIMDataIconFolder size="xxxs" fill color="granite-light" />
            <HighlightText :text="pathText" :terms="terms" />
          </button>
        </div>
      </div>
    </div>

    <template v-if="!compact">
      <div class="fm-row__cell fm-row__cell--center">
        <KindTag v-if="!folder" :kind="entry.kind" />
      </div>
      <div v-if="wide && showTags" class="fm-row__cell fm-row__tags">
        <FileTags v-if="tags.length" :tags="tags" />
      </div>
      <div class="fm-row__cell fm-row__cell--center fm-row__muted" :title="fullDate">
        <template v-if="uploading">{{ $t("FileManager.uploading") }}</template>
        <template v-else>{{ date }}</template>
      </div>
      <div v-if="wide" class="fm-row__cell fm-row__cell--center fm-row__muted">
        <template v-if="folder">{{ $t("FileManager.items", itemCount) }}</template>
        <template v-else>{{ size }}</template>
      </div>
    </template>

    <div class="fm-row__cell fm-row__actions">
      <button
        v-if="canMenu"
        type="button"
        class="fm-icon-btn"
        :aria-label="$t('FileManager.actions')"
        tabindex="-1"
        @click.stop="emit('menu', $event.currentTarget)"
      >
        <BIMDataIconEllipsis size="m" fill color="granite" />
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  formatDate,
  formatFullDate,
  formatSize,
  isFolder,
} from "../utils/fileIndex.js";
import FileTags from "./FileTags.vue";
import HighlightText from "./HighlightText.vue";
import KindTag from "./KindTag.vue";
import PieProgressSpinner from "./PieProgressSpinner.vue";
import SelectMark from "./SelectMark.vue";

const props = defineProps({
  entry: { type: Object, required: true },
  layout: { type: String, default: "wide" },
  terms: { type: Array, default: () => [] },
  tree: { type: Boolean, default: false },
  depth: { type: Number, default: 0 },
  expandable: { type: Boolean, default: false },
  expanded: { type: Boolean, default: false },
  showPath: { type: Boolean, default: false },
  showTags: { type: Boolean, default: false },
  select: { type: Boolean, default: false },
  multi: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  success: { type: Boolean, default: false },
  pageLabel: { type: String, default: null },
  active: { type: Boolean, default: false },
  flash: { type: Boolean, default: false },
  canMenu: { type: Boolean, default: false },
});

const emit = defineEmits(["activate", "toggle-expand", "menu", "reveal"]);

const { t, locale } = useI18n();


const node = computed(() => props.entry.node);
const folder = computed(() => isFolder(node.value));
const uploading = computed(() => Boolean(node.value.fileToLoad));
const compact = computed(() => props.layout === "compact");
const wide = computed(() => props.layout === "wide");
const indent = computed(() => (compact.value ? 14 : 20));

const showSelectSlot = computed(
  () => !folder.value && !uploading.value && (props.select || props.success)
);
const clickable = computed(
  () => folder.value || (!props.disabled && !uploading.value)
);
const hasSubLine = computed(() => compact.value || props.showPath);

// Displayed children only (filtered / hidden files are not counted)
const itemCount = computed(() => props.entry.children?.length ?? 0);
const date = computed(() =>
  formatDate(node.value.updated_at, locale.value, t("FileManager.justNow"))
);
const fullDate = computed(() => formatFullDate(node.value.updated_at, locale.value));
const size = computed(() => formatSize(node.value.size, locale.value));

const pathText = computed(() =>
  props.entry.path.length
    ? props.entry.path.map(n => n.name).join(" / ")
    : t("FileManager.projectFiles")
);

const tags = computed(() => (Array.isArray(node.value.tags) ? node.value.tags : []));

</script>

<style scoped lang="scss">
.fm-row {
  box-sizing: border-box;
  min-height: 40px;
  padding: 0 calc(var(--spacing-unit) / 2) 0 var(--spacing-unit);
  display: grid;
  grid-template-columns: var(--fm-columns);
  align-items: center;
  column-gap: calc(var(--spacing-unit) / 2);
  border-bottom: 1px solid var(--color-silver-light);
  color: var(--color-text, var(--color-black));
  font-size: 13px;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;

  &--two-lines {
    min-height: 48px;
  }

  &--clickable {
    cursor: pointer;
  }

  &--disabled {
    cursor: not-allowed;
    .fm-row__main {
      opacity: 0.45;
    }
  }

  @media (hover: hover) {
    &--clickable:hover {
      background-color: var(--color-silver-light);
    }
  }
  &--active {
    background-color: var(--color-silver-light);
    box-shadow: inset 3px 0 0 var(--color-primary);
  }
  &--selected {
    background-color: var(--color-primary-lighter);
  }

  &--flash {
    animation: fm-row-flash 1.6s ease-out;
  }

  &__main {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: calc(var(--spacing-unit) / 2);
  }

  &__indent {
    flex-shrink: 0;
  }

  &__expander {
    flex-shrink: 0;
    width: 24px;
    height: 32px;
    margin: 0 -6px 0 -6px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 3px;
    cursor: pointer;

    &--hidden {
      visibility: hidden;
    }

    :deep(svg) {
      transition: transform 0.15s;
    }
  }

  &__select {
    flex-shrink: 0;
    width: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__icon {
    flex-shrink: 0;
    width: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__progress {
    display: flex;
    color: var(--color-primary);
  }

  &__text {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1px;
  }

  &__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }

  &__page {
    margin-left: 4px;
    padding: 0 4px;
    border-radius: 3px;
    font-size: 11px;
    white-space: nowrap;
    color: var(--color-white);
    background-color: var(--color-primary);
  }

  &__sub {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--color-granite);
    white-space: nowrap;

    > span {
      flex-shrink: 0;
    }
  }

  &__path {
    min-width: 0;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;

    :deep(.fm-highlight) {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    @media (hover: hover) {
      &:hover {
        color: var(--color-primary);
        text-decoration: underline;
      }
    }

    // On touch screens the whole row is the tap target: the path is plain
    // text there ("Show in folder" stays available in the actions menu).
    @media (pointer: coarse) {
      pointer-events: none;
    }
  }

  &__cell {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__muted {
    font-size: 12px;
    color: var(--color-granite);
  }

  &__cell--center {
    text-align: center;
  }

  &__tags {
    display: flex;
    justify-content: center;
    min-width: 0;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
  }
}

.fm-icon-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  cursor: pointer;
  touch-action: manipulation;

  @media (hover: hover) {
    &:hover {
      background-color: var(--color-silver);
    }
  }
}

@media (pointer: coarse) {
  .fm-row {
    min-height: 48px;
    &--two-lines {
      min-height: 56px;
    }
    &__expander {
      width: 36px;
      height: 44px;
      margin: 0 -8px;
    }
  }
  .fm-icon-btn {
    width: 40px;
    height: 40px;
  }
}

@keyframes fm-row-flash {
  0%,
  40% {
    background-color: var(--color-secondary-light, #fff1a8);
  }
  100% {
    background-color: transparent;
  }
}
</style>
