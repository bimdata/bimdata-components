<template>
  <span
    class="fm-select-mark"
    :class="{
      'fm-select-mark--radio': !multi,
      'fm-select-mark--checked': checked,
      'fm-select-mark--disabled': disabled,
    }"
    aria-hidden="true"
  >
    <svg v-if="checked && multi" viewBox="0 0 12 12" width="10" height="10">
      <path
        d="M2 6.5 4.8 9 10 3"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </span>
</template>

<script setup>
/**
 * Purely visual checkbox / radio: the whole row or card is the hit target,
 * which gives a large, touch friendly area and avoids double toggles.
 */
defineProps({
  checked: {
    type: Boolean,
    default: false,
  },
  multi: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});
</script>

<style scoped lang="scss">
.fm-select-mark {
  flex-shrink: 0;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--color-granite-light);
  border-radius: 3px;
  color: var(--color-white);
  background-color: var(--color-white);
  transition: background-color 0.1s, border-color 0.1s;

  &--radio {
    border-radius: 50%;
  }

  &--checked {
    border-color: var(--color-primary);
    background-color: var(--color-primary);

    &.fm-select-mark--radio {
      background-color: var(--color-white);
      box-shadow: inset 0 0 0 3px var(--color-white),
        inset 0 0 0 8px var(--color-primary);
    }
  }

  &--disabled {
    opacity: 0.4;
  }
}
</style>
