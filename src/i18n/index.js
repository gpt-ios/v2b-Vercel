import { createI18n } from 'vue-i18n'
import zhCN from './zh-CN'
import enUS from './en-US'
import { appConfig } from '@/config'

const messages = { 'zh-CN': zhCN, 'en-US': enUS }

const savedLocale = localStorage.getItem('locale')
const i18n = createI18n({
  legacy: false,
  locale: messages[savedLocale] ? savedLocale : appConfig.defaultLanguage,
  fallbackLocale: 'en-US',
  messages,
})

export default i18n
