// Modified from T3 Code: Simplcode keeps only the desktop app's sessions. A session is one row
// in auth_sessions and a signed bearer token; a short-lived signed ticket opens the sessions
// socket. Browser cookies, renewals, DPoP keys, client listings and revocation are gone.
import { AuthSessionId } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import * as AuthSessions from "../persistence/AuthSessions.ts";
import * as PayloadSigner from "./PayloadSigner.ts";
import * as ServerSecretStore from "./ServerSecretStore.ts";
import { base64UrlDecodeUtf8, base64UrlEncode } from "./utils.ts";

export interface IssuedSession {
  readonly sessionId: AuthSessionId;
  readonly token: string;
  readonly expiresAt: DateTime.Utc;
}

export interface VerifiedSession {
  readonly sessionId: AuthSessionId;
  readonly subject: string;
  readonly expiresAt: DateTime.Utc;
}

/** The token or ticket is malformed, forged, expired, unknown or revoked. */
export class SessionCredentialInvalidError extends Schema.TaggedError<SessionCredentialInvalidError>()(
  "SessionCredentialInvalidError",
  {
    reason: Schema.Literals(["malformed", "signature", "expired", "unknown", "revoked"]),
    cause: Schema.optional(Schema.Defect()),
  },
) {
  override get message(): string {
    return `Invalid session credential (${this.reason}).`;
  }
}

