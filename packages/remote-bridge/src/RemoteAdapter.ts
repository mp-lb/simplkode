/**
 * What the bridge connects the phone's streams to. Each stream the phone
 * opens on a path becomes one `open` call; the adapter decides what's
 * behind it (simplkode's server, or a test echo). It must call `onClose`
 * once when its side ends, including when it can't open.
 */
export interface RemoteAdapter {
  readonly open: (
    path: string,
    handlers: {
      readonly onMessage: (data: string) => void;
      readonly onClose: (reason?: string) => void;
    },
  ) => { readonly send: (data: string) => void; readonly close: () => void };
}
