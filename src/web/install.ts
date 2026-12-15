// Runs before the app: gives it the browser's version of the link to the computer.
import { createWebApi } from './webApi'

window.aaWeb = true
window.aa = createWebApi()
