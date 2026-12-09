import { createI18n } from 'vue-i18n'
import zhCN from './zh-CN'
import enUS from './en-US'
import { appConfig } from '@/config'

const messages = { 'zh-CN': zhCN, 'en-US': enUS }

const savedLocale = localStorage.getItem('locale')
const initialLocale = messages[savedLocale] ? savedLocale : appConfig.defaultLanguage
if (!messages[savedLocale]) localStorage.setItem('locale', initialLocale)

const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: 'en-US',
  messages,
})

export default i18n
