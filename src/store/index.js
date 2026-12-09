import { createStore } from 'vuex'
import { appConfig } from '@/config'

const savedTheme = localStorage.getItem('theme')
const initialTheme = ['light', 'dark'].includes(savedTheme) ? savedTheme : appConfig.defaultTheme
if (!['light', 'dark'].includes(savedTheme)) localStorage.setItem('theme', initialTheme)

export default createStore({
  state: {
    user: null,
    theme: initialTheme,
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
