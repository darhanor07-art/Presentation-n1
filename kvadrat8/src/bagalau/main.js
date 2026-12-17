import { mountBagalau } from './app.js';
const start = () => {
  document.body.style.cssText = 'margin:0;padding:0;overflow:hidden;background:#EFE8FB';
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0';
  document.body.appendChild(root);
  mountBagalau(root, { tex: window.__TEX || {}, standalone: true });
};
if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
