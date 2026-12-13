import { Icon } from "./Icon";
export function Search({
  value,
  set,
  placeholder = "Search",
  focus = false,
  prefix,
}: {
  value: string;
  set: (value: string) => void;
  placeholder?: string;
  focus?: boolean;
  prefix?: React.ReactNode;
}) {
  return (
    <div className="search">
      {prefix ?? <Icon name="search" size={18} />}
      <input
        type="search"
        autoFocus={focus}
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        maxLength={80}
        onChange={(e) => set(e.target.value)}
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => set("")}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
