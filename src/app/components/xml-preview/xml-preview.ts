import { Component, Input } from '@angular/core';

/**
 * Presentational component that displays the generated CoT XML string in a
 * dark-themed code block and provides a one-click copy-to-clipboard button.
 * It has no logic of its own — it receives the XML string from CotBuilder
 * and reflects it directly in the template.
 */
@Component({
  selector: 'app-xml-preview',
  standalone: true,
  imports: [],
  templateUrl: './xml-preview.html',
  styleUrl: './xml-preview.scss',
})
export class XmlPreview {
  /** The formatted CoT XML string to display. Passed in by CotBuilder. */
  @Input() xml = '';

  /**
   * Whether the parent form is currently valid. When false, a warning banner
   * is shown above the XML to indicate the output may be incomplete.
   */
  @Input() isValid = true;

  // Drives the "Copied!" visual feedback state on the copy button.
  copied = false;

  /**
   * Writes the current XML string to the system clipboard using the
   * browser's Clipboard API. On success, briefly sets `copied = true` so
   * the template can show "Copied!" feedback, then resets to false after
   * 2 seconds.
   */
  copyToClipboard(): void {
    navigator.clipboard.writeText(this.xml).then(() => {
      this.copied = true;
      setTimeout(() => (this.copied = false), 2000);
    });
  }
}
