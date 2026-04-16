import { Component, Input, OnInit } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

/**
 * Presentational form component for the CoT `<event>` attributes.
 * Renders all required and optional event-level fields: UID, type (with a
 * guided type-string builder), time/start/stale datetime pickers, how, and
 * the optional opex/qos/access fields in a collapsible section.
 *
 * Like PointForm, this component does not own its FormGroup — it receives
 * it from CotBuilderComponent. Validator logic (including the dynamic
 * required validators on affiliation/battleDimension) lives in the parent.
 */
@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './event-form.html',
  styleUrl: './event-form.scss',
})
export class EventForm implements OnInit {
  /**
   * The FormGroup containing all event attribute controls.
   * Created and managed by CotBuilderComponent; passed in here for display.
   */
  @Input() formGroup!: FormGroup;

  // ── Dropdown option lists ─────────────────────────────────────────────
  // These are used by the template to populate <select> elements. The value
  // fields match the literal characters defined in the CoT spec.

  /** Root (first character) options for the CoT type string. */
  readonly rootOptions = [
    { value: 'a', label: 'a — Atom' },
    { value: 'b', label: 'b — Bit' },
    { value: 'r', label: 'r — Reservation' },
    { value: 'c', label: 'c — Capability' },
    { value: 'x', label: 'x — Other' },
  ];

  /**
   * Affiliation codes used when typeRoot === 'a'.
   * Maps to MIL-STD-2525B affiliation symbols.
   */
  readonly affiliationOptions = [
    { value: 'p', label: 'p — Pending' },
    { value: 'u', label: 'u — Unknown' },
    { value: 'a', label: 'a — Assumed Friend' },
    { value: 'f', label: 'f — Friend' },
    { value: 'n', label: 'n — Neutral' },
    { value: 's', label: 's — Suspect' },
    { value: 'h', label: 'h — Hostile' },
    { value: 'j', label: 'j — Joker' },
    { value: 'k', label: 'k — Faker' },
    { value: 'o', label: 'o — None Specified' },
    { value: 'x', label: 'x — Other' },
  ];

  /**
   * Battle dimension codes used when typeRoot === 'a'.
   * Maps to MIL-STD-2525B battle dimensions.
   */
  readonly battleDimOptions = [
    { value: 'P', label: 'P — Space' },
    { value: 'A', label: 'A — Air' },
    { value: 'G', label: 'G — Ground' },
    { value: 'S', label: 'S — Sea Surface' },
    { value: 'U', label: 'U — Subsurface' },
    { value: 'X', label: 'X — Other' },
  ];

  /**
   * `how` field options. The pattern is `\w-\w` per the CoT spec.
   * The first character indicates machine (m) or human (h); the second
   * indicates the method (g=GPS, s=simulated, e=estimated, etc.).
   */
  readonly howOptions = [
    { value: 'm-g', label: 'm-g — Machine / GPS' },
    { value: 'm-s', label: 'm-s — Machine / Simulated' },
    { value: 'm-f', label: 'm-f — Machine / Fused' },
    { value: 'm-c', label: 'm-c — Machine / Calculated' },
    { value: 'm-i', label: 'm-i — Machine / Inferred' },
    { value: 'h-e', label: 'h-e — Human / Estimated' },
    { value: 'h-g', label: 'h-g — Human / GPS' },
    { value: 'h-c', label: 'h-c — Human / Calculated' },
  ];

  /**
   * Returns true when the currently selected type root is 'a' (atom).
   * The template uses this to conditionally show the affiliation,
   * battle-dimension, and function-code sub-fields, which only apply
   * to atom-type events per the CoT spec.
   */
  get isAtom(): boolean {
    return this.formGroup.get('typeRoot')?.value === 'a';
  }

  // The parent (CotBuilderComponent) fully initializes the FormGroup before
  // passing it in, so no setup is required here.
  ngOnInit(): void {}
}
