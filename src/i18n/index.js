import { createI18n } from 'vue-i18n'

const messages = {
  'zh-CN': {
    app: { name: 'XiaoV2Board' },
    nav: { dashboard: '仪表盘', plans: '套餐', subscription: '我的订阅', servers: '节点列表', traffic: '流量记录', orders: '订单管理', wallet: '余额充值', invite: '邀请返利', tickets: '工单', profile: '个人中心' },
  },
  'en-US': {
    app: { name: 'XiaoV2Board' },
    nav: { dashboard: 'Dashboard', plans: 'Plans', subscription: 'Subscription', servers: 'Servers', traffic: 'Traffic', orders: 'Orders', wallet: 'Wallet', invite: 'Referral', tickets: 'Tickets', profile: 'Profile' },
  },
}

const i18n = createI18n({
  legacy: false,
  locale: localStorage.getItem('locale') || 'zh-CN',
  fallbackLocale: 'en-US',
  messages,
})
export default i18n
