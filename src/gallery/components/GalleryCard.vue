<script setup>
import { computed, ref, watch } from 'vue'
import { dominantTint, formatResolution } from '../utils/imageUrl'

const props = defineProps({
  item: { type: Object, required: true },
  // 由父级瀑布流统一按视口距离调度，避免几十张 4MB 原图同时抢带宽
  shouldLoad: { type: Boolean, default: false }
})

const emit = defineEmits(['open', 'loaded', 'failed'])

const loaded = ref(false)
const failed = ref(false)

watch(
  () => props.item.id,
  () => {
    loaded.value = false
    failed.value = false
  }
)

// 被队列取消加载资格后，重新获得资格时要恢复占位图
watch(
  () => props.shouldLoad,
  now => {
    if (now) {
      loaded.value = false
    }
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

function onImageLoad(event) {
  const img = event.target
  const finish = () => {
    loaded.value = true
    emit('loaded', props.item.id)
  }
  if (img && typeof img.decode === 'function') {
    img.decode().then(finish, finish)
  } else {
    finish()
  }
}

function onImageError() {
  failed.value = true
  emit('failed', props.item.id)
}
</script>

<template>
  <article
    :id="`gal-card-${item.id}`"
    class="gal-card"
    :class="{ 'is-desktop': item.device === 'desktop' }"
    :style="{ backgroundColor: dominantTint(item.dominantColor, 0.72) }"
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
        v-if="shouldLoad && !failed"
        class="gal-photo"
        :class="{ ready: loaded }"
        :src="src"
        :alt="visibleTags.join(' / ') || '壁纸'"
        loading="eager"
        decoding="async"
        referrerpolicy="no-referrer"
        @load="onImageLoad"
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
  border: none;
  box-shadow: none;
  cursor: pointer;
  isolation: isolate;
  /*
   * 圆角 + overflow:hidden 裁剪合成层大图时，Chrome 会按低分辨率硬裁边缘，
   * 出现明显锯齿。用 clip-path 走矢量抗锯齿，并常驻合成层保持边缘平滑。
   */
  clip-path: inset(0 round var(--gal-radius));
  transform: translateZ(0);
  transition: transform 0.42s var(--gal-ease);
}

.gal-card:hover {
  transform: translate3d(0, -5px, 0);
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

/*
 * base64 缩略图只有约 741 字节（几十像素），之前再叠加 blur(8px) 和放大，
 * 画面构图完全被糊成一团色块，看起来就是空白。去掉模糊与缩放，
 * 让占位至少能看出原图的明暗和主体。
 */
.gal-placeholder {
  filter: none;
  transform: none;
  opacity: 1;
}

.gal-photo {
  opacity: 0;
  transition: opacity 0.16s ease;
}

.gal-photo.ready {
  opacity: 1;
  transform: scale(1);
}

/* 触屏上缩短淡入，快速滑动停下后图片能立刻呈现 */
html.is-touch-device .gal-photo {
  transition: opacity 0.16s ease;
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
