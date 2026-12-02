import { mount } from 'svelte';
import './i18n';
import './styles.css';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });
