import { createI18n } from 'vue-i18n'

const messages = {
  'zh-CN': {
    app: { name: 'XiaoV2Board' },
    nav: {
      overview: '概览', workspace: '工作空间', account: '账户管理',
      dashboard: '仪表盘', plans: '套餐购买', subscription: '我的订阅',
      servers: '节点列表', traffic: '流量记录', orders: '订单管理',
      wallet: '余额充值', invite: '邀请返利', tickets: '工单系统', profile: '个人中心',
    },
    layout: {
      account: '我的账户', signOut: '退出登录', help: '帮助', notifications: '通知',
      lightTheme: '浅色模式', darkTheme: '深色模式', language: '切换语言',
    },
  },
  'en-US': {
    app: { name: 'XiaoV2Board' },
    nav: {
      overview: 'Overview', workspace: 'Workspace', account: 'Account',
      dashboard: 'Dashboard', plans: 'Plans', subscription: 'Subscription',
      servers: 'Servers', traffic: 'Traffic usage', orders: 'Orders',
      wallet: 'Wallet', invite: 'Referral', tickets: 'Support tickets', profile: 'Settings',
    },
    layout: {
      account: 'Your account', signOut: 'Sign out', help: 'Help', notifications: 'Notifications',
      lightTheme: 'Light theme', darkTheme: 'Dark theme', language: 'Switch language',
    },
  },
}

const savedLocale = localStorage.getItem('locale')
const i18n = createI18n({
  legacy: false,
  locale: messages[savedLocale] ? savedLocale : 'zh-CN',
  fallbackLocale: 'en-US',
  messages,
})
export default i18n
