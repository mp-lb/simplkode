// Modified from T3 Code: simplkode's only client is its desktop app. The app starts the server
// with a bootstrap token, trades it for a bearer session (`/oauth/token`), and opens the
// sessions socket with a short-lived ticket minted for that session. T3's pairing links,
// browser sessions, remote and Connect devices, DPoP, scopes and MCP sign-ins are gone. The
// `simplkode` CLI signs in the same way with its own token (see CLI_TOKEN_SECRET_NAME).
import {
  AuthAccessTokenType,
  type AuthAccessTokenResult,
  type AuthSessionId,
  type AuthWebSocketTicketResult,
} from "@mp-lb/simplkode-contracts";
import * as Context from "effect/Context";
import * as Mac from "effect/crypto/Mac";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Hex from "effect/encoding/Hex";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as HttpServerRequest from "effect/http/HttpServerRequest";

import * as ServerConfig from "../config.ts";
import { requestUrl } from "../requestUrl.ts";
import * as ServerSecretStore from "./ServerSecretStore.ts";
import * as SessionStore from "./SessionStore.ts";

/** The subject of the desktop app's session. */
export const DESKTOP_BOOTSTRAP_SUBJECT = "desktop-bootstrap";

/** The subject of a `simplkode` CLI session. */
const CLI_SUBJECT = "cli";

/**
 * The secret the `simplkode` CLI signs in with: 32 random bytes in the server's secrets folder
 * (`<home>/userdata/secrets/cli-token.bin`), sent hex-encoded. It's made on first start and kept,
 * so the CLI reads it straight from disk. Only the user can read that folder, which already holds
 * the key that signs every session, so it opens nothing new.
 */
export const CLI_TOKEN_SECRET_NAME = "cli-token";

// The app trades its token once per launch; a reload re-trades it within this window.
const DESKTOP_BOOTSTRAP_TTL = Duration.hours(24);

interface AuthenticatedSession {
  readonly sessionId: AuthSessionId;
  readonly subject: string;
  readonly expiresAt: DateTime.Utc;
}

export class ServerAuthMissingCredentialError extends Schema.TaggedError<ServerAuthMissingCredentialError>()(
  "ServerAuthMissingCredentialError",
  {},
) {
  override get message(): string {
    return "Authentication required.";
  }
}

export class ServerAuthInvalidCredentialError extends Schema.TaggedError<ServerAuthInvalidCredentialError>()(
  "ServerAuthInvalidCredentialError",
  { cause: Schema.optional(Schema.Defect()) },
) {
  override get message(): string {
    return "Invalid credential.";
  }
}

export class ServerAuthInternalError extends Schema.TaggedError<ServerAuthInternalError>()(
  "ServerAuthInternalError",
  { cause: Schema.Defect() },
) {
  override get message(): string {
    return "Authentication failed unexpectedly.";
  }
}

export type ServerAuthCredentialError =
  | ServerAuthMissingCredentialError
  | ServerAuthInvalidCredentialError;
export const isServerAuthCredentialError = Schema.is(
  Schema.Union([ServerAuthMissingCredentialError, ServerAuthInvalidCredentialError]),
);
export const serverAuthCredentialReason = (error: ServerAuthCredentialError) =>
  error._tag === "ServerAuthMissingCredentialError"
    ? ("missing_credential" as const)
    : ("invalid_credential" as const);
export const isServerAuthInternalError = Schema.is(ServerAuthInternalError);

export class EnvironmentAuth extends Context.Service<
  EnvironmentAuth,
  {
    /** Trades the desktop app's bootstrap token for a bearer session. */
    readonly exchangeBootstrapCredentialForAccessToken: (
      credential: string,
    ) => Effect.Effect<
      AuthAccessTokenResult,
      ServerAuthInvalidCredentialError | ServerAuthInternalError
    >;
    readonly authenticateHttpRequest: (
      request: HttpServerRequest.HttpServerRequest,
    ) => Effect.Effect<AuthenticatedSession, ServerAuthCredentialError | ServerAuthInternalError>;
    /** A WebSocket cannot set headers, so it brings a ticket in `wsTicket`. */
    readonly authenticateWebSocketUpgrade: (
      request: HttpServerRequest.HttpServerRequest,
    ) => Effect.Effect<AuthenticatedSession, ServerAuthCredentialError | ServerAuthInternalError>;
    readonly issueWebSocketTicket: (
      session: Pick<AuthenticatedSession, "sessionId">,
    ) => Effect.Effect<AuthWebSocketTicketResult, ServerAuthInternalError>;
  }
>()("simplkode/auth/EnvironmentAuth") {}

