import { createStore } from 'vuex'
import { appConfig } from '@/config'

export default createStore({
  state: {
    user: null,
    theme: localStorage.getItem('theme') || appConfig.defaultTheme,
    sidebarOpen: true,
  },
  getters: {
    isDark: (state) => state.theme === 'dark',
  },
  mutations: {
    SET_USER(state, user) { state.user = user },
    SET_THEME(state, theme) {
      state.theme = theme
      localStorage.setItem('theme', theme)
      document.documentElement.classList.toggle('dark', theme === 'dark')
    },
    SET_SIDEBAR(state, value) { state.sidebarOpen = value },
    CLEAR_SESSION(state) {
      state.user = null
      localStorage.removeItem('auth_data')
      localStorage.removeItem('token')
      localStorage.removeItem('userInfo')
    },
  },
  actions: {
    toggleTheme({ commit, state }) { commit('SET_THEME', state.theme === 'dark' ? 'light' : 'dark') },
    logout({ commit }) { commit('CLEAR_SESSION') },
  },
})
