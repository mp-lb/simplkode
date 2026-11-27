/** IPC channels between the renderer and the session manager in main. */
export const sessionChannels = {
  list: "simplcode:sessions:list",
  get: "simplcode:sessions:get",
  create: "simplcode:sessions:create",
  send: "simplcode:sessions:send",
  interrupt: "simplcode:sessions:interrupt",
  defaults: "simplcode:sessions:defaults",
  pickFolder: "simplcode:sessions:pick-folder",
  /** Main → renderer: a SessionChange. */
  changed: "simplcode:sessions:changed",
} as const;
