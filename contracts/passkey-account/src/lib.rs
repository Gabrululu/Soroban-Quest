#![no_std]
//! "La llave sin contraseña": a smart account (contract account) controlled by a passkey.
//! Soroban calls `__check_auth` whenever this contract's address must authorize something it
//! didn't invoke itself; here that means a valid WebAuthn assertion from the registered
//! secp256r1 (P-256) public key over the authorization payload.
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    Bytes, BytesN, Env, Vec,
};

#[contracttype]
pub enum DataKey {
    PublicKey,
}

/// A WebAuthn assertion, as a browser returns it from `navigator.credentials.get`.
#[contracttype]
pub struct Signature {
    pub authenticator_data: Bytes,
    pub client_data_json: Bytes,
    /// Raw r || s (64 bytes), with s normalized to the lower half of the curve order.
    pub signature: BytesN<64>,
}

#[contracterror]
#[derive(Copy, Clone, Debug, PartialEq)]
pub enum AccountError {
    /// clientDataJSON does not carry this authorization's payload as its challenge.
    ChallengeMismatch = 1,
    ClientDataTooLong = 2,
}

const B64URL: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/// base64url without padding: 32 bytes -> 43 characters.
fn base64url(input: &[u8; 32]) -> [u8; 43] {
    let mut out = [0u8; 43];
    let mut o = 0;
    for chunk in input.chunks(3) {
        let b = [chunk[0], *chunk.get(1).unwrap_or(&0), *chunk.get(2).unwrap_or(&0)];
        let n = ((b[0] as u32) << 16) | ((b[1] as u32) << 8) | b[2] as u32;
        for i in 0..=chunk.len() {
            out[o] = B64URL[((n >> (18 - 6 * i)) & 63) as usize];
            o += 1;
        }
    }
    out
}

#[contract]
pub struct PasskeyAccount;

#[contractimpl]
impl PasskeyAccount {
    /// `public_key`: the passkey's uncompressed P-256 key (0x04 || x || y).
    pub fn __constructor(env: Env, public_key: BytesN<65>) {
        env.storage().instance().set(&DataKey::PublicKey, &public_key);
    }

    pub fn public_key(env: Env) -> BytesN<65> {
        env.storage().instance().get(&DataKey::PublicKey).unwrap()
    }
}

#[contractimpl]
impl CustomAccountInterface for PasskeyAccount {
    type Signature = Signature;
    type Error = AccountError;

    #[allow(non_snake_case)]
    fn __check_auth(
        env: Env,
        signature_payload: Hash<32>,
        signature: Signature,
        _auth_contexts: Vec<Context>,
    ) -> Result<(), AccountError> {
        // 1. The browser signs clientDataJSON, which must name this payload as the challenge.
        let mut client_data = [0u8; 1024];
        let len = signature.client_data_json.len() as usize;
        if len > client_data.len() {
            return Err(AccountError::ClientDataTooLong);
        }
        signature.client_data_json.copy_into_slice(&mut client_data[..len]);
        let challenge = base64url(&signature_payload.to_array());
        let mut expected = [0u8; 56];
        expected[..13].copy_from_slice(b"\"challenge\":\"");
        expected[13..].copy_from_slice(&challenge);
        if !client_data[..len].windows(expected.len()).any(|w| w == expected) {
            return Err(AccountError::ChallengeMismatch);
        }

        // 2. WebAuthn signs authenticatorData || sha256(clientDataJSON) with ECDSA P-256.
        let mut message = signature.authenticator_data.clone();
        message.append(&env.crypto().sha256(&signature.client_data_json).into());
        let digest = env.crypto().sha256(&message);
        let public_key: BytesN<65> = env.storage().instance().get(&DataKey::PublicKey).unwrap();
        // Panics (rejecting the authorization) when the signature doesn't match.
        env.crypto()
            .secp256r1_verify(&public_key, &digest, &signature.signature);
        Ok(())
    }
}

#[cfg(test)]
mod test {
    use super::base64url;

    #[test]
    fn base64url_matches_reference() {
        let mut input = [0u8; 32];
        for (i, b) in input.iter_mut().enumerate() {
            *b = (i * 7 + 3) as u8;
        }
        // python3 -c "import base64;print(base64.urlsafe_b64encode(bytes((i*7+3)%256 for i in range(32))).rstrip(b'='))"
        assert_eq!(&base64url(&input), b"AwoRGB8mLTQ7QklQV15lbHN6gYiPlp2kq7K5wMfO1dw");
    }
}
