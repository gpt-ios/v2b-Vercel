import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import i18n from './i18n'
import './assets/styles/index.css'

const app = createApp(App)
app.use(store)
app.use(router)
app.use(i18n)
document.documentElement.classList.toggle('dark', store.state.theme === 'dark')
app.mount('#app')
