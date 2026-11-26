/** True when `url` stays inside the app: the dev server origin or the bundled renderer files. */
export const isAppUrl = (url: string, appUrl: string): boolean => {
  const target = new URL(url);
  const app = new URL(appUrl);

  if (app.protocol === "file:") {
    const root = app.pathname.slice(0, app.pathname.lastIndexOf("/") + 1);
    return target.protocol === "file:" && target.pathname.startsWith(root);
  }

  return target.origin === app.origin;
};