export function parseBearerToken(request: HttpServerRequest.HttpServerRequest): string | null {
  const header = request.headers["authorization"];
  if (typeof header !== "string" || !/^Bearer /i.test(header)) {
    return null;
  }
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

const utf8 = (value: string) => new TextEncoder().encode(value);

const toAuthError = (cause: SessionStore.SessionCredentialError) =>
  SessionStore.isSessionCredentialInvalidError(cause)
    ? new ServerAuthInvalidCredentialError({ cause })
    : new ServerAuthInternalError({ cause });

/** @public */
export const make = Effect.gen(function* () {
  const sessions = yield* SessionStore.SessionStore;
  const config = yield* ServerConfig.ServerConfig;
  const secrets = yield* ServerSecretStore.ServerSecretStore;
  const cliToken = Hex.encode(yield* secrets.getOrCreateRandom(CLI_TOKEN_SECRET_NAME, 32));
  const startedAt = yield* DateTime.now;
  const bootstrapExpiresAt = DateTime.add(startedAt, {
    milliseconds: Duration.toMillis(DESKTOP_BOOTSTRAP_TTL),
  });

  const matches = (credential: string, expected: string | undefined) => {
    if (expected === undefined || expected.length === 0) return false;
    const given = utf8(credential);
    const wanted = utf8(expected);
    return given.length === wanted.length && Mac.timingSafeEqual(given, wanted);
  };

  // simplkode: in browser development (web mode with a Vite URL), the renderer signs in with
  // SIMPLKODE_DEV_AUTH_TOKEN, a fixed local secret that doesn't expire.
  const devAuthToken =
    config.devAuthToken === undefined ? undefined : Redacted.value(config.devAuthToken);

  const isDesktopBootstrapToken = Effect.fnUntraced(function* (credential: string) {
    if (matches(credential, devAuthToken)) return true;
    if (DateTime.isGreaterThanOrEqualTo(yield* DateTime.now, bootstrapExpiresAt)) return false;
    return matches(credential, config.desktopBootstrapToken);
  });

  const exchangeBootstrapCredentialForAccessToken: EnvironmentAuth["Service"]["exchangeBootstrapCredentialForAccessToken"] =
    Effect.fn("EnvironmentAuth.exchangeBootstrapCredentialForAccessToken")(function* (credential) {
      const subject = matches(credential, cliToken)
        ? CLI_SUBJECT
        : (yield* isDesktopBootstrapToken(credential))
          ? DESKTOP_BOOTSTRAP_SUBJECT
          : null;
      if (subject === null) {
        return yield* new ServerAuthInvalidCredentialError({});
      }
      const session = yield* sessions
        .issue({ subject })
        .pipe(Effect.mapError((cause) => new ServerAuthInternalError({ cause })));
      const now = yield* DateTime.now;
      return {
        access_token: session.token,
        issued_token_type: AuthAccessTokenType,
        token_type: "Bearer",
        expires_in: Math.max(
          0,
          Math.floor((session.expiresAt.epochMilliseconds - now.epochMilliseconds) / 1000),
        ),
      } satisfies AuthAccessTokenResult;
    });

  const authenticateHttpRequest: EnvironmentAuth["Service"]["authenticateHttpRequest"] = (
    request,
  ) => {
    const token = parseBearerToken(request);
    if (token === null) return Effect.fail(new ServerAuthMissingCredentialError({}));
    return sessions.verify(token).pipe(
      Effect.mapError(toAuthError),
      Effect.withSpan("EnvironmentAuth.authenticateHttpRequest"),
    );
  };

  const authenticateWebSocketUpgrade: EnvironmentAuth["Service"]["authenticateWebSocketUpgrade"] =
    (request) => {
      const ticket = Option.flatMapNullishOr(requestUrl(request), (url) =>
        url.searchParams.get("wsTicket"),
      ).pipe(Option.map((value) => value.trim()));
      if (Option.isNone(ticket) || ticket.value.length === 0) {
        return Effect.fail(new ServerAuthMissingCredentialError({}));
      }
      return sessions.verifyWebSocketToken(ticket.value).pipe(
        Effect.mapError(toAuthError),
        Effect.withSpan("EnvironmentAuth.authenticateWebSocketUpgrade"),
      );
    };

  const issueWebSocketTicket: EnvironmentAuth["Service"]["issueWebSocketTicket"] = (session) =>
    sessions.issueWebSocketToken(session.sessionId).pipe(
      Effect.mapError((cause) => new ServerAuthInternalError({ cause })),
      Effect.map(
        (issued) =>
          ({
            ticket: Redacted.make(issued.token),
            expiresAt: issued.expiresAt,
          }) satisfies AuthWebSocketTicketResult,
      ),
      Effect.withSpan("EnvironmentAuth.issueWebSocketTicket"),
    );

  return EnvironmentAuth.of({
    exchangeBootstrapCredentialForAccessToken,
    authenticateHttpRequest,
    authenticateWebSocketUpgrade,
    issueWebSocketTicket,
  });
});

export const layer = Layer.effect(EnvironmentAuth, make).pipe(
  Layer.provideMerge(SessionStore.layer),
);
