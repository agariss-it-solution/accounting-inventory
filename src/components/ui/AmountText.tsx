type AmountTextProps = { value: unknown; formatted: string };

export default function AmountText({ value, formatted }: AmountTextProps) {
  return <span className={Number(value || 0) < 0 ? "text-red-600" : ""}>{formatted}</span>;
}
