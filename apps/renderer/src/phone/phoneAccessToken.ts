import { phoneAccount } from "./phoneAccount"

/**
 * A current access token for the relay, refreshed as needed. If MAP Lab
 * refuses the refresh, the account signs out and the page starts over.
 */
export const phoneAccessToken = async (): Promise<string> => {
  try {
    const token = await phoneAccount.accessToken()
    if (!token) throw new Error("Not signed in")
    return token
  } catch (failure) {
    if (phoneAccount.getState().status === "signed_out") location.reload()
    throw failure
  }
}
