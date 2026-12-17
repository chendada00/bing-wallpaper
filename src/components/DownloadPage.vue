<template>
  <section class="download-page" aria-label="下载中心">
    <header class="dl-page-head">
      <span class="dl-eyebrow">DOWNLOAD CENTER</span>
      <h1>下载中心</h1>
      <p>把喜欢的风景带走：单张收藏、批量打包，或安装壁纸助手自动换桌面。</p>
    </header>

    <div class="dl-cards">
      <button
        type="button"
        class="dl-card dl-card-bulk"
        @click="emit('open-bulk')"
      >
        <span class="dl-card-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3.5" y="4" width="17" height="16" rx="3" />
            <path d="M8 8h8M8 12h8M8 16h4" />
            <path d="M16.5 14.5 20 18l-3.5 3.5" />
          </svg>
        </span>
        <span class="dl-card-copy">
          <strong>批量打包下载</strong>
          <span>自选日期范围，把每日壁纸整理成 ZIP；支持普通壁纸与 AI 视界长图。</span>
          <span class="dl-card-action">选择日期并开始 <span aria-hidden="true">↗</span></span>
        </span>
      </button>

      <button
        type="button"
        class="dl-card dl-card-helper"
        @click="emit('open-guide')"
      >
        <span class="dl-card-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3.5" y="4" width="17" height="12" rx="2.5" />
            <path d="M8 20h8M12 16v4" />
            <path d="m10 8 2 2 2-2" />
          </svg>
        </span>
        <span class="dl-card-copy">
          <strong>壁纸助手 / 应用</strong>
          <span>下载桌面插件或最新版应用，定期自动更新壁纸，也能把今天设成桌面。</span>
          <span class="dl-card-action">查看安装方式 <span aria-hidden="true">↗</span></span>
        </span>
      </button>

      <button
        type="button"
        class="dl-card dl-card-single"
        @click="emit('navigate', 'home')"
      >
        <span class="dl-card-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3.8v11m0 0 4-4m-4 4-4-4" />
            <path d="M4.5 17.5v2a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-2" />
          </svg>
        </span>
        <span class="dl-card-copy">
          <strong>单张壁纸</strong>
          <span>在首页点开任意一张壁纸，进入大图后即可下载预览图或高清原图。</span>
          <span class="dl-card-action">回到首页挑一张 <span aria-hidden="true">↗</span></span>
        </span>
      </button>
    </div>

    <aside class="dl-note">
      <span class="dl-note-mark" aria-hidden="true">i</span>
      <p>
        下载的图片仅用于个人壁纸收藏。壁纸版权归原作者及相应权利方所有。
      </p>
    </aside>
  </section>
</template>

<script setup>
const emit = defineEmits(['open-bulk', 'open-guide', 'navigate'])
</script>

<style scoped>
.download-page {
  padding: 8px 0 26px;
}

.dl-page-head {
  padding: 8px 0 24px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.dl-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #6e8fb5;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.8px;
}

.dl-eyebrow::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7bb8e8, #a78bfa);
}

.dl-page-head h1 {
  margin: 10px 0 0;
  font-size: clamp(26px, 3.2vw, 38px);
  font-weight: 750;
  letter-spacing: -1px;
}

.dl-page-head p {
  margin: 8px 0 0;
  color: #6f7278;
  font-size: 13px;
  line-height: 1.6;
}

.dl-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 22px;
}

.dl-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;

  box-sizing: border-box;
  min-height: 164px;
  padding: 22px;

  border: 1px solid rgba(0, 0, 0, 0.075);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.7);

  color: #2d2f33;
  font: inherit;
  text-align: left;
  cursor: pointer;

  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;
}

.dl-card:hover {
  transform: translateY(-2px);
  border-color: rgba(120, 155, 205, 0.42);
  background: rgba(255, 255, 255, 0.93);
  box-shadow: 0 12px 30px rgba(60, 90, 130, 0.09);
}

.dl-card:active {
  transform: translateY(0);
}

.dl-card-single {
  grid-column: 1 / -1;
  min-height: 130px;
}

.dl-card-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;

  border-radius: 13px;
  background: rgba(94, 145, 201, 0.13);
  color: #4d7fb0;
}

