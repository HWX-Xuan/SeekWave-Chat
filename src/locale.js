import en from './en.json'
import { setLocale } from '../node_modules/@changfenhuang/dsh-genui/src/client/i18n/runtime.ts'
let language = 'zh'
export function applyLanguage(choice) {
  language = choice === 'system' ? (navigator.language.startsWith('zh') ? 'zh' : 'en') : choice
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN'
  setLocale(language)
  window.Mobile?.language?.(language)
  return language
}
export function tr(text) {
  return language === 'en' && typeof text === 'string' && Object.hasOwn(en, text) ? en[text] : text
}
export const english = () => language === 'en'
applyLanguage(localStorage.uiLanguage || 'zh')
