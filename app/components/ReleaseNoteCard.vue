<script setup>
const props = defineProps({
  note: { type: Object, required: true }
});

const badgeClass = {
  NEW: "badge-green-light",
  IMPROVEMENT: "badge-blue-light",
  FIX: "badge-orange-light",
  "ACTION REQUIRED": "badge-red-light",
  DEPRECATION: "badge-yellow-light",
  EXPERIMENTAL: "badge-turqouise-light"
};
</script>

<template>
  <li class="note">
    <div class="note-badges">
      <span v-for="tag in props.note.tags" :key="tag" class="badge" :class="badgeClass[tag] || 'badge-default'">{{
        tag
      }}</span>
      <span class="badge badge-default">{{ props.note.category }}</span>
    </div>
    <h4>{{ props.note.title }}</h4>
    <p>{{ props.note.summary }}</p>
    <details v-if="props.note.details">
      <summary>Read more</summary>
      <p class="mt-2">{{ props.note.details }}</p>
    </details>
  </li>
</template>
