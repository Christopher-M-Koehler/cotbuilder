import {
  Component,
  EventEmitter,
  forwardRef,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { XmlNode } from '../../models/xml-node.model';

/**
 * Recursive component that renders a single XML element node and all of its
 * descendants. Each instance manages its own internal reactive form for the
 * node's tagName, textContent, and attribute list. Child nodes are rendered
 * by spawning additional <app-xml-node-editor> instances inside the template.
 *
 * Data flows upward: any change to this node's form or children causes the
 * component to emit a new XmlNode via (nodeChange), which the parent
 * (CotBuilder for depth-0, or another XmlNodeEditor for deeper levels)
 * stores and passes back down as updated @Input — keeping the source of
 * truth at the top level.
 *
 * The `forwardRef(() => XmlNodeEditor)` in the imports array is required
 * because a class cannot reference itself in its own decorator before
 * it has been fully defined.
 */
@Component({
  selector: 'app-xml-node-editor',
  standalone: true,
  imports: [ReactiveFormsModule, forwardRef(() => XmlNodeEditor)],
  templateUrl: './xml-node-editor.html',
  styleUrl: './xml-node-editor.scss',
})
export class XmlNodeEditor implements OnInit {
  /** The XmlNode this instance is responsible for editing. */
  @Input() node!: XmlNode;

  /**
   * Nesting depth of this node in the tree (0 = direct child of <detail>,
   * 1 = grandchild, etc.). Used purely for visual color-coding via CSS classes;
   * capped at 2 since deeper levels reuse the same style.
   */
  @Input() depth = 0;

  /**
   * Emits the updated XmlNode whenever any field or child changes.
   * The parent listens to this and stores the new state, which closes
   * the data flow loop.
   */
  @Output() nodeChange = new EventEmitter<XmlNode>();

  /** Emits (with no payload) when the user clicks the Remove button. */
  @Output() remove = new EventEmitter<void>();

  /** Internal reactive form for this node's tagName, textContent, and attributes. */
  form!: FormGroup;

  /**
   * Local copy of this node's child XmlNodes. Held as component state
   * (rather than in the FormGroup) because child nodes are themselves
   * managed by nested XmlNodeEditor instances — there is no flat FormArray
   * that could represent an arbitrarily deep tree cleanly.
   */
  children: XmlNode[] = [];

  /**
   * Typed accessor for the attributes FormArray inside the form group.
   * Avoids repetitive casting in methods that add/remove attribute rows.
   */
  get attributes(): FormArray {
    return this.form.get('attributes') as FormArray;
  }

  /**
   * Returns the CSS class string for the depth-based left-border color.
   * Depth is capped at 2 so nodes deeper than grandchildren share the
   * same orange style rather than requiring unlimited CSS classes.
   */
  get depthClass(): string {
    const d = Math.min(this.depth, 2);
    return `depth-${d}`;
  }

  constructor(private fb: FormBuilder) {}

  /**
   * Bootstraps this component's internal state from the node input.
   * Called once by Angular after the first @Input values are set.
   *
   * - Builds the reactive form with tagName, textContent, and an attributes
   *   FormArray pre-populated from the existing node attributes.
   * - Shallow-copies the node's children array into local state.
   * - Subscribes to form.valueChanges so any field edit immediately emits
   *   an updated node upward to the parent.
   */
  ngOnInit(): void {
    this.form = this.fb.group({
      tagName: [
        this.node.tagName,
        // tagName must be a valid XML element name: starts with letter or
        // underscore, followed by word chars, dots, or hyphens.
        [Validators.required, Validators.pattern(/^[a-zA-Z_][\w.-]*$/)],
      ],
      textContent: [this.node.textContent ?? ''],
      attributes: this.fb.array(
        this.node.attributes.map(a =>
          this.fb.group({ key: [a.key], value: [a.value] })
        )
      ),
    });

    this.children = this.node.children.map(c => ({ ...c, children: [...c.children] }));

    // Any form change should propagate a fresh XmlNode snapshot upward.
    this.form.valueChanges.subscribe(() => this.emit());
  }

  /**
   * Appends a new blank attribute row (an empty key/value FormGroup) to the
   * attributes FormArray. The template renders each FormArray entry as an
   * inline key="value" row with its own remove button.
   */
  addAttribute(): void {
    this.attributes.push(this.fb.group({ key: [''], value: [''] }));
  }

  /**
   * Removes the attribute row at the given index from the FormArray.
   * Angular's reactive forms handle re-indexing automatically.
   *
   * @param i - Zero-based index of the attribute row to remove.
   */
  removeAttribute(i: number): void {
    this.attributes.removeAt(i);
  }

  /**
   * Appends a blank child XmlNode to the local children array and emits,
   * causing a new nested XmlNodeEditor to appear in the template at depth+1.
   */
  addChild(): void {
    this.children = [
      ...this.children,
      { tagName: '', attributes: [], textContent: undefined, children: [] },
    ];
    this.emit();
  }

  /**
   * Removes the child node at the given index and emits the updated state.
   * Uses array filtering (rather than splice) to maintain immutability and
   * ensure Angular's change detection picks up the new reference.
   *
   * @param i - Zero-based index of the child node to remove.
   */
  removeChild(i: number): void {
    this.children = this.children.filter((_, idx) => idx !== i);
    this.emit();
  }

  /**
   * Receives an updated XmlNode emitted by a nested child XmlNodeEditor
   * and replaces the entry at index i in the local children array, then
   * re-emits this node upward with the updated subtree.
   * Called via Angular's `(nodeChange)="onChildChange(i, $event)"` binding
   * on each nested <app-xml-node-editor> in the template.
   *
   * @param i       - Index of the child that changed.
   * @param updated - The new XmlNode snapshot from the child editor.
   */
  onChildChange(i: number, updated: XmlNode): void {
    this.children = this.children.map((c, idx) => (idx === i ? updated : c));
    this.emit();
  }

  /**
   * Builds the current node snapshot and emits it via nodeChange.
   * Called by the form valueChanges subscription and by any method that
   * mutates the children array.
   */
  private emit(): void {
    this.nodeChange.emit(this.buildNode());
  }

  /**
   * Constructs and returns an XmlNode object representing the current state
   * of this editor instance.
   *
   * - Attributes with an empty key are filtered out (partial/blank rows
   *   are ignored during serialization).
   * - textContent is trimmed; empty string becomes undefined so the
   *   serializer can correctly decide between self-closing and inline-text forms.
   * - Children are spread into a new array to avoid reference aliasing.
   */
  private buildNode(): XmlNode {
    const v = this.form.value;
    return {
      tagName: v.tagName ?? '',
      attributes: (v.attributes ?? []).filter((a: { key: string; value: string }) => a.key.trim()),
      textContent: v.textContent?.trim() || undefined,
      children: [...this.children],
    };
  }

  /**
   * Returns the FormGroup at index i inside the attributes FormArray.
   * Used in the template via `[formGroup]="attrGroup(i)"` so that each
   * attribute row can bind its key/value inputs to their own sub-group.
   *
   * @param i - Zero-based index of the attribute row.
   */
  attrGroup(i: number): FormGroup {
    return this.attributes.at(i) as FormGroup;
  }
}
