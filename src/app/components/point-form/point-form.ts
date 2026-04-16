import { Component, Input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

/**
 * Presentational form component for the CoT `<point>` element.
 * Renders five number inputs: lat, lon, hae, ce, and le.
 *
 * This component does not own its FormGroup — it receives it from
 * CotBuilderComponent via @Input and binds to it with [formGroup].
 * All validation rules (ranges, required) are defined on the controls
 * in CotBuilderComponent; this component only handles the template.
 */
@Component({
  selector: 'app-point-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './point-form.html',
  styleUrl: './point-form.scss',
})
export class PointForm {
  /**
   * The FormGroup containing lat, lon, hae, ce, and le controls.
   * Created and validated in CotBuilderComponent; passed in here for display.
   */
  @Input() formGroup!: FormGroup;
}
