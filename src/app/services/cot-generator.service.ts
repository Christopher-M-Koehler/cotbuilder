import { Injectable } from '@angular/core';
import { CotEvent, CotType } from '../models/cot-event.model';
import { XmlNode } from '../models/xml-node.model';

/**
 * Stateless service responsible for all CoT XML serialization.
 * It is the single place where the in-memory CotEvent model is turned into
 * the XML string that gets displayed in the preview panel and copied to the
 * clipboard. No Angular-specific form logic lives here — only pure
 * string-manipulation functions.
 *
 * `providedIn: 'root'` means Angular creates a single shared instance for
 * the whole app (a singleton) without needing to list it in any module.
 */
@Injectable({ providedIn: 'root' })
export class CotGeneratorService {

  /**
   * Returns the current wall-clock time formatted as an ISO 8601 string
   * (e.g. "2025-04-15T13:22:00.000Z"). Used to seed the default `time`
   * and `start` field values when the form is initialized.
   */
  nowIso(): string {
    return new Date().toISOString();
  }

  /**
   * Returns a future timestamp offset from now by the given number of minutes,
   * as an ISO 8601 string. Used to seed the default `stale` time (+2 minutes).
   *
   * @param minutes - How many minutes ahead of now the returned timestamp should be.
   */
  offsetIso(minutes: number): string {
    return new Date(Date.now() + minutes * 60 * 1000).toISOString();
  }

  /**
   * Converts a structured CotType object into the hyphen-delimited type string
   * required by the CoT spec (e.g. "a-f-G-M-F-U-M").
   *
   * The CoT type field follows a tree structure. When the root is 'a' (atom),
   * the string is built as: root - affiliation - battleDimension - [functionCode segments].
   * For non-atom roots (b, r, c, x), only the root character is returned because
   * the spec's affiliation/dimension sub-fields only apply to atoms.
   *
   * @param type - Structured type data from the event form.
   * @returns Hyphen-delimited type string ready for the XML `type` attribute.
   */
  buildTypeString(type: CotType): string {
    if (type.root !== 'a') return type.root;
    const parts: string[] = ['a'];
    if (type.affiliation) parts.push(type.affiliation);
    if (type.battleDimension) parts.push(type.battleDimension);
    if (type.functionCode?.trim()) {
      // The user may enter the function code with or without leading hyphens;
      // split on '-' and filter out empty segments before joining.
      parts.push(...type.functionCode.trim().split('-').filter(Boolean));
    }
    return parts.join('-');
  }

  /**
   * Replaces the five XML special characters with their entity equivalents
   * so that user-supplied strings can be safely embedded in XML attribute
   * values and text content without breaking the document structure.
   *
   * @param s - Raw string that may contain XML-unsafe characters.
   * @returns XML-safe escaped string.
   */
  escapeXml(s: string): string {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Recursively converts an XmlNode (and all its descendants) into a
   * properly indented XML string. This is used for every element inside
   * the CoT `<detail>` block.
   *
   * Three output shapes are possible:
   *   1. Self-closing  — no text content and no children: `<tag attr="v"/>`
   *   2. Inline text   — text content but no children:    `<tag>text</tag>`
   *   3. Block         — children (and optionally text):  multi-line with
   *                      indented child elements
   *
   * @param node   - The XmlNode to serialize.
   * @param indent - Current indentation level (number of 2-space units).
   *                 Defaults to 2 so top-level detail children are indented
   *                 inside `<detail>`.
   * @returns Formatted XML string for the node and all its descendants.
   */
  serializeNode(node: XmlNode, indent = 2): string {
    const pad = '  '.repeat(indent);
    const attrs = node.attributes
      .filter(a => a.key.trim())
      .map(a => ` ${a.key}="${this.escapeXml(a.value)}"`)
      .join('');

    const hasText = !!node.textContent?.trim();
    const hasChildren = node.children.length > 0;

    if (!hasText && !hasChildren) {
      return `${pad}<${node.tagName}${attrs}/>`;
    }

    if (hasText && !hasChildren) {
      return `${pad}<${node.tagName}${attrs}>${this.escapeXml(node.textContent!)}</${node.tagName}>`;
    }

    // Block form: open tag, optional inline text, recursively serialized
    // children (each at indent + 1), then close tag.
    const childPad = '  '.repeat(indent + 1);
    const textLine = hasText ? `${childPad}${this.escapeXml(node.textContent!)}` : '';
    const childLines = node.children.map(c => this.serializeNode(c, indent + 1)).join('\n');
    const inner = [textLine, childLines].filter(Boolean).join('\n');
    return `${pad}<${node.tagName}${attrs}>\n${inner}\n${pad}</${node.tagName}>`;
  }

  /**
   * Top-level entry point. Assembles a complete, spec-compliant CoT XML
   * document string from a fully populated CotEvent object.
   *
   * Output structure:
   *   <?xml version='1.0' standalone='yes'?>
   *   <event version="2.0" uid="..." type="..." time="..." start="..."
   *          stale="..." how="..." [opex/qos/access if present]>
   *     <detail>
   *       [serialized detail child elements, if any]
   *     </detail>
   *     <point lat="..." lon="..." hae="..." ce="..." le="..."/>
   *   </event>
   *
   * Each `<event>` attribute is placed on its own indented line for
   * readability, matching common TAK tooling conventions.
   *
   * @param event - The fully populated CoT event model to serialize.
   * @returns A formatted, copy-pasteable CoT XML string.
   */
  generate(event: CotEvent): string {
    const typeStr = this.buildTypeString(event.type);

    // Only include optional event-level attributes when they have a value.
    const optAttrs = [
      event.opex ? `\n    opex="${this.escapeXml(event.opex)}"` : '',
      event.qos ? `\n    qos="${this.escapeXml(event.qos)}"` : '',
      event.access ? `\n    access="${this.escapeXml(event.access)}"` : '',
    ].join('');

    const eventOpen = [
      `<event`,
      `    version="2.0"`,
      `    uid="${this.escapeXml(event.uid)}"`,
      `    type="${this.escapeXml(typeStr)}"`,
      `    time="${event.time}"`,
      `    start="${event.start}"`,
      `    stale="${event.stale}"`,
      `    how="${event.how}"${optAttrs}>`,
    ].join('\n');

    const pointEl = `  <point lat="${event.point.lat}" lon="${event.point.lon}" hae="${event.point.hae}" ce="${event.point.ce}" le="${event.point.le}"/>`;

    // Emit an empty self-closing <detail/> if the user added no detail elements,
    // rather than omitting the element entirely — many TAK parsers expect it.
    let detailBlock = '';
    if (event.detail.length > 0) {
      const children = event.detail.map(n => this.serializeNode(n, 2)).join('\n');
      detailBlock = `  <detail>\n${children}\n  </detail>`;
    } else {
      detailBlock = '  <detail/>';
    }

    return [
      `<?xml version='1.0' standalone='yes'?>`,
      eventOpen,
      detailBlock,
      pointEl,
      `</event>`,
    ].join('\n');
  }
}
