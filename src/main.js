import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import i18n from './i18n'
import { appConfig } from './config'
import './assets/styles/index.css'

const app = createApp(App)
document.title = appConfig.siteName

function showStartupError(error) {
  console.error('[XiaoV2Board startup error]', error)
  const root = document.querySelector('#app')
  if (!root) return
  root.replaceChildren()
  const panel = document.createElement('div')
  panel.style.cssText = 'max-width:720px;margin:48px auto;padding:24px;font:14px/1.6 system-ui,sans-serif;color:#b91c1c;background:#fff;border:1px solid #fecaca;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere'
  const title = document.createElement('h1')
  title.textContent = '页面初始化失败 / Page initialization failed'
  title.style.cssText = 'font-size:18px;font-weight:600;margin:0 0 12px'
  const detail = document.createElement('pre')
  detail.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;margin:0'
  detail.textContent = error?.stack || error?.message || String(error)
  panel.append(title, detail)
  root.append(panel)
}

app.config.errorHandler = (error) => showStartupError(error)
app.use(store)
app.use(i18n)
app.use(router)

router.onError((error) => showStartupError(error))

document.documentElement.classList.toggle('dark', store.state.theme === 'dark')

router.isReady()
  .then(() => app.mount('#app'))
  .catch(showStartupError)
