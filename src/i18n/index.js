import { createI18n } from 'vue-i18n'

const messages = {
  'zh-CN': {
    common: { refresh: '刷新', loading: '加载中…', email: '邮箱', save: '保存' },
    dashboard: {
      overview: '工作空间概览', subtitle: '快速查看您的账户状态。',
      loadError: '无法加载仪表盘数据，请检查 API 地址和登录状态。',
      balance: '账户余额', availableBalance: '可用余额', upload: '上传流量', totalUploaded: '累计上传',
      download: '下载流量', totalDownloaded: '累计下载', expiry: '订阅到期时间', currentExpiry: '当前套餐到期时间',
      usage: '订阅用量', quotaDescription: '面板返回的流量配额', usedTraffic: '已用流量',
      trafficDetails: '在流量记录中查看详情', userId: '用户 ID', plan: '套餐',
      announcements: '公告', latestUpdates: '服务最新消息', noAnnouncements: '暂无公告', announcement: '公告',
    },
    profile: {
      title: '个人设置', subtitle: '管理账户资料、密码和安全偏好。',
      loadError: '无法加载个人资料。', accountInfo: '账户资料', accountInfoHint: '以下信息来自 XiaoV2Board 账户接口。',
      noAccountInfo: '暂无账户资料。', changePassword: '修改密码', passwordHint: '请使用未在其他网站使用过的强密码。',
      currentPassword: '当前密码', newPassword: '新密码', confirmPassword: '确认新密码', updatePassword: '更新密码',
      passwordRequired: '请输入当前密码和新密码。', passwordMismatch: '两次输入的新密码不一致。',
      passwordLength: '新密码至少需要 8 个字符。', passwordSaved: '密码修改成功。', passwordError: '无法修改密码。',
      reminderPreferences: '提醒偏好', reminderHint: '管理面板支持的账户提醒。',
      expiryReminder: '订阅到期提醒', trafficReminder: '流量使用提醒',
      remindersSaved: '提醒设置已保存。', remindersError: '无法保存提醒设置。',
      activeSessions: '活跃会话', sessionsHint: '以下为账户接口返回的会话信息。',
      noSessions: '暂无会话信息。', resetSecurity: '重置安全设置',
      resetHint: '重置此账户关联的安全配置。', resetConfirm: '确定重置安全设置吗？此操作可能使现有安全验证失效。',
      resetDone: '安全设置已重置。', resetError: '无法重置安全设置。',
    },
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
    common: { refresh: 'Refresh', loading: 'Loading…', email: 'Email', save: 'Save' },
    dashboard: {
      overview: 'Workspace overview', subtitle: 'Your account at a glance.',
      loadError: 'Unable to load dashboard data. Check your API base URL and authentication.',
      balance: 'Account balance', availableBalance: 'Available balance', upload: 'Upload traffic', totalUploaded: 'Total uploaded',
      download: 'Download traffic', totalDownloaded: 'Total downloaded', expiry: 'Subscription expires', currentExpiry: 'Current plan expiry',
      usage: 'Subscription usage', quotaDescription: 'Traffic quota reported by your panel', usedTraffic: 'Used traffic',
      trafficDetails: 'Usage details in Traffic', userId: 'User ID', plan: 'Plan',
      announcements: 'Announcements', latestUpdates: 'Latest updates from the service', noAnnouncements: 'No announcements', announcement: 'Announcement',
    },
    profile: {
      title: 'Personal settings', subtitle: 'Manage your account information, password and security preferences.',
      loadError: 'Unable to load profile.', accountInfo: 'Account information', accountInfoHint: 'Information returned by your XiaoV2Board account.',
      noAccountInfo: 'No account details were returned.', changePassword: 'Change password', passwordHint: 'Use a strong password you do not use elsewhere.',
      currentPassword: 'Current password', newPassword: 'New password', confirmPassword: 'Confirm new password', updatePassword: 'Update password',
      passwordRequired: 'Enter your current and new password.', passwordMismatch: 'The new passwords do not match.',
      passwordLength: 'Use at least 8 characters for the new password.', passwordSaved: 'Password updated successfully.', passwordError: 'Unable to change password.',
      reminderPreferences: 'Reminder preferences', reminderHint: 'Control account notifications supported by your panel.',
      expiryReminder: 'Subscription expiry reminder', trafficReminder: 'Traffic usage reminder',
      remindersSaved: 'Reminder preferences saved.', remindersError: 'Unable to save reminder preferences.',
      activeSessions: 'Active sessions', sessionsHint: 'Session information provided by the account API.',
      noSessions: 'No session details available.', resetSecurity: 'Reset security settings',
      resetHint: 'Reset the security configuration associated with this account.', resetConfirm: 'Reset security settings? This may invalidate existing security verification.',
      resetDone: 'Security settings reset.', resetError: 'Unable to reset security settings.',
    },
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
