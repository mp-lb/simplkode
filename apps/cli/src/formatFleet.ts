import type { FleetComputer, FleetState } from "@mp-lb/simplkode-app";

const ago = (time: number, now: number) => {
  const minutes = Math.round((now - time) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
};

const computerText = (computer: FleetComputer, now: number) => {
  const { state } = computer;

  switch (state.status) {
    case "online":
      return computer.version
        ? `online, simplkode ${computer.version.appVersion}`
        : "online";
    case "connecting":
      return "connecting";
    case "offline":
      return `offline, last seen ${ago(computer.lastSeen, now)}`;
    case "needsUpdate":
      return state.update === "computer"
        ? "needs an update to simplkode there"
        : "needs an update to simplkode here";
    case "notAllowed":
      return "not allowed: it doesn't accept this computer";
  }
};

/** A computer's place in the fleet, for `simplkode status`. */
export const formatFleet = (state: FleetState, now = Date.now()) => {
  const { user } = state.account;

  const lines = [
    `This computer: ${state.self.name}`,
    user
      ? `Signed in as ${user.name ?? user.email ?? user.id}, relay ${state.relay}`
      : "Signed out (simplkode login signs in, which joins your fleet)",
  ];

  if (user) {
    lines.push("", "Computers:");
    if (state.computers.length === 0) lines.push("  none other yet");
    for (const computer of state.computers)
      lines.push(`  ${computer.name}: ${computerText(computer, now)}`);
    lines.push("", "Other devices:");
    if (state.devices.length === 0) lines.push("  none yet");
    for (const device of state.devices)
      lines.push(
        `  ${device.name}: ${device.online ? "online" : `seen ${ago(device.lastSeen, now)}`}`,
      );
    if (state.newDevices.length > 0)
      lines.push(
        "",
        `New since you last looked: ${state.newDevices.map((one) => one.name).join(", ")}`,
      );
    lines.push("", `Phone page: ${state.phoneUrl}`);
  }

  return `${lines.join("\n")}\n`;
};
