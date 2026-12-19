export type {
  PasskeyCredentialRecord,
  PasskeyFundInvoicePrototypeResult,
  PasskeyWalletAccount,
  PasskeyWalletAdapter,
  PasskeyWalletKind,
  WebAuthnSignaturePayload,
} from "./types";

export {
  computeSorobanAuthHash,
  derSignatureToCompactLowS,
  encodeWebAuthnSignatureScVal,
  isPasskeySupported,
  prototypeSignFundInvoiceWithPasskey,
  registerPasskeyPrototype,
  signChallengeWithPasskey,
} from "./passkey-prototype";

export const PASSKEY_WALLET_FEATURE_FLAG =
  process.env.NEXT_PUBLIC_ENABLE_PASSKEY_WALLET === "true";
