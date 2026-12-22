<template>
  <span
    v-if="info"
    class="resolution-badge"
    :class="`resolution-badge--${variant}`"
    :style="badgeStyle"
    :title="info.title"
    :aria-label="info.ariaLabel"
    role="img"
  >
    {{ info.tier }}
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { getResolutionInfo } from '../utils/resolution'

const props = defineProps({
  item: {
    type: Object,
    default: null
  },
  width: {
    type: [Number, String],
    default: null
  },
  height: {
    type: [Number, String],
    default: null
  },
  accentColor: {
    type: String,
    default: ''
  },
  variant: {
    type: String,
    default: 'card'
  }
})

const info = computed(() => getResolutionInfo({
  width: props.width ?? props.item?.width,
  height: props.height ?? props.item?.height
}))

const badgeStyle = computed(() => {
  const hex = props.accentColor

  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) {
    return {}
  }

  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)

  return {
    '--resolution-accent': hex
  }
})
</script>

<style scoped>
/* 极简分辨率档位：与卡片角标共用深烟熏玻璃 + 主色顶光 */
.resolution-badge {
  --resolution-accent: rgba(255, 255, 255, 0.78);
  --resolution-accent-soft: rgba(255, 255, 255, 0.34);

  position: relative;

  display: inline-flex;
  align-items: center;
  justify-content: center;

  min-height: 24px;
  padding: 0 10px;

  overflow: hidden;

  color: #fff;

  background: linear-gradient(
    145deg,
    rgba(24, 28, 36, 0.56) 0%,
    rgba(9, 11, 15, 0.44) 100%
  );

  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 8px;

  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    inset 0 -1px 0 rgba(0, 0, 0, 0.14);

  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);

  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);

  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  line-height: 1;
  font-variant-numeric: tabular-nums;

  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

.resolution-badge::before {
  content: "";

  position: absolute;

  top: 0;
  left: 18%;
  right: 18%;

  height: 1px;

  background: linear-gradient(
    90deg,
    transparent,
    var(--resolution-accent),
    transparent
  );

  opacity: 0.72;
}

/* 主图与详情页大图：略放大一档，与更大的画面相称 */
.resolution-badge--hero,
.resolution-badge--viewer,
.resolution-badge--detail {
  min-height: 28px;
  padding: 0 11px;
  font-size: 11px;
}

html.is-touch-device .resolution-badge {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;

  background: linear-gradient(
    145deg,
    rgba(18, 22, 29, 0.78) 0%,
    rgba(8, 10, 14, 0.72) 100%
  );
}

/* 查看器信息行内联变体：与日期同层级，不再是一块独立的深色标签 */
.resolution-badge--meta {
  min-height: auto;
  padding: 0;

  color: rgba(255, 255, 255, 0.55);

  background: none;
  border: none;
  border-radius: 0;
  box-shadow: none;

  backdrop-filter: none;
  -webkit-backdrop-filter: none;

  text-shadow: none;

  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.02em;
}

.resolution-badge--meta::before {
  display: none;
}

@media (max-width: 420px) {
  .resolution-badge {
    padding: 0 7px;
    font-size: 9.5px;
  }

  .resolution-badge--meta {
    padding: 0;
    font-size: 11px;
  }
}
</style>
