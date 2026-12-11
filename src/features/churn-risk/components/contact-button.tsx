import { Icon } from "@/shared/ui/icon";

/** Rounded checkbox that records that the seller already talked to the customer. */
export function ContactButton({
  role,
  busy,
  checked = false,
  disabled = false,
  onClick,
}: {
  role: "MANAGER" | "SELLER";
  busy: boolean;
  checked?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const label = role === "MANAGER" ? "Vendedor já falou" : "Já falei";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-busy={busy || undefined}
      aria-disabled={disabled || busy || undefined}
      onClick={disabled || busy ? undefined : onClick}
      title={
        checked
          ? "Desmarcar vale só nesta tela (o portal ainda não registra a remoção)"
          : undefined
      }
      className="risk-contact-check"
    >
      <span aria-hidden="true" className="risk-contact-box">
        {checked ? <Icon name="check" size={14} /> : null}
      </span>
      <span className="font-display text-ink text-sm font-bold">{label}</span>
    </button>
  );
}
