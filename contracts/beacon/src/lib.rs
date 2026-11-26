#![no_std]
//! The callee of "Contratos que conversan": records who pinged it. `from.require_auth()` on a
//! contract address only passes when that contract is the direct caller, so a `pinged` event
//! with a contract as its topic proves a cross-contract call.
use soroban_sdk::{contract, contractevent, contractimpl, contracttype, Address, Env};

#[contracttype]
pub enum DataKey {
    Pings(Address),
}

#[contractevent]
pub struct Pinged {
    #[topic]
    pub from: Address,
    pub count: u32,
}

#[contract]
pub struct Beacon;

#[contractimpl]
impl Beacon {
    pub fn ping(env: Env, from: Address) -> u32 {
        from.require_auth();
        let key = DataKey::Pings(from.clone());
        let count: u32 = env.storage().persistent().get(&key).unwrap_or(0) + 1;
        env.storage().persistent().set(&key, &count);
        Pinged { from, count }.publish(&env);
        count
    }

    pub fn pings(env: Env, of: Address) -> u32 {
        env.storage()
            .persistent()
            .get(&DataKey::Pings(of))
            .unwrap_or(0)
    }
}
