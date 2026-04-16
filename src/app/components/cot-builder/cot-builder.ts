import { Component, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { CotEvent, CotHow, CotType } from '../../models/cot-event.model';
import { CotPoint } from '../../models/cot-point.model';
import { XmlNode } from '../../models/xml-node.model';
import { CotGeneratorService } from '../../services/cot-generator.service';
import { EventForm } from '../event-form/event-form';
import { PointForm } from '../point-form/point-form';
import { XmlNodeEditor } from '../xml-node-editor/xml-node-editor';
import { XmlPreview } from '../xml-preview/xml-preview';

/**
 * Angular cross-field validator attached to the event FormGroup.
 * Returns an error object `{ staleBeforeStart: true }` when the stale
 * datetime is not strictly after the start datetime, so the template can
 * display an appropriate error message.
 *
 * Angular validators receive the control they are attached to. Here that
 * control is the whole eventGroup, so we reach into it with `.get()`.
 *
 * @param group - The AbstractControl this validator is attached to (eventGroup).
 * @returns A ValidationErrors object if invalid, or null if valid.
 */
function staleAfterStartValidator(group: AbstractControl): ValidationErrors | null {
  const start = group.get('start')?.value;
  const stale = group.get('stale')?.value;
  if (start && stale && stale <= start) {
    return { staleBeforeStart: true };
  }
  return null;
}

/**
 * Converts the value from an `<input type="datetime-local">` element
 * (format: "YYYY-MM-DDTHH:mm") into a full ISO 8601 UTC string
 * (e.g. "2025-04-15T13:22:00.000Z") as required by the CoT spec.
 *
 * @param datetimeLocal - The raw string from the datetime-local input.
 * @returns ISO 8601 UTC string, or empty string if input is falsy.
 */
function toIso(datetimeLocal: string): string {
  if (!datetimeLocal) return '';
  return new Date(datetimeLocal).toISOString();
}

/**
 * Converts a full ISO 8601 string into the truncated "YYYY-MM-DDTHH:mm"
 * format that `<input type="datetime-local">` expects. Seconds and
 * milliseconds are intentionally dropped because the HTML input only
 * displays up to minutes.
 *
 * @param iso - Full ISO 8601 string (e.g. from CotGeneratorService.nowIso()).
 * @returns Truncated string for seeding datetime-local inputs.
 */
function toDatetimeLocal(iso: string): string {
  if (!iso) return '';
  return iso.slice(0, 16);
}

/**
 * Top-level shell component that owns all application state.
 *
 * Responsibilities:
 *  - Creates and owns the two reactive FormGroups (eventGroup, pointGroup)
 *    and the masterForm that wraps them.
 *  - Owns the detailNodes array — the list of XmlNodes that populate
 *    the CoT `<detail>` block. These live outside the reactive form because
 *    a deeply nested, dynamically sized tree does not map cleanly onto
 *    Angular's FormArray; instead, XmlNodeEditor components manage their
 *    own internal forms and emit upward.
 *  - Subscribes to masterForm.valueChanges to regenerate the XML preview
 *    on every form change.
 *  - Passes sub-FormGroups down to EventForm and PointForm via @Input, and
 *    receives updated XmlNodes back from XmlNodeEditor via (nodeChange).
 */
@Component({
  selector: 'app-cot-builder',
  standalone: true,
  imports: [ReactiveFormsModule, EventForm, PointForm, XmlNodeEditor, XmlPreview],
  templateUrl: './cot-builder.html',
  styleUrl: './cot-builder.scss',
})
export class CotBuilder implements OnInit {
  /** Wrapper group that unifies eventGroup and pointGroup for a single valueChanges stream. */
  masterForm!: FormGroup;

  /** FormGroup for the CoT <event> attributes; passed to EventFormComponent. */
  eventGroup!: FormGroup;

  /** FormGroup for the CoT <point> attributes; passed to PointFormComponent. */
  pointGroup!: FormGroup;

  /**
   * The list of XmlNodes that will be serialized as direct children of
   * the CoT `<detail>` element. Each entry corresponds to one
   * XmlNodeEditorComponent instance rendered in the template.
   */
  detailNodes: XmlNode[] = [];

  /** The most recently generated CoT XML string; bound to XmlPreview. */
  generatedXml = '';

  /**
   * Returns true only when all reactive form controls are valid AND every
   * detail node has a non-empty tag name. Used to disable the copy button
   * and show the warning banner in XmlPreview when the form is incomplete.
   */
  get isValid(): boolean {
    return this.masterForm.valid && this.detailNodes.every(n => !!n.tagName.trim());
  }

  constructor(
    private fb: FormBuilder,
    private generator: CotGeneratorService
  ) {}

  /**
   * Initializes all form groups with sensible defaults and wires up
   * reactive subscriptions. Called once by Angular after the component is
   * created (before the template renders).
   *
   * - eventGroup: all CoT <event> attributes; uses staleAfterStartValidator
   *   as a cross-field group validator.
   * - pointGroup: all CoT <point> attributes.
   * - masterForm: wraps both groups so a single valueChanges subscription
   *   covers the entire form.
   * - Subscribes to typeRoot changes to dynamically toggle required validators
   *   on the affiliation and battleDimension controls.
   * - Calls generateXml() immediately for the initial preview render.
   */
  ngOnInit(): void {
    const now = this.generator.nowIso();
    const stale = this.generator.offsetIso(2);

    this.eventGroup = this.fb.group(
      {
        uid: [crypto.randomUUID(), Validators.required],
        typeRoot: ['a', Validators.required],
        typeAffiliation: ['f', Validators.required],
        typeBattleDimension: ['G', Validators.required],
        typeFunctionCode: ['', Validators.pattern(/^[\w-]*$/)],
        time: [toDatetimeLocal(now), Validators.required],
        start: [toDatetimeLocal(now), Validators.required],
        stale: [toDatetimeLocal(stale), Validators.required],
        how: ['m-g', Validators.required],
        opex: [''],
        qos: [''],
        access: [''],
      },
      { validators: staleAfterStartValidator }
    );

    this.pointGroup = this.fb.group({
      lat: [0, [Validators.required, Validators.min(-90), Validators.max(90)]],
      lon: [0, [Validators.required, Validators.min(-180), Validators.max(180)]],
      hae: [0, Validators.required],
      ce: [0, [Validators.required, Validators.min(0)]],
      le: [0, [Validators.required, Validators.min(0)]],
    });

    this.masterForm = this.fb.group({
      event: this.eventGroup,
      point: this.pointGroup,
    });

    // When the type root changes, toggle required validators on the fields
    // that are only relevant for atom-type events.
    this.eventGroup.get('typeRoot')!.valueChanges.subscribe(root => {
      this.updateAtomValidators(root);
    });

    // Regenerate XML on every form change. No debounce needed because
    // generateXml() is pure in-memory string work with negligible cost.
    this.masterForm.valueChanges.subscribe(() => {
      this.generateXml();
    });

    // Produce an initial XML preview before the user makes any changes.
    this.generateXml();
  }

  /**
   * Dynamically enables or disables the `required` validator on the
   * typeAffiliation and typeBattleDimension controls based on whether
   * the type root is 'a' (atom).
   *
   * Per the CoT spec, affiliation and battle dimension are sub-fields of the
   * atom branch of the type tree and are meaningless for other root types.
   * `updateValueAndValidity({ emitEvent: false })` re-runs validation without
   * triggering an additional valueChanges emission.
   *
   * @param root - The newly selected type root character.
   */
  private updateAtomValidators(root: string): void {
    const aff = this.eventGroup.get('typeAffiliation')!;
    const bd = this.eventGroup.get('typeBattleDimension')!;
    if (root === 'a') {
      aff.setValidators([Validators.required]);
      bd.setValidators([Validators.required]);
    } else {
      aff.clearValidators();
      bd.clearValidators();
    }
    aff.updateValueAndValidity({ emitEvent: false });
    bd.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * Appends a new blank XmlNode to detailNodes and regenerates the XML.
   * The new entry immediately renders as an empty XmlNodeEditor in the template,
   * ready for the user to fill in a tag name and any desired attributes/children.
   */
  addDetail(): void {
    this.detailNodes = [
      ...this.detailNodes,
      { tagName: '', attributes: [], textContent: undefined, children: [] },
    ];
    this.generateXml();
  }

  /**
   * Removes the detail node at index i from the list and regenerates the XML.
   * Uses array filter (returns a new array) rather than splice so Angular's
   * change detection recognizes the reference change.
   *
   * @param i - Zero-based index of the detail node to remove.
   */
  removeDetail(i: number): void {
    this.detailNodes = this.detailNodes.filter((_, idx) => idx !== i);
    this.generateXml();
  }

  /**
   * Receives an updated XmlNode emitted by a child XmlNodeEditor (via its
   * nodeChange output) and replaces the entry at index i in detailNodes.
   * Called any time the user edits a tag name, attribute, text content, or
   * child element within a detail editor. Immediately regenerates the XML.
   *
   * @param i       - Index of the detail node that changed.
   * @param updated - The new XmlNode snapshot from the editor.
   */
  onDetailChange(i: number, updated: XmlNode): void {
    this.detailNodes = this.detailNodes.map((n, idx) => (idx === i ? updated : n));
    this.generateXml();
  }

  /**
   * Reads the current values from both form groups and the detailNodes array,
   * assembles a CotEvent model object, passes it to CotGeneratorService.generate(),
   * and stores the resulting XML string in `generatedXml` for display.
   *
   * This is the central "compile" step of the application — it runs on
   * every form change and every detail-node change.
   */
  generateXml(): void {
    const ev = this.eventGroup.value;
    const pt = this.pointGroup.value;

    const type: CotType = {
      root: ev.typeRoot,
      affiliation: ev.typeAffiliation || undefined,
      battleDimension: ev.typeBattleDimension || undefined,
      functionCode: ev.typeFunctionCode || undefined,
    };

    const point: CotPoint = {
      lat: pt.lat ?? 0,
      lon: pt.lon ?? 0,
      hae: pt.hae ?? 0,
      ce: pt.ce ?? 0,
      le: pt.le ?? 0,
    };

    const event: CotEvent = {
      version: '2.0',
      uid: ev.uid || '',
      type,
      time: toIso(ev.time),
      start: toIso(ev.start),
      stale: toIso(ev.stale),
      how: ev.how as CotHow,
      opex: ev.opex || undefined,
      qos: ev.qos || undefined,
      access: ev.access || undefined,
      point,
      detail: this.detailNodes,
    };

    this.generatedXml = this.generator.generate(event);
  }
}
