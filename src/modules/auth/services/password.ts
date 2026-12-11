import argon2 from "argon2";

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  return argon2.verify(hash, password);
}

// A missing identity still performs the same password verification work.
let dummyHash: Promise<string> | undefined;
export function missingIdentityHash(): Promise<string> {
  dummyHash ??= hashPassword("unused-dummy-credential-not-an-account");
  return dummyHash;
}
