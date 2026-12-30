import {createRoot} from 'react-dom/client'
import {MotionConfig} from 'motion/react'
import {App} from './App'
import './styles/index.css'

createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><App/></MotionConfig>)
if (import.meta.env.PROD && 'serviceWorker' in navigator && !window.frameElement) {
 window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>undefined))
}
