#!/usr/bin/env node
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

const usage = `Usage:
  create-jwt.mjs --app-id <application-id> --private-key <path> [--ttl-seconds 3600]
  create-jwt.mjs --app-id <application-id> --private-key-env ENABLE_BANKING_PRIVATE_KEY [--ttl-seconds 3600]
`;

function readArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      throw new Error(`Unexpected argument: ${token}`);
    }
    const key = token.slice(2);
    if (key === "help") {
      args.help = true;
      continue;
    }
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }
    args[key] = value;
    index += 1;
  }
  return args;
}

function base64url(value) {
  return Buffer.from(value)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/g, "");
}

function getPrivateKey(args) {
  if (args["private-key"]) {
    return readFileSync(args["private-key"], "utf8");
  }
  if (args["private-key-env"]) {
    const value = process.env[args["private-key-env"]];
    if (!value) {
      throw new Error(`Environment variable ${args["private-key-env"]} is empty`);
    }
    return value.replace(/\\n/g, "\n");
  }
  throw new Error("Provide --private-key or --private-key-env");
}

function createJwt({ appId, privateKey, ttlSeconds }) {
  const ttl = Math.min(ttlSeconds ?? 3600, 86400);
  const iat = Math.floor(Date.now() / 1000);
  const header = { typ: "JWT", alg: "RS256", kid: appId };
  const payload = {
    iss: "enablebanking.com",
    aud: "api.enablebanking.com",
    iat,
    exp: iat + ttl,
  };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(
    JSON.stringify(payload),
  )}`;
  const signature = createSign("RSA-SHA256")
    .update(signingInput)
    .end()
    .sign(privateKey);
  return `${signingInput}.${base64url(signature)}`;
}

try {
  const args = readArgs(process.argv.slice(2));
  if (args.help || !args["app-id"]) {
    process.stderr.write(usage);
    process.exit(args.help ? 0 : 1);
  }
  const ttlSeconds =
    args["ttl-seconds"] === undefined ? undefined : Number(args["ttl-seconds"]);
  if (ttlSeconds !== undefined && (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0)) {
    throw new Error("--ttl-seconds must be a positive integer");
  }
  const jwt = createJwt({
    appId: args["app-id"],
    privateKey: getPrivateKey(args),
    ttlSeconds,
  });
  process.stdout.write(`${jwt}\n`);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n\n`);
  process.stderr.write(usage);
  process.exit(1);
}
