let counter = 0;

/**
 * Unique DOM id. Module-level counter: a variable declared in
 * `<script setup>` would be reset for every component instance.
 */
export const uniqueId = prefix => `${prefix}-${++counter}`;
