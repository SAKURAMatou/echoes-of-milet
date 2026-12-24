<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="ICONS[name]" />
  </svg>
</template>

<script lang="ts">
const ICONS = {
  photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4M15.5 9.5h.01',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20a7 7 0 0 1 14 0',
  ghost:
    'M13 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM7 20a7 7 0 0 1 13 0M8 5a4 4 0 0 0 0 6M3 19a7 7 0 0 1 3-5',
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  image: 'M12 15V4M8 8l4-4 4 4M5 14v5h14v-5',
  fill: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  center: 'M12 3v18M3 12h18M8 8h8v8H8z',
  flip: 'M12 3v18M9 7 4 17h5zM15 7l5 10h-5z',
  brush: 'M14 6 6 14l-2 6 6-2 8-8M14 6l3-3 4 4-3 3M14 6l4 4',
  fine: 'M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8zM19 4v3M17.5 5.5h3M5 17v3M3.5 18.5h3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  remove: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  rotate: 'M20 11a8 8 0 1 0-2.5 6.5M20 5v6h-6',
  earlier: 'M19 12H5M11 6l-6 6 6 6',
  later: 'M5 12h14M13 6l6 6-6 6',
  recenter: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 3v3M12 18v3M3 12h3M18 12h3',
  front: 'M12 19V8M7 13l5-5 5 5M5 4h14',
  plus: 'M12 5v14M5 12h14',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  cutX: 'M4 5h16v14H4zM12 3v18',
  cutY: 'M4 5h16v14H4zM2 12h20',
  cutSlant: 'M4 5h16v14H4zM15 3 9 21',
  line: 'M4 5h16v14H4zM10 5v14M10 11h10',
  slant: 'M4 5h16v14H4zM13 5 9 19M11.5 11 20 9',
  curve: 'M4 5h16v14H4zM9 5q5 7 0 14M12 11h8',
  design: 'M4 4h16v16H4zM4 10h16M11 10v10M7 7h.01',
  download: 'M12 4v11M8 11l4 4 4-4M5 15v5h14v-5',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.5h.01',
  restart: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5',
} as const

export type WallpaperIconName = keyof typeof ICONS
</script>

<script setup lang="ts">
defineProps<{ name: WallpaperIconName }>()
</script>
