const paths = {
  reply: "M10 5 3 12l7 7v-5c6 0 9 2 11 5 0-8-5-10-11-10Z",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  timer: "M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 2h6m-3 9v4",
  menu: "M4 6h16M4 12h16M4 18h16",
  video:
    "M5 5h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Zm11 5 5-3.5a.7.7 0 0 1 1 .6v9.8a.7.7 0 0 1-1 .6L16 14",
  call: "M7 3c-1-1-2-.6-3 .4-1.7 1.7-2.3 3.6-1 6.5A23 23 0 0 0 14 21c2.8 1.2 4.8.7 6.5-1 .9-1 1.3-2.1.3-3l-3.7-3.1q-1.2-.9-2.3 0l-1.7 1.4a16 16 0 0 1-4.5-4.5L10 9q.9-1.2-.1-2.4Z",
  stories:
    "M11 3h7q3 0 3 3v12q0 3-3 3h-7q-3 0-3-3V6q0-3 3-3Zm-6.5 3q-2.5.7-1.8 3.4l2 7.3",
  dots: "M5.5 12h.01M12 12h.01M18.5 12h.01",
  smile:
    "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM8 9v1m8-1v1m-8.5 4.5q4.5 6 9 0",
  microphone:
    "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Zm-4 5v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6",
  contact:
    "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Zm-7-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-9 10c1-6 11-6 12 0",
  unknown:
    "M13 19H3v-1c0-5 10-5 10-1Zm-2-11a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm4-1c0-4 6-4 6 0 0 2.4-3 2.6-3 5m0 3h.01",
  expand: "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5",
  restore: "M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5",
  chats:
    "M20.8 11.5a8.9 8.9 0 0 1-9.2 8.6 10 10 0 0 1-4-.84L3 21l1.4-4.73A8.4 8.4 0 0 1 2.5 11.5c0-4.8 4.1-8.6 9.1-8.6s9.2 3.8 9.2 8.6Z",
  people:
    "M14 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4a3.8 3.8 0 0 1 0 7.3M17 14a5 5 0 0 1 5 5v1",
  user: "M16.5 8a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM4 21v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1",
  settings:
    "m10 2-.7 2.5-2 .98-2.6-.6-2.1 3.7 1.9 2v2.85l-1.9 2 2.1 3.7 2.6-.6 2 .98L10 22h4l.7-2.49 2-.98 2.6.6 2.1-3.7-1.9-2v-2.85l1.9-2-2.1-3.7-2.6.6-2-.98L14 2Zm5.4 10a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0",
  search: "M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5",
  compose:
    "M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M18.4 2.6a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z",
  plus: "M12 5v14M5 12h14",
  close: "m6 6 12 12M6 18 18 6",
  back: "M21 12H4m7-7-7 7 7 7",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  next: "m9 5 7 7-7 7",
  down: "M12 4v16m-7-7 7 7 7-7",
  send: "M4 4.5 21 12 4 19.5 6 12Zm2 7.5h14",
  check: "m5 12 4 4L19 6",
  more: "M12 5h.01M12 12h.01M12 19h.01",
  logout: "M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5",
  bell: "M18 9a6 6 0 0 0-12 0v4l-2 4h16l-2-4Zm-8 11q2 2 4 0",
  palette:
    "M12 3a9 9 0 1 0 0 18q2 0 1-3c-1-3 1-4 3-4h2c5 0 4-11-6-11ZM7 12h.1M10 8h.1M15 8h.1",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.3",
  filter: "M3 6h18M6 12h12M9 18h6",
  phone:
    "M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Zm3 16h2",
  unread:
    "M19.5 11.5a7.5 7.5 0 0 1-7.8 7.5 8 8 0 0 1-3.5-.8L4 20l1.2-3.9A7.2 7.2 0 0 1 3.5 11.5C3.5 7.4 7.1 4 11.5 4c.9 0 1.8.15 2.6.4M18 5.5a1.5 1.5 0 1 1 0 .01",
  pin: "M15 4.5 19.5 9l-2 2-1.5-.5-3.5 3.5.5 2.5-1.5 1.5-3-3-4 4-.5-.5 4-4-3-3 1.5-1.5 2.5.5 3.5-3.5-.5-1.5 2-2Z",
  mute: "m3 3 18 18M10.5 5.2A6 6 0 0 1 18 11v3.5l1.5 2.5H16M9 19a3 3 0 0 0 6 0M6.2 8.8A6 6 0 0 0 6 11v4l-2 3h10.5",
  archive: "M3 5h18v4H3Zm2 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9m-9 4h4",
  trash:
    "M4 6h16M9 6V4h6v2m-8 0 1 14a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7",
  heartPlus:
    "M19.5 12.5c1.3-1.4 2-3 2-4.7A4.8 4.8 0 0 0 16.7 3a4.9 4.9 0 0 0-4.7 3.1A4.9 4.9 0 0 0 7.3 3 4.8 4.8 0 0 0 2.5 7.8c0 4.3 3.9 7.7 9.5 12.7l1.3-1.2M18 15v6m-3-3h6",
  copy: "M9 9h10v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name, size = 20 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "chats" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={
        name === "dots" || name === "more" ? 3.5 : name === "plus" ? 1.6 : 1.9
      }
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Mark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#315efb" />
      <path
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="3.6 3.6"
        d="M16.4 35.8A14.5 14.5 0 1 0 10.6 28.4"
      />
      <path
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10.4 31.8 9.6 36.2l4.4-.8"
      />
      <path
        fill="white"
        d="M24.2 13c-6.2 0-11.2 4.5-11.2 10.1 0 2.3.8 4.4 2.2 6.1l-1.3 4.5 4.7-1.4c1.7.7 3.6 1 5.6 1 6.2 0 11.2-4.5 11.2-10.2S30.4 13 24.2 13Z"
      />
    </svg>
  );
}
