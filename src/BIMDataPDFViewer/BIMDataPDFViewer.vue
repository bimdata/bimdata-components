<template>
  <div class="pdf-viewer">
    <template v-if="loading">
      <BIMDataLoading />
    </template>

    <template v-else>
      <div v-if="header" class="pdf-viewer__header">
        <div class="pdf-viewer__header--left">
          <slot name="header-left"></slot>
        </div>
        <div class="pdf-viewer__header--title">
          <BIMDataTextbox :text="pdf.name" />
        </div>
        <div class="pdf-viewer__header--right">
          <slot name="header-right"></slot>
        </div>
      </div>

      <object
        v-if="pdfUrl"
        width="100%"
        height="100%"
        type="application/pdf"
        :data="pdfData"
      ></object>
    </template>
  </div>
</template>

<script>
import { computed, ref, watch } from "vue";

export default {
  props: {
    header: {
      type: Boolean,
      default: false,
    },
    pdf: {
      type: [Object, File],
    },
    page: {
      type: Number,
      default: 1,
    },
    /**
     * Display the browser PDF viewer tools (toolbar, side panel). Honored by
     * Chromium based browsers.
     */
    toolbar: {
      type: Boolean,
      default: true,
    },
  },
  setup(props) {
    const loading = ref(false);
    const pdfUrl = ref(null);

    watch(
      () => props.pdf,
      async pdf => {
        loading.value = true;
        if (pdf.file) {
          try {
            const blob = await fetch(pdf.file).then(res => res.blob());
            pdfUrl.value = URL.createObjectURL(blob);
          } catch (error) {
            console.error(
              "[BIMDataPDFViewer] Error fetching the pdf file.",
              error
            );
          }
        } else {
          pdfUrl.value = URL.createObjectURL(pdf);
        }
        loading.value = false;
      },
      { immediate: true }
    );

    // PDF open parameters, in the URL fragment
    const pdfData = computed(() => {
      const params = [];
      if (props.page > 1) params.push(`page=${props.page}`);
      if (!props.toolbar) params.push("toolbar=0", "navpanes=0");
      return params.length ? `${pdfUrl.value}#${params.join("&")}` : pdfUrl.value;
    });

    return {
      loading,
      pdfUrl,
      pdfData,
    };
  },
};
</script>

<style scoped lang="scss">
.pdf-viewer {
  width: 100%;
  height: 100%;
  background-color: var(--color-white);
  overflow: hidden;

  &__header {
    height: 42px;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 12px;

    &--title {
      width: 0;
      flex-grow: 1;
      display: flex;
      justify-content: center;
      padding: 0 var(--spacing-unit);
    }
  }

  object {
    height: 100%;
  }

  &__header ~ object {
    height: calc(100% - 42px);
  }
}
</style>
