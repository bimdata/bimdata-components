<template>
  <span
    class="fm-kind-tag"
    :class="[`fm-kind-tag--${palette}`, { 'fm-kind-tag--small': small }]"
    :title="label"
  >
    {{ label }}
  </span>
</template>

<script setup>
import { computed } from "vue";
import { useKindLabel } from "../composables/useKindLabel.js";

const props = defineProps({
  kind: {
    type: String,
    required: true,
  },
  small: {
    type: Boolean,
    default: false,
  },
});

const PALETTES = {
  IFC: "primary",
  GLTF: "primary",
  OBJ: "primary",
  PDF: "high",
  DWG: "warning",
  DXF: "warning",
  JPEG: "success",
  PNG: "success",
  TIFF: "success",
  POINT_CLOUD: "neutral",
  PHOTOSPHERE: "neutral",
};

const kindLabel = useKindLabel();
const label = computed(() => kindLabel(props.kind));
const palette = computed(() => PALETTES[props.kind] ?? "default");
</script>

<style scoped lang="scss">
.fm-kind-tag {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 10px;
  font-weight: bold;
  line-height: 14px;
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;

  &--small {
    padding: 0 4px;
    font-size: 9px;
  }

  &--default {
    color: var(--color-granite);
    background-color: var(--color-silver-light);
  }
  &--primary {
    color: var(--color-primary);
    background-color: var(--color-primary-lighter);
  }
  &--high {
    color: var(--color-high-dark);
    background-color: var(--color-high-lighter);
  }
  &--warning {
    color: var(--color-warning-dark);
    background-color: var(--color-warning-lighter);
  }
  &--success {
    color: var(--color-success-dark);
    background-color: var(--color-success-lighter);
  }
  &--neutral {
    color: var(--color-neutral-dark);
    background-color: var(--color-neutral-lighter);
  }
}
</style>
