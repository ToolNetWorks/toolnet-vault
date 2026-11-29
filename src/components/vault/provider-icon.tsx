interface Props {
  label: string;
  mark: string;
}

export function ProviderIcon({
  label,
  mark,
}: Props) {
  return (
    <span
      className="service-monogram"
      role="img"
      aria-label={label}
      title={label}
    >
      {mark}
    </span>
  );
}
