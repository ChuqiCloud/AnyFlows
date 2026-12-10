import DefaultTheme from 'vitepress/theme'
import HandbookIndex from './HandbookIndex.vue'
import HandbookIndexEn from './HandbookIndexEn.vue'
import { tokenize } from '../tokenize.mjs'
import './style.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app, siteData }) {
    siteData.value.themeConfig.search.options.miniSearch.options.tokenize = tokenize
    app.component('HandbookIndex', HandbookIndex)
    app.component('HandbookIndexEn', HandbookIndexEn)
  },
}
