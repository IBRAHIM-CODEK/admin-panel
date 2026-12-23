// ---------------------------------------------------------------------
// Form inputs that plug straight into Formik.
//
// Use them inside <Formik> ... <Form> like this:
//   <TextField name="full_name" label="Full name" />
//   <SelectField name="status" label="Status" options={STATUS_OPTIONS} />
//   <TextareaField name="message" label="Message" />
//
// Each one reads its value and error from Formik with useField(name),
// and shows the error under the input once the field has been touched.
// ---------------------------------------------------------------------
import { useField } from "formik";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { SelectOption } from "@/types/options";

interface TextFieldProps {
  name: string;
  label: string;
  type?: "text" | "email" | "password" | "tel" | "number" | "date" | "datetime-local" | "url";
  placeholder?: string;
  description?: string;
  disabled?: boolean;
  // Browser autofill hint, e.g. "off" or "new-password".
  autoComplete?: string;
}

export function TextField({
  name,
  label,
  type = "text",
  placeholder,
  description,
  disabled = false,
  autoComplete,
}: TextFieldProps) {
  const [field, meta] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;

  return (
    <Field data-invalid={showError}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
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

export function SelectField({ name, label, options, disabled = false }: SelectFieldProps) {
  const [field, meta] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;

  return (
    <Field data-invalid={showError}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <NativeSelect
        id={name}
        className="w-full"
        disabled={disabled}
        aria-invalid={showError}
        {...field}
      >
        {options.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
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
