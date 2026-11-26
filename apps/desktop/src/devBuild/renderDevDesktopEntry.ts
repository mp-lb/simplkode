type DevDesktopEntry = { name: string; appId: string; icon: string };

/**
 * A hidden Linux desktop entry. GNOME and other Wayland shells only show a
 * window's icon and name in the dock when a desktop file matches its app id.
 */
export const renderDevDesktopEntry = ({ name, appId, icon }: DevDesktopEntry) =>
  [
    "[Desktop Entry]",
    "Type=Application",
    `Name=${name}`,
    `Icon=${icon}`,
    "Exec=true",
    "NoDisplay=true",
    `StartupWMClass=${appId}`,
    "",
  ].join("\n");
