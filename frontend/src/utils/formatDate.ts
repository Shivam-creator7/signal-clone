export function clock(stamp: string) {
  return new Date(stamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}
export function day(stamp: string) {
  const date = new Date(stamp);
  const today = new Date();
  if (today.toDateString() === date.toDateString()) return "Today";
  today.setDate(today.getDate() - 1);
  if (today.toDateString() === date.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: today.getFullYear() === date.getFullYear() ? undefined : "numeric",
  });
}
export function relativeDate(stamp: string) {
  const minutes = Math.floor((Date.now() - Date.parse(stamp)) / 60000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return minutes + "m";
  if (minutes < 10080 && day(stamp) !== "Today")
    return new Date(stamp).toLocaleDateString([], { weekday: "short" });
  return shortDate(stamp);
}
export function shortDate(stamp: string) {
  return day(stamp) === "Today" ? clock(stamp) : day(stamp);
}
