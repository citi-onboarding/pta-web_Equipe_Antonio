import type { PortalRole } from "./navigation";
import { getPreviewUser, previewProfiles } from "./preview-profile";

type PreviewProfileSelectProps = {
  role: PortalRole;
  onSelect: (role: PortalRole) => void;
};

export function PreviewProfileSelect({
  role,
  onSelect,
}: PreviewProfileSelectProps) {
  return (
    <label className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-4 py-2 text-sm sm:px-6 dark:border-zinc-800">
      <span className="font-medium">Perfil da prévia</span>
      <select
        value={role}
        onChange={(event) =>
          onSelect(getPreviewUser(event.currentTarget.value).role)
        }
        className="bg-background text-foreground rounded-md border border-zinc-300 px-2 py-1 dark:border-zinc-700"
      >
        {Object.entries(previewProfiles).map(([value, profile]) => (
          <option key={value} value={value}>
            {profile.label}
          </option>
        ))}
      </select>
    </label>
  );
}
