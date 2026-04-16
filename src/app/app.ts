import { Component, OnInit } from '@angular/core';
import { CotBuilder } from './components/cot-builder/cot-builder';

/**
 * Root application component. Acts as a thin shell — it owns the global
 * light/dark theme state and renders the CotBuilder component inside a
 * header layout. No CoT-specific logic lives here.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CotBuilder],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  // Tracks whether dark mode is currently active; drives the toggle button
  // appearance and the CSS class on <body>.
  isDark = false;

  /**
   * On startup, checks localStorage for a previously saved theme preference
   * and applies it immediately so there is no flash of the wrong theme.
   */
  ngOnInit(): void {
    const saved = localStorage.getItem('cot-theme');
    if (saved === 'dark') {
      this.isDark = true;
      document.body.classList.add('dark-theme');
    }
  }

  /**
   * Flips the active theme between light and dark.
   * Toggles the `dark-theme` CSS class on <body> (all CSS custom property
   * overrides are scoped to `body.dark-theme` in styles.scss) and persists
   * the choice to localStorage so it survives page reloads.
   */
  toggleTheme(): void {
    this.isDark = !this.isDark;
    document.body.classList.toggle('dark-theme', this.isDark);
    localStorage.setItem('cot-theme', this.isDark ? 'dark' : 'light');
  }
}
