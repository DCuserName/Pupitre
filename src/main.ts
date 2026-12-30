// Point d'entrée : affiche l'appli dans la page.
import { mount } from 'svelte';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });
