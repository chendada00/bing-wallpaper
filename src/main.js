import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import './style/motion.css'
import './style/liquid-glass.css'

// 主题：默认跟随系统，可在「跟随系统 / 深色 / 浅色」之间手动切换
import { useTheme } from './composables/useTheme'

useTheme()

createApp(App).mount('#app')