export class SessionCredentialInternalError extends Schema.TaggedError<SessionCredentialInternalError>()(
  "SessionCredentialInternalError",
  {
    operation: Schema.Literals(["issue", "verify", "issue-websocket-token"]),
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Session credential ${this.operation} failed.`;
  }
}

export type SessionCredentialError = SessionCredentialInvalidError | SessionCredentialInternalError;
export const isSessionCredentialInvalidError = Schema.is(SessionCredentialInvalidError);

export class SessionStore extends Context.Service<
  SessionStore,
  {
    /** Issues a session for `subject`, revoking the subject's earlier ones. */
    readonly issue: (input: {
      readonly subject: string;
      readonly ttl?: Duration.Duration;
    }) => Effect.Effect<IssuedSession, SessionCredentialInternalError>;
    readonly verify: (token: string) => Effect.Effect<VerifiedSession, SessionCredentialError>;
    readonly issueWebSocketToken: (
      sessionId: AuthSessionId,
    ) => Effect.Effect<
      { readonly token: string; readonly expiresAt: DateTime.Utc },
      SessionCredentialInternalError
    >;
    readonly verifyWebSocketToken: (
      token: string,
    ) => Effect.Effect<VerifiedSession, SessionCredentialError>;
  }
>()("t3/auth/SessionStore") {}

const SIGNING_SECRET_NAME = "server-signing-key";
const DEFAULT_SESSION_TTL = Duration.days(30);
const WEBSOCKET_TOKEN_TTL = Duration.minutes(5);

const Claims = Schema.Struct({
  v: Schema.Literal(1),
  kind: Schema.Literals(["session", "websocket"]),
  sid: AuthSessionId,
  iat: Schema.Number,
  exp: Schema.Number,
});
type Claims = typeof Claims.Type;

const encodeClaims = Schema.encodeEffect(Schema.fromJsonString(Claims));
const decodeClaims = Schema.decodeUnknownEffect(Schema.fromJsonString(Claims));

const make = Effect.gen(function* () {
  const random = yield* SecureRandom.SecureRandom;
  const secretStore = yield* ServerSecretStore.ServerSecretStore;
  const authSessions = yield* AuthSessions.AuthSessionRepository;
  const signer = yield* PayloadSigner.fromSecret(
    yield* secretStore.getOrCreateRandom(SIGNING_SECRET_NAME, 32),
  );

  const sign = (claims: Claims) =>
    encodeClaims(claims).pipe(
      Effect.map(base64UrlEncode),
      Effect.flatMap((payload) =>
        signer.sign(payload).pipe(Effect.map((signature) => `${payload}.${signature}`)),
      ),
    );

  /** Checks a token's signature, kind and expiry, then that its session is live. */
  const verifyToken = Effect.fnUntraced(function* (token: string, kind: Claims["kind"]) {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) {
      return yield* new SessionCredentialInvalidError({ reason: "malformed" });
    }
    if (!(yield* signer.verify(payload, signature))) {
      return yield* new SessionCredentialInvalidError({ reason: "signature" });
    }
    const claims = yield* Effect.try(() => base64UrlDecodeUtf8(payload)).pipe(
      Effect.flatMap(decodeClaims),
      Effect.mapError((cause) => new SessionCredentialInvalidError({ reason: "malformed", cause })),
    );
    if (claims.kind !== kind) {
      return yield* new SessionCredentialInvalidError({ reason: "malformed" });
    }
    const now = yield* DateTime.now;
    if (claims.exp <= now.epochMilliseconds) {
      return yield* new SessionCredentialInvalidError({ reason: "expired" });
    }
    const row = yield* authSessions
      .getById({ sessionId: claims.sid })
      .pipe(Effect.mapError((cause) => new SessionCredentialInternalError({ operation: "verify", cause })));
    if (Option.isNone(row)) {
      return yield* new SessionCredentialInvalidError({ reason: "unknown" });
    }
    if (row.value.revokedAt !== null) {
      return yield* new SessionCredentialInvalidError({ reason: "revoked" });
    }
    if (row.value.expiresAt.epochMilliseconds <= now.epochMilliseconds) {
      return yield* new SessionCredentialInvalidError({ reason: "expired" });
    }
    return {
      sessionId: row.value.sessionId,
      subject: row.value.subject,
      expiresAt: row.value.expiresAt,
    } satisfies VerifiedSession;
  });

  const issue: SessionStore["Service"]["issue"] = Effect.fn("SessionStore.issue")(
    function* (input) {
      const sessionId = AuthSessionId.make(yield* random.uuidV4());
      const issuedAt = yield* DateTime.now;
      const expiresAt = DateTime.add(issuedAt, {
        milliseconds: Duration.toMillis(input.ttl ?? DEFAULT_SESSION_TTL),
      });
      const token = yield* sign({
        v: 1,
        kind: "session",
        sid: sessionId,
        iat: issuedAt.epochMilliseconds,
        exp: expiresAt.epochMilliseconds,
      });
      yield* authSessions.createReplacingActive({
        session: { sessionId, subject: input.subject, issuedAt, expiresAt },
        revokedAt: issuedAt,
      });
      return { sessionId, token, expiresAt } satisfies IssuedSession;
    },
    Effect.mapError((cause) => new SessionCredentialInternalError({ operation: "issue", cause })),
  );

  const issueWebSocketToken: SessionStore["Service"]["issueWebSocketToken"] = Effect.fn(
    "SessionStore.issueWebSocketToken",
  )(
    function* (sessionId) {
      const issuedAt = yield* DateTime.now;
      const expiresAt = DateTime.add(issuedAt, {
        milliseconds: Duration.toMillis(WEBSOCKET_TOKEN_TTL),
      });
      const token = yield* sign({
        v: 1,
        kind: "websocket",
        sid: sessionId,
        iat: issuedAt.epochMilliseconds,
        exp: expiresAt.epochMilliseconds,
      });
      return { token, expiresAt };
    },
    Effect.mapError(
      (cause) => new SessionCredentialInternalError({ operation: "issue-websocket-token", cause }),
    ),
  );

  return SessionStore.of({
    issue,
    verify: (token) => verifyToken(token, "session").pipe(Effect.withSpan("SessionStore.verify")),
    issueWebSocketToken,
    verifyWebSocketToken: (token) =>
      verifyToken(token, "websocket").pipe(Effect.withSpan("SessionStore.verifyWebSocketToken")),
  });
});

export const layer = Layer.effect(SessionStore, make).pipe(Layer.provideMerge(AuthSessions.layer));
