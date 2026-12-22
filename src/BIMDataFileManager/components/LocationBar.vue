<template>
  <div class="fm-location" :class="`fm-location--${layout}`">
    <!-- Search / filter results -->
    <template v-if="findActive">
      <div class="fm-location__title" aria-live="polite">
        <BIMDataIconSearch size="xxs" fill color="granite" />
        <span>{{ $t("FileManager.results", resultCount) }}</span>
      </div>
      <div v-if="canScope" class="fm-segmented" role="radiogroup" :aria-label="$t('FileManager.searchScope')">
        <button
          type="button"
          role="radio"
          class="fm-segmented__btn"
          :class="{ 'fm-segmented__btn--on': scope === 'project' }"
          :aria-checked="String(scope === 'project')"
          @click="emit('scope', 'project')"
        >
          {{ $t("FileManager.inProject") }}
        </button>
        <button
          type="button"
          role="radio"
          class="fm-segmented__btn"
          :class="{ 'fm-segmented__btn--on': scope === 'folder' }"
          :aria-checked="String(scope === 'folder')"
          :title="current.node.name"
          @click="emit('scope', 'folder')"
        >
          <BIMDataIconFolder size="xxxs" fill :color="scope === 'folder' ? 'white' : 'granite'" />
          <span class="fm-segmented__label">{{ current.node.name }}</span>
        </button>
      </div>
      <span class="fm-location__spacer" />
      <button type="button" class="fm-location__link" @click="emit('clear')">
        {{ $t("FileManager.clear") }}
      </button>
    </template>

    <!-- Breadcrumb -->
    <template v-else>
      <button
        type="button"
        class="fm-location__back"
        :disabled="current === root"
        :aria-label="$t('BIMDataComponents.t.back')"
        :title="$t('BIMDataComponents.t.back')"
        @click="emit('up')"
      >
        <BIMDataIconArrow size="xxs" fill color="granite" />
      </button>
      <nav class="fm-breadcrumb" :aria-label="$t('FileManager.location')">
        <ol>
          <li>
            <button
              type="button"
              class="fm-breadcrumb__item"
              :class="{ 'fm-breadcrumb__item--current': !ancestors.length }"
              :title="$t('FileManager.projectFiles')"
              :aria-current="!ancestors.length ? 'page' : undefined"
              @click="emit('navigate', root)"
            >
              <BIMDataIconHome size="xs" fill :color="ancestors.length ? 'granite' : 'primary'" />
              <span>{{ $t("FileManager.projectFiles") }}</span>
            </button>
          </li>
          <li v-if="hidden.length" class="fm-breadcrumb__more">
            <span class="fm-breadcrumb__sep">/</span>
            <button
              type="button"
              class="fm-breadcrumb__item"
              :aria-label="$t('FileManager.more')"
              @click="emit('more', $event.currentTarget, hidden)"
            >
              …
            </button>
          </li>
          <li v-for="entry of shown" :key="entry.key">
            <span class="fm-breadcrumb__sep">/</span>
            <button
              type="button"
              class="fm-breadcrumb__item"
              :class="{ 'fm-breadcrumb__item--current': entry === current }"
              :title="entry.node.name"
              :aria-current="entry === current ? 'page' : undefined"
              @click="emit('navigate', entry)"
            >
              <span>{{ entry.node.name }}</span>
            </button>
          </li>
        </ol>
      </nav>
      <span class="fm-location__spacer" />
      <span v-if="layout !== 'compact' || filtersActive" class="fm-location__count">
        {{ filtersActive ? $t("FileManager.results", resultCount) : $t("FileManager.items", resultCount) }}
      </span>
    </template>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  root: { type: Object, required: true },
  current: { type: Object, required: true },
  /** Ancestors of `current`, root excluded. */
  ancestors: { type: Array, default: () => [] },
  /** Text search active: results header with scope toggle. */
  findActive: { type: Boolean, default: false },
  /** Type / tag filters active (without search). */
  filtersActive: { type: Boolean, default: false },
  resultCount: { type: Number, default: 0 },
  scope: { type: String, default: "project" },
  canScope: { type: Boolean, default: false },
  layout: { type: String, default: "wide" },
});

