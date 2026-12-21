import './styles/themes.css';
import './styles/base.css';
import { start } from './ui/app';

start();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* offline play just isn't available */ });
}
