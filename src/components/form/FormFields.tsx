// ---------------------------------------------------------------------
// Form inputs that plug straight into Formik.
//
// Use them inside <Formik> ... <Form> like this:
//   <TextField name="full_name" label="Full name" />
//   <SelectField name="status" label="Status" options={STATUS_OPTIONS} />
//   <SearchSelectField name="time_zone" label="Time zone" options={TIME_ZONES} />
//   <TextareaField name="message" label="Message" />
//   <CheckboxField name="tyres_ok" label="Tyres look fine" />
//
// Each one reads its value and error from Formik with useField(name),
// and shows the error under the input once the field has been touched.
// ---------------------------------------------------------------------
import { useState } from "react";
import { useField } from "formik";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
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
import { HelpTip } from "@/components/shared/HelpTip";

// The label above a field, with a (?) after it when there is help text.
// The (?) sits outside the <label> so clicking it doesn't jump to the box.
function LabelWithHelp({
  name,
  label,
  help,
  className,
}: {
  name: string;
  label: string;
  help?: string;
  className?: string;
}) {
  if (help === undefined) {
    return (
      <FieldLabel htmlFor={name} className={className}>
        {label}
      </FieldLabel>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <FieldLabel htmlFor={name} className={className}>
        {label}
      </FieldLabel>
      <HelpTip topic={label} text={help} />
    </div>
  );
}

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
  // Longer explanation behind a (?) next to the label.
  help?: string;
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
  help,
  disabled = false,
  autoComplete,
  labelClassName,
}: TextFieldProps) {
  const [field, meta] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;

  return (
    <Field data-invalid={showError}>
      <LabelWithHelp name={name} label={label} help={help} className={labelClassName} />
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
  // Longer explanation behind a (?) next to the label.
  help?: string;
}

// Radix does not allow <SelectItem value="">, so empty values are mapped to this.
const EMPTY_VALUE = "__empty__";
const SELECT_PLACEHOLDER = "Select an option";

export function SelectField({ name, label, options, disabled = false, help }: SelectFieldProps) {
  const [field, meta, helpers] = useField<string>(name);
  const [open, setOpen] = useState(false);
  const showError = meta.touched === true && meta.error !== undefined;
  const selected = options.find((option) => option.value === field.value);

  return (
    <Field data-invalid={showError}>
      <LabelWithHelp name={name} label={label} help={help} />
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

// Like SelectField, for long lists (countries, time zones): type to find
// an option.
export function SearchSelectField({
  name,
  label,
  options,
  disabled = false,
  help,
}: SelectFieldProps) {
  const [field, meta, helpers] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;
  const selected = options.find((option) => option.value === field.value) ?? null;

  return (
    <Field data-invalid={showError}>
      <LabelWithHelp name={name} label={label} help={help} />
      <Combobox
        items={options}
        value={selected}
        disabled={disabled}
        onValueChange={(option: SelectOption | null) => {
          // Clearing the text keeps the saved choice.
          if (option !== null) {
            void helpers.setValue(option.value);
          }
        }}
      >
        <ComboboxInput
          id={name}
          className="w-full"
          disabled={disabled}
          aria-invalid={showError}
          onBlur={() => void helpers.setTouched(true)}
        />
        <ComboboxContent>
          <ComboboxEmpty>Nothing found</ComboboxEmpty>
          <ComboboxList>
            {(option: SelectOption) => (
              <ComboboxItem key={option.value} value={option}>
                {option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {showError && <FieldError>{meta.error}</FieldError>}
    </Field>
  );
}

interface TextareaFieldProps {
  name: string;
  label: string;
  placeholder?: string;
  rows?: number;
  // Longer explanation behind a (?) next to the label.
  help?: string;
}

export function TextareaField({ name, label, placeholder, rows = 4, help }: TextareaFieldProps) {
  const [field, meta] = useField<string>(name);
  const showError = meta.touched === true && meta.error !== undefined;

  return (
    <Field data-invalid={showError}>
      <LabelWithHelp name={name} label={label} help={help} />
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
