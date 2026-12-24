// ---------------------------------------------------------------------
// Form inputs that plug straight into Formik.
//
// Use them inside <Formik> ... <Form> like this:
//   <TextField name="full_name" label="Full name" />
//   <SelectField name="status" label="Status" options={STATUS_OPTIONS} />
//   <TextareaField name="message" label="Message" />
//   <CheckboxField name="tyres_ok" label="Tyres look fine" />
//
// Each one reads its value and error from Formik with useField(name),
// and shows the error under the input once the field has been touched.
// ---------------------------------------------------------------------
import { useState } from "react";
import { useField } from "formik";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { SelectOption } from "@/types/options";

interface TextFieldProps {
  name: string;
  label: string;
  type?:
    | "text"
    | "email"
    | "password"
    | "tel"
    | "number"
    | "date"
    | "datetime-local"
    | "time"
    | "url";
  placeholder?: string;
  description?: string;
  disabled?: boolean;
  // Browser autofill hint, e.g. "off" or "new-password".
  autoComplete?: string;
  // Extra classes for the label, e.g. "sm:sr-only" to hide it on wide
  // screens where a column heading already says what the box is.
  labelClassName?: string;
}

export function TextField({
  name,
  label,
  type = "text",
  placeholder,
  description,
  disabled = false,
  autoComplete,
  labelClassName,
}: TextFieldProps) {
  const [field, meta] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;

  return (
    <Field data-invalid={showError}>
      <FieldLabel htmlFor={name} className={labelClassName}>
        {label}
      </FieldLabel>
      <Input
        id={name}
        type={type}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
        aria-invalid={showError}
        {...field}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      {showError && <FieldError>{meta.error}</FieldError>}
    </Field>
  );
}

interface SelectFieldProps {
  name: string;
  label: string;
  options: SelectOption[];
  disabled?: boolean;
}

// Radix does not allow <SelectItem value="">, so empty values are mapped to this.
const EMPTY_VALUE = "__empty__";
const SELECT_PLACEHOLDER = "Select an option";

export function SelectField({ name, label, options, disabled = false }: SelectFieldProps) {
  const [field, meta, helpers] = useField<string>(name);
  const [open, setOpen] = useState(false);
  const showError = meta.touched === true && meta.error !== undefined;
  const selected = options.find((option) => option.value === field.value);

  return (
    <Field data-invalid={showError}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Select
        name={name}
        disabled={disabled}
        open={open}
        onOpenChange={setOpen}
        value={selected ? selected.value || EMPTY_VALUE : ""}
        onValueChange={(value: string | null) => {
          if (value === null) return;
          void helpers.setValue(value === EMPTY_VALUE ? "" : value);
        }}
      >
        <SelectTrigger
          id={name}
          className="w-full cursor-pointer gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-invalid={showError}
          onBlur={() => {
            // Focus moving into the open list is not a real blur.
            if (!open) void helpers.setTouched(true);
          }}
        >
          <SelectValue placeholder={SELECT_PLACEHOLDER}>
            {selected?.label ?? SELECT_PLACEHOLDER}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value || EMPTY_VALUE}
              className="cursor-pointer gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showError && <FieldError>{meta.error}</FieldError>}
    </Field>
  );
}

interface TextareaFieldProps {
  name: string;
  label: string;
  placeholder?: string;
  rows?: number;
}

export function TextareaField({ name, label, placeholder, rows = 4 }: TextareaFieldProps) {
  const [field, meta] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;

  return (
    <Field data-invalid={showError}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Textarea
        id={name}
        rows={rows}
        placeholder={placeholder}
        aria-invalid={showError}
        {...field}
      />
      {showError && <FieldError>{meta.error}</FieldError>}
    </Field>
  );
}

interface CheckboxFieldProps {
  name: string;
  label: string;
  description?: string;
}

// A yes/no tick box. The Formik value is true or false.
export function CheckboxField({ name, label, description }: CheckboxFieldProps) {
  const [field, , helpers] = useField<boolean>(name);

  return (
    <Field orientation="horizontal">
      <Checkbox
        id={name}
        name={name}
        // The label names the visible box for screen readers too.
        aria-labelledby={`${name}-label`}
        checked={field.value}
        onCheckedChange={(checked) => void helpers.setValue(checked === true)}
      />
      <div className="flex flex-col gap-0.5">
        <FieldLabel id={`${name}-label`} htmlFor={name} className="font-normal">
          {label}
        </FieldLabel>
        {description && <FieldDescription>{description}</FieldDescription>}
      </div>
    </Field>
  );
}