.dl-card-icon svg {
  width: 24px;
  height: 24px;
}

.dl-card-helper .dl-card-icon {
  background: rgba(149, 136, 223, 0.13);
  color: #7565b0;
}

.dl-card-single .dl-card-icon {
  background: rgba(90, 169, 146, 0.13);
  color: #438a72;
}

.dl-card-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.dl-card-copy strong {
  font-size: 17px;
  font-weight: 750;
}

.dl-card-copy > span:nth-child(2) {
  margin-top: 7px;
  color: #6e7177;
  font-size: 12px;
  line-height: 1.6;
}

.dl-card-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: auto;
  padding-top: 14px;
  color: #5479a5;
  font-size: 11px;
  font-weight: 700;
}

.dl-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 18px;
  padding: 14px 16px;

  border: 1px solid rgba(60, 70, 90, 0.14);
  border-radius: 12px;
  background: rgba(110, 130, 165, 0.09);
}

.dl-note-mark {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  border: 1px solid rgba(70, 105, 165, 0.32);
  border-radius: 50%;
  background: rgba(90, 125, 190, 0.16);
  color: #3f6299;
  font-size: 12px;
  font-weight: 700;
}

.dl-note p {
  margin: 0;
  color: #4a5060;
  font-size: 13px;
  line-height: 1.65;
}

html[data-theme="dark"] .dl-page-head {
  border-bottom-color: rgba(255, 255, 255, 0.09);
}

html[data-theme="dark"] .dl-page-head h1 {
  color: #f1f1f1;
}

html[data-theme="dark"] .dl-page-head p,
html[data-theme="dark"] .dl-card-copy > span:nth-child(2) {
  color: #a6a8ae;
}

html[data-theme="dark"] .dl-note p {
  color: #c8ccd6;
}

html[data-theme="dark"] .dl-card {
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(32, 32, 35, 0.76);
  color: #ededed;
}

html[data-theme="dark"] .dl-card:hover {
  border-color: rgba(147, 182, 230, 0.4);
  background: rgba(42, 42, 46, 0.9);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
}

html[data-theme="dark"] .dl-card-copy strong {
  color: #f2f2f2;
}

html[data-theme="dark"] .dl-card-icon {
  background: rgba(134, 188, 240, 0.14);
  color: #a8d0f2;
}

html[data-theme="dark"] .dl-card-helper .dl-card-icon {
  background: rgba(178, 158, 245, 0.14);
  color: #c7b5ff;
}

html[data-theme="dark"] .dl-card-single .dl-card-icon {
  background: rgba(126, 205, 180, 0.14);
  color: #9ddcc6;
}

html[data-theme="dark"] .dl-card-action {
  color: #a9cbf0;
}

html[data-theme="dark"] .dl-note {
  border-color: rgba(147, 182, 230, 0.24);
  background: rgba(120, 155, 215, 0.1);
}

html[data-theme="dark"] .dl-note-mark {
  border-color: rgba(147, 182, 230, 0.4);
  background: rgba(134, 188, 240, 0.16);
  color: #a8d0f2;
}

@media (max-width: 700px) {
  .download-page {
    padding-top: 4px;
  }

  .dl-page-head {
    padding-bottom: 16px;
  }

  .dl-page-head h1 {
    font-size: 25px;
  }

  .dl-page-head p {
    font-size: 11px;
  }

  .dl-cards {
    grid-template-columns: 1fr;
    gap: 10px;
    margin-top: 16px;
  }

  .dl-card {
    min-height: 130px;
    padding: 16px;
    gap: 12px;
  }

  .dl-card-single {
    grid-column: auto;
    min-height: 116px;
  }

  .dl-card-icon {
    width: 38px;
    height: 38px;
    flex-basis: 38px;
    border-radius: 11px;
  }

  .dl-card-icon svg {
    width: 20px;
    height: 20px;
  }

  .dl-card-copy strong {
    font-size: 15px;
  }

  .dl-card-copy > span:nth-child(2) {
    margin-top: 5px;
    font-size: 11px;
  }

  .dl-card-action {
    padding-top: 10px;
    font-size: 10px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dl-card {
    transition: none;
  }

  .dl-card:hover {
    transform: none;
  }
}
</style>