const emit = defineEmits(["navigate", "up", "scope", "clear", "more"]);

const MAX_VISIBLE = { compact: 1, medium: 2, wide: 4 };

const trail = computed(() =>
  props.current === props.root ? [] : [...props.ancestors, props.current]
);
const maxVisible = computed(() => MAX_VISIBLE[props.layout] ?? 3);
const shown = computed(() => trail.value.slice(-maxVisible.value));
const hidden = computed(() =>
  trail.value.slice(0, Math.max(0, trail.value.length - maxVisible.value))
);
</script>

<style scoped lang="scss">
.fm-location {
  flex-shrink: 0;
  min-height: 40px;
  box-sizing: border-box;
  padding: 0 var(--spacing-unit);
  display: flex;
  align-items: center;
  gap: calc(var(--spacing-unit) / 2);
  font-size: 13px;

  &__title {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: bold;
    white-space: nowrap;
  }

  &__spacer {
    flex: 1;
  }

  &__count {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--color-granite);
    white-space: nowrap;
  }

  &__link {
    flex-shrink: 0;
    padding: 4px 6px;
    border: none;
    background: none;
    color: var(--color-primary);
    font: inherit;
    font-size: 12px;
    font-weight: bold;
    cursor: pointer;
    touch-action: manipulation;
  }

  &__back {
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    margin-left: -6px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    cursor: pointer;
    touch-action: manipulation;

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }

    @media (hover: hover) {
      &:not(:disabled):hover {
        background-color: var(--color-silver-light);
      }
    }
    @media (pointer: coarse) {
      width: 40px;
      height: 40px;
    }
  }
}

.fm-breadcrumb {
  min-width: 0;
  flex: 1 1 auto;

  ol {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    align-items: center;
    min-width: 0;
  }

  li {
    min-width: 0;
    display: flex;
    align-items: center;
    flex-shrink: 1;

    // The "…" menu never shrinks; the root text is truncated before the
    // current folder name
    &.fm-breadcrumb__more {
      flex-shrink: 0;
    }

    &:first-child {
      flex-shrink: 3;
    }
  }

  &__sep {
    flex-shrink: 0;
    padding: 0 2px;
    color: var(--color-granite-light);
  }

  &__item {
    min-width: 0;
    max-width: 220px;
    height: 32px;
    padding: 0 6px;
    display: flex;
    align-items: center;
    gap: 6px;
    border: none;
    border-radius: 3px;
    background: none;
    color: var(--color-granite);
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    :deep(svg) {
      flex-shrink: 0;
    }

    @media (hover: hover) {
      &:hover {
        background-color: var(--color-silver-light);
        color: var(--color-primary);
      }
    }

    &--current {
      color: var(--color-text, var(--color-black));
      font-weight: bold;
    }

    @media (pointer: coarse) {
      height: 40px;
    }
  }
}

.fm-segmented {
  min-width: 0;
  display: flex;
  border: 1px solid var(--color-silver);
  border-radius: 4px;
  overflow: hidden;

  &__btn {
    min-width: 0;
    max-width: 180px;
    height: 26px;
    padding: 0 8px;
    display: flex;
    align-items: center;
    gap: 4px;
    border: none;
    background: var(--color-white);
    color: var(--color-granite);
    font: inherit;
    font-size: 12px;
    white-space: nowrap;
    cursor: pointer;
    touch-action: manipulation;

    & + & {
      border-left: 1px solid var(--color-silver);
    }

    &--on {
      background-color: var(--color-primary);
      color: var(--color-white);
    }

    @media (pointer: coarse) {
      height: 34px;
    }
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.fm-location--compact {
  flex-wrap: wrap;
  row-gap: 4px;
  padding-top: 2px;
  padding-bottom: 2px;

  .fm-breadcrumb__item {
    max-width: 160px;
  }
}
</style>
