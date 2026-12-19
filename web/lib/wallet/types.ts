// Shared contract for every wallet integration. The rest of the app talks to
// these methods only, so adding a wallet never means touching contract.ts or a
// page component.

export type WalletId =
  | "freighter"
  | "xbull"
  | "albedo"
  | "lobstr"
  | "hana"
  | "wallet-connect";

export type WalletKind = "browser" | "wallet-kit";

export type WalletOption = {
  id: WalletId;
  name: string;
  url: string;
  kind: WalletKind;
};

export type WalletNetwork = {
  /** Human-readable network name, e.g. TESTNET. */
  network: string;
  /** Full Stellar network passphrase used when signing. */
  networkPassphrase: string;
};

export type WalletState = {
  /** Whether the wallet extension/bridge can be reached in this browser. */
  installed: boolean;
  address: string | null;
  network: string | null;
  networkPassphrase: string | null;
};

export type WalletChange = {
  address?: string | null;
  network?: string | null;
  networkPassphrase?: string | null;
  /** The wallet was disconnected from the wallet side, not from PayLoop. */
  disconnected?: boolean;
};

export type Unsubscribe = () => void;

export interface WalletAdapter {
  readonly id: WalletId;
  readonly name: string;
  /** Read the current state without prompting the user. */
  detect(): Promise<WalletState>;
  /** Ask the wallet for access and return the active public key. */
  connect(): Promise<string>;
  /** Sign a base64 transaction envelope. */
  signXdr(xdr: string): Promise<string>;
  /** Read (or infer) the network the wallet will sign for. */
  getNetwork(): Promise<WalletNetwork>;
  /** Clear the wallet-side session where the wallet supports it. */
  disconnect?(): Promise<void> | void;
  /** Subscribe to account/network/disconnect events from the wallet. */
  subscribe?(listener: (change: WalletChange) => void): Unsubscribe | Promise<Unsubscribe>;
}

// ── Passkey / smart-account wallet spike (#357) ──────────────────────────────
// Kept separate from `WalletAdapter` above: the spike is not wired into the
// wallet picker and its adapter shape is still under review.

export type PasskeyWalletKind = "freighter" | "passkey";

export type PasskeyWalletAccount = {
  kind: PasskeyWalletKind;
  /** Classic `G...` account (Freighter) or smart-account `C...` contract address (Passkey). */
  address: string;
  network: string | null;
  credentialId?: string;
};

export type PasskeyCredentialRecord = {
  /** Base64url-encoded WebAuthn credential ID. */
  credentialId: string;
  /** Uncompressed 65-byte SEC1 secp256r1 public key (0x04 || X || Y) as hex. */
  publicKeyHex: string;
  /** Derived or deployed Soroban smart-account contract address (`C...`). */
  contractAddress: string;
  createdAt: string;
};

export type WebAuthnSignaturePayload = {
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  /** 64-byte compact low-S secp256r1 signature (r || s) required by CAP-0051. */
  signature: Uint8Array;
};

export type PasskeyFundInvoicePrototypeResult = {
  /** Base64 XDR of the prepared Soroban transaction with signed auth entries. */
  signedTransactionXdr: string;
  /** Smart-account `C...` contract address that authorized `fund_invoice`. */
  smartAccountAddress: string;
  /** Hex-encoded Soroban auth preimage hash signed by the WebAuthn passkey. */
  authPreimageHashHex: string;
  /** Number of Soroban authorization entries signed for this invocation. */
  signedAuthEntryCount: number;
};

export interface PasskeyWalletAdapter {
  readonly kind: PasskeyWalletKind;
  isSupported(): Promise<boolean>;
  connect(): Promise<PasskeyWalletAccount>;
  signTransactionXdr(xdr: string): Promise<string>;
}
