import { mount } from 'svelte';
import '@fontsource-variable/hanken-grotesk/wght.css';
import './app.css';
import './lib/look.svelte.js';
import App from './App.svelte';

export default mount(App, { target: document.getElementById('app') });
