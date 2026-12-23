// ---------------------------------------------------------------------
// Formik field to pick which app versions a notification goes to.
// Lists every version customers run (newest first) with how many
// devices are on it, as checkboxes. The picked versions are saved in
// the field as a list, e.g. ["1.2.3", "1.3.0"].
//
//   <AppVersionsField name="app_versions" platform={values.app_platform} />
// ---------------------------------------------------------------------
import { useEffect, useState } from "react";
import { useField } from "formik";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { fetchAppVersionsInUse } from "@/services/notificationsService";
import type { AppVersionInUse } from "@/types/database";
import { compareVersions } from "./notificationOptions";

interface AppVersionsFieldProps {
  name: string;
  // "ios", "android" or "" for both: only those devices are counted.
  platform: string;
}

// One line of the list: a version and its devices on the chosen platform.
interface VersionLine {
  version: string;
  deviceCount: number;
  lastSeenAt: string | null;
}

// Add up the devices per version, counting only the chosen platform.
// Versions already ticked stay in the list even if no device runs them
// any more, so they can still be unticked.
function buildVersionLines(
  rows: AppVersionInUse[],
  platform: string,
  tickedVersions: string[],
): VersionLine[] {
  const lines: VersionLine[] = [];

  function findLine(version: string): VersionLine {
    for (const line of lines) {
      if (line.version === version) {
        return line;
      }
    }
    const newLine: VersionLine = { version: version, deviceCount: 0, lastSeenAt: null };
    lines.push(newLine);
    return newLine;
  }

  for (const row of rows) {
    if (platform !== "" && row.platform !== platform) {
      continue;
    }
    const line = findLine(row.app_version);
    line.deviceCount += row.device_count;
    if (line.lastSeenAt === null || row.last_seen_at > line.lastSeenAt) {
      line.lastSeenAt = row.last_seen_at;
    }
  }

  for (const version of tickedVersions) {
    findLine(version);
  }

  // Newest version first.
  lines.sort((a, b) => compareVersions(b.version, a.version));
  return lines;
}

export function AppVersionsField({ name, platform }: AppVersionsFieldProps) {
  const [field, meta, helpers] = useField<string[]>(name);
  const showError = meta.touched === true && meta.error !== undefined;
  const tickedVersions = field.value;

  const [rows, setRows] = useState<AppVersionInUse[]>([]);
  const [loading, setLoading] = useState(true);

  // Load the versions in use once.
  useEffect(() => {
    fetchAppVersionsInUse()
      .then(setRows)
      .catch((error: unknown) => toast.error(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, []);

  function handleChange(version: string, checked: boolean) {
    if (checked) {
      void helpers.setValue([...tickedVersions, version]);
    } else {
      const remainingVersions: string[] = [];
      for (const tickedVersion of tickedVersions) {
        if (tickedVersion !== version) {
          remainingVersions.push(tickedVersion);
        }
      }
      void helpers.setValue(remainingVersions);
    }
    void helpers.setTouched(true, false);
  }

  const lines = buildVersionLines(rows, platform, tickedVersions);

  // How many devices the ticked versions reach.
  let reach = 0;
  for (const line of lines) {
    if (tickedVersions.includes(line.version)) {
      reach += line.deviceCount;
    }
  }

  let list;
  if (loading) {
    list = <p className="text-sm text-muted-foreground">Loading versions...</p>;
  } else if (lines.length === 0) {
    list = (
      <p className="text-sm text-muted-foreground">No customer app has reported its version yet.</p>
    );
  } else {
    list = (
      <div className="flex flex-col gap-2">
        {lines.map((line) => {
          const checkboxId = `${name}-${line.version}`;
          let devicesText = `${line.deviceCount} devices`;
          if (line.deviceCount === 1) {
            devicesText = "1 device";
          }
          if (line.lastSeenAt !== null) {
            devicesText += ` · last opened ${formatDateTime(line.lastSeenAt)}`;
          }

          return (
            <label
              key={line.version}
              htmlFor={checkboxId}
              className="flex items-center gap-3 rounded-2xl border p-3"
            >
              <Checkbox
                id={checkboxId}
                checked={tickedVersions.includes(line.version)}
                onCheckedChange={(checked) => handleChange(line.version, checked)}
              />
              <span className="flex flex-col gap-0.5">
                <span className="font-mono text-sm">{line.version}</span>
                <span className="text-xs text-muted-foreground">{devicesText}</span>
              </span>
            </label>
          );
        })}
      </div>
    );
  }

  let reachText = "Tick the versions that should get this message.";
  if (tickedVersions.length > 0) {
    reachText = `Goes to about ${reach} devices.`;
    if (reach === 1) {
      reachText = "Goes to 1 device.";
    }
  }

  return (
    <Field data-invalid={showError}>
      <FieldLabel>App versions</FieldLabel>
      {list}
      <FieldDescription>{reachText}</FieldDescription>
      {showError && <FieldError>{meta.error}</FieldError>}
    </Field>
  );
}
