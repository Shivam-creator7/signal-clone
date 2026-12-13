import { Icon } from "./Icon";
export const colors = {
  blue: ["#d7e7ff", "#2458ab"],
  violet: ["#e7e0ff", "#6244b7"],
  rose: ["#f5d7d7", "#bd0c0b"],
  orange: ["#ffe3cf", "#a74618"],
  green: ["#cfe4d0", "#087708"],
  teal: ["#c7eee9", "#116b65"],
  indigo: ["#dae2ff", "#4357ae"],
  gold: ["#ffedbe", "#946014"],
};
export function Avatar({
  name,
  color,
  size = 44,
  group = false,
  online = false,
}: {
  name: string;
  color?: string | null;
  size?: number | "row";
  group?: boolean;
  online?: boolean;
}) {
  const photo = !group && color?.startsWith("data:image/");
  const [background, ink] = colors[color as keyof typeof colors] || colors.blue;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="avatar"
      style={{
        background,
        color: ink,
        width: size === "row" ? undefined : size,
        height: size === "row" ? undefined : size,
        fontSize: size === "row" ? undefined : size * 0.45,
      }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="avatar-photo" src={color!} alt="" />
      ) : group ? (
        <Icon name="people" size={size === "row" ? 28 : size * 0.56} />
      ) : (
        initials || <Icon name="user" size={size === "row" ? 24 : size * 0.5} />
      )}
      {online && <i />}
    </span>
  );
}
export function ColorPicker({
  color,
  onChange,
}: {
  color: string;
  onChange: (c: string) => void;
}) {
  return (
    <div className="flex justify-center gap-2 my-4">
      {Object.entries(colors).map(([key, [bg, ink]]) => (
        <button
          type="button"
          key={key}
          title={key}
          aria-label={key + " avatar"}
          aria-pressed={color === key}
          onClick={() => onChange(key)}
          className="swatch"
          style={{ background: bg, color: ink }}
        >
          {key === color && <Icon name="check" size={17} />}
        </button>
      ))}
    </div>
  );
}
