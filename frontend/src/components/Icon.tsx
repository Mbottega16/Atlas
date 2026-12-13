// Small line icons drawn as SVG, so the interface never leans on emoji or text glyphs as pictures.
// Each icon is decorative: the words next to it (or the button's aria-label) carry the meaning.
type Name = "star" | "starFilled" | "close" | "check" | "warning" | "menu" | "dice" | "asterisk" | "spark" | "grid" | "large";

const PATHS: Record<Name, JSX.Element> = {
  star: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9 6.7 19.7l1.1-5.9L3.5 9.7l5.9-.8z" />,
  starFilled: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9 6.7 19.7l1.1-5.9L3.5 9.7l5.9-.8z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  warning: <path d="M12 4l9 16H3zM12 10v4.5M12 17.2v.1" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.5 8.5v.1M12 12v.1M15.5 15.5v.1" />
    </>
  ),
  asterisk: <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />,
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
    </>
  ),
  large: <rect x="4" y="5" width="16" height="14" rx="2" />,
  spark: <path d="M12 3c.6 4.8 2.2 6.4 7 7-4.8.6-6.4 2.2-7 7-.6-4.8-2.2-6.4-7-7 4.8-.6 6.4-2.2 7-7z" />,
};

export default function Icon({ name }: { name: Name }) {
  return (
    <svg className={`icon${name === "starFilled" ? " icon-filled" : ""}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}
