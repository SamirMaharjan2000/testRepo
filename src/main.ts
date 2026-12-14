import './style.css';
import { mountApp } from './ui';

const root = document.getElementById('app');
if (root) {
  try {
    mountApp(root);
  } catch (err) {
    root.textContent = 'Failed to start calculator.';
    console.error(err);
  }
}
