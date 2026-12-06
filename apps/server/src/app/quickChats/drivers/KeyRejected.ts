/** A provider turned the user's API key down (HTTP 401 or 403). */
export class KeyRejected extends Error {
  constructor(provider: string) {
    super(`${provider} didn't accept the API key. Check it and save it again.`);
    this.name = "KeyRejected";
  }
}
