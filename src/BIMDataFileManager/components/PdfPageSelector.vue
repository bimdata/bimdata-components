<template>
  <div class="pdf-page-selector">
    <div class="head">
      <BIMDataButton ghost radius @click="$emit('close')">
        <BIMDataIconArrow size="xxs" />
        <span style="margin-left: 6px">
          {{ $t("BIMDataComponents.t.back") }}
        </span>
      </BIMDataButton>
      <span class="title">
        <BIMDataIconFilePdfPolychrome size="m" margin="0 6px 0 0" />
        <BIMDataTextbox :text="model.name" />
      </span>
      <BIMDataButton ghost rounded icon @click="$emit('close')">
        <BIMDataIconClose size="xxs" />
      </BIMDataButton>
    </div>
    <div class="body">
      <BIMDataResponsiveGrid
        style="width: 100%; justify-items: center;"
        itemWidth="157px"
        rowGap="6px"
        columnGap="6px"
      >
        <div
          v-for="page of pages"
          :key="page.id"
          class="pdf-page"
          :class="{ selected: isSelected(page) }"
          role="option"
          :aria-selected="String(isSelected(page))"
          tabindex="0"
          @click="toggle(page)"
          @keydown.enter.prevent="toggle(page)"
          @keydown.space.prevent="toggle(page)"
        >
          <div class="pdf-page__img">
            <SelectMark class="pdf-page__mark" :checked="isSelected(page)" :multi="multi" />
            <template v-if="page.map_file">
              <img :src="page.map_file" :alt="`page ${page.page_number}`" />
            </template>
            <template v-else>
              <BIMDataIconFilePdfPolychrome size="l" />
            </template>
          </div>
          <div class="pdf-page__num">
            {{ page.page_number }}
          </div>
        </div>
      </BIMDataResponsiveGrid>
    </div>
    <div class="foot">
      <BIMDataButton
        width="100%"
        color="primary"
        fill
        radius
        :disabled="!selected.length"
        @click="validate"
      >
        {{ buttonLabel }}
      </BIMDataButton>
    </div>
  </div>
</template>

<script>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import SelectMark from "./SelectMark.vue";

export default {
  components: { SelectMark },
  props: {
    model: {
      type: Object,
      required: true,
    },
    /** Pages already selected (page models). */
    selectedPages: {
      type: Array,
      default: () => [],
    },
    /** Several pages can be selected. */
    multi: {
      type: Boolean,
      default: false,
    },
  },
  /**
   * select: the selected page (or `null`), an array of pages if `multi`.
   */
  emits: ["select", "close"],
  setup(props, { emit }) {
    const { t } = useI18n();

    // The PDF model is the first page, its children are the next ones
    const pages = computed(() => [props.model].concat(props.model.children ?? []));
    const selected = ref([]);

    watch(
      () => props.selectedPages,
      value => (selected.value = [...(value ?? [])]),
      { immediate: true }
    );

    const isSelected = page => selected.value.some(p => p.id === page.id);

    const toggle = page => {
      if (isSelected(page)) {
        selected.value = selected.value.filter(p => p.id !== page.id);
      } else {
        selected.value = props.multi ? [...selected.value, page] : [page];
      }
    };

    const sortedSelection = computed(() =>
      [...selected.value].sort((a, b) => (a.page_number ?? 0) - (b.page_number ?? 0))
    );

    const buttonLabel = computed(() => {
      const count = selected.value.length;
      if (!count) {
        return t(props.multi ? "FileManager.selectPages" : "FileManager.selectPage");
      }
      if (count === 1) {
        return t("FileManager.pageSelected", { n: selected.value[0].page_number });
      }
      return t("FileManager.pagesSelected", count);
    });

    const validate = () =>
      emit("select", props.multi ? sortedSelection.value : sortedSelection.value[0] ?? null);

    return { pages, selected, isSelected, toggle, buttonLabel, validate };
  },
};
</script>

<style scoped lang="scss">
.pdf-page-selector {
  width: 100%;
  height: 100%;
  padding: var(--spacing-unit);
  background-color: var(--color-white);
  display: flex;
  flex-direction: column;

  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--spacing-unit);

    .title {
      max-width: calc(100% - 180px);
      display: flex;
      align-items: center;
    }
  }

  .body {
    flex-grow: 1;
    padding: var(--spacing-unit) calc(var(--spacing-unit) / 2);
    max-height: calc(100% - 2 * var(--spacing-unit) - 32px);
    overflow-y: auto;

    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-unit);

    .pdf-page {
      cursor: pointer;

      &__img {
        position: relative;
        box-sizing: border-box;
        width: 157px;
        height: 218px;
        background-color: var(--color-white);
        box-shadow: var(--box-shadow);

        display: flex;
        justify-content: center;
        align-items: center;

        img {
          width: 100%;
        }
      }

      &__num {
        padding-top: calc(var(--spacing-unit) / 2);
        text-align: center;
        font-weight: bold;
      }

      &__mark {
        position: absolute;
        top: 8px;
        right: 8px;
      }

      &:focus-visible {
        outline: none;

        .pdf-page__img {
          outline: 2px solid var(--color-primary-light, var(--color-primary));
          outline-offset: 2px;
        }
      }

      &.selected .pdf-page__img {
        border: 4px solid var(--color-primary);
      }

      &.selected .pdf-page__mark {
        top: 4px;
        right: 4px;
      }
    }
  }
}
</style>
