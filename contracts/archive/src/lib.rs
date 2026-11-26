#![no_std]
//! "El archivo de Lumina": storage is rented. Every entry has a TTL (time to live, in ledgers)
//! and is archived when it runs out; extend_ttl pays to keep it alive longer.
use soroban_sdk::{contract, contractimpl, contracttype, Env, String, Symbol};

/// ~30 days at ~5 s per ledger.
const MONTH: u32 = 535_680;
/// Only pay for an extension when less than ~29 days remain.
const THRESHOLD: u32 = MONTH - 17_280;

#[contracttype]
pub enum DataKey {
    Record(Symbol),
}

#[contract]
pub struct Archive;

#[contractimpl]
impl Archive {
    pub fn store(env: Env, key: Symbol, value: String) {
        let k = DataKey::Record(key);
        env.storage().persistent().set(&k, &value);
        env.storage().persistent().extend_ttl(&k, THRESHOLD, MONTH);
        env.storage().instance().extend_ttl(THRESHOLD, MONTH);
    }

    pub fn read(env: Env, key: Symbol) -> Option<String> {
        env.storage().persistent().get(&DataKey::Record(key))
    }

    /// Keep the contract instance (and its code) alive for another month.
    pub fn bump(env: Env) {
        env.storage().instance().extend_ttl(THRESHOLD, MONTH);
    }
}
