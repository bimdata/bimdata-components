<template>
  <span class="fm-highlight"
    ><template v-for="(segment, i) of segments" :key="i"
      ><mark v-if="segment.match">{{ segment.text }}</mark
      ><template v-else>{{ segment.text }}</template></template
    ></span
  >
</template>

<script setup>
import { computed } from "vue";
import { highlightSegments } from "../utils/fileIndex.js";

const props = defineProps({
  text: {
    type: String,
    default: "",
  },
  terms: {
    type: Array,
    default: () => [],
  },
});

const segments = computed(() => highlightSegments(props.text, props.terms));
</script>

<style scoped>
mark {
  color: inherit;
  background-color: var(--color-secondary-light, #fff1a8);
  border-radius: 2px;
}
</style>
