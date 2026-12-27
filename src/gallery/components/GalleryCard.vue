<script setup>
import { computed, ref, watch } from 'vue'
import { dominantTint, formatResolution } from '../utils/imageUrl'

const props = defineProps({
  item: { type: Object, required: true }
})

const emit = defineEmits(['open'])

const loaded = ref(false)
const failed = ref(false)

watch(
  () => props.item.id,
  () => {
    loaded.value = false
    failed.value = false
  }
)

const src = computed(() => props.item.url)

const ratio = computed(() => {
  const { width, height } = props.item
  return width > 0 && height > 0 ? `${width} / ${height}` : '3 / 4'
})

const visibleTags = computed(() => (props.item.tags || []).slice(0, 3))
const resolution = computed(() =>
  formatResolution(props.item.width, props.item.height)
)

function onImageError() {
  failed.value = true
}
</script>

<template>
  <article
    class="gal-card"
    :class="{ 'is-desktop': item.device === 'desktop' }"
    :style="{ backgroundColor: dominantTint(item.dominantColor, 0.32) }"
    @click="emit('open', item)"
  >
    <div class="gal-card-media" :style="{ aspectRatio: ratio }">
      <img
        v-if="item.base64"
        class="gal-placeholder"
        :src="item.base64"
        alt=""
        aria-hidden="true"
      />
      <img
        v-if="!failed"
        class="gal-photo"
        :class="{ ready: loaded }"
        :src="src"
        :alt="visibleTags.join(' / ') || '壁纸'"
        loading="lazy"
        decoding="async"
        referrerpolicy="no-referrer"
        @load="loaded = true"
        @error="onImageError"
      />
      <div v-if="failed" class="gal-card-error">原图暂不可用</div>

      <div class="gal-card-shade" />

      <div class="gal-card-info">
        <div v-if="visibleTags.length" class="gal-tags">
          <span v-for="tag in visibleTags" :key="tag" class="gal-tag">{{ tag }}</span>
        </div>
        <div class="gal-meta">
          <span class="gal-color" :style="{ backgroundColor: item.dominantColor }" />
          <span v-if="resolution" class="gal-resolution">{{ resolution }}</span>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.gal-card {
  position: relative;
  margin-bottom: 18px;
  border-radius: var(--gal-radius);
  overflow: hidden;
  border: 1px solid var(--gal-border);
  box-shadow: var(--gal-shadow-sm);
  cursor: pointer;
  transition: transform 0.42s var(--gal-ease), box-shadow 0.42s var(--gal-ease);
}

.gal-card:hover {
  transform: translateY(-5px);
  box-shadow: var(--gal-shadow-md);
}

/* 超长竖图在列表里限制高度，避免单张图把瀑布流拉出突兀长条 */
.gal-card-media {
  position: relative;
  width: 100%;
  max-height: 520px;
  overflow: hidden;
}

.gal-placeholder,
.gal-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 35%;
}

.gal-placeholder {
  filter: blur(14px);
  transform: scale(1.16);
  opacity: 0.95;
}

.gal-photo {
  opacity: 0;
  transform: scale(1.025);
  transition: opacity 0.65s ease, transform 0.7s var(--gal-ease);
}

.gal-photo.ready {
  opacity: 1;
  transform: scale(1);
}

.gal-card:hover .gal-photo.ready {
  transform: scale(1.035);
}

.gal-card-error {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 12px;
  color: var(--gal-muted);
}

.gal-card-shade {
  position: absolute;
  inset: auto 0 0 0;
  height: 46%;
  background: linear-gradient(
    to top,
    rgba(14, 16, 24, 0.72),
    rgba(14, 16, 24, 0.18) 55%,
    transparent
  );
  opacity: 0;
  transition: opacity 0.35s ease;
}

.gal-card:hover .gal-card-shade,
html.is-touch-device .gal-card-shade {
  opacity: 1;
}

.gal-card-info {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity 0.35s ease, transform 0.35s var(--gal-ease);
}

.gal-card:hover .gal-card-info,
html.is-touch-device .gal-card-info {
  opacity: 1;
  transform: translateY(0);
}

.gal-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.gal-tag {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fff;
  font-size: 11px;
  line-height: 1.4;
}

.gal-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  color: rgba(255, 255, 255, 0.86);
  font-size: 11px;
}

.gal-color {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.75);
  flex-shrink: 0;
}

@media (max-width: 720px) {
  .gal-card-media {
    max-height: 380px;
  }
  .gal-card-info {
    left: 10px;
    right: 10px;
    bottom: 9px;
  }
  /* 电脑分类在手机端是单列横图，给卡片更舒展的留白 */
  .gal-card.is-desktop {
    margin-bottom: 20px;
    border-radius: 18px;
  }
  .gal-card.is-desktop .gal-card-shade {
    height: 38%;
  }
  .gal-card.is-desktop .gal-card-info {
    left: 14px;
    right: 14px;
    bottom: 11px;
    gap: 6px;
  }
}
</style>
