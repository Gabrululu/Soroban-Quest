#![no_std]
//! "La actualización": a counter that keeps its state across a WASM upgrade.
//! Build v1 with `stellar contract build`, v2 with `--features v2`.
use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, Address, BytesN, ContractExecutable, Env,
};

#[contracttype]
pub enum DataKey {
    Admin,
    Count,
}

#[contractevent]
pub struct Upgraded {
    #[topic]
    pub admin: Address,
    pub wasm_hash: BytesN<32>,
}

#[contract]
pub struct Upgradable;

#[contractimpl]
impl Upgradable {
    pub fn __constructor(env: Env, admin: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Count, &0u32);
    }

    pub fn version() -> u32 {
        if cfg!(feature = "v2") {
            2
        } else {
            1
        }
    }

    pub fn increment(env: Env) -> u32 {
        // v2 counts by two: the stored value survives the upgrade, only the code changes.
        let step = if cfg!(feature = "v2") { 2 } else { 1 };
        let count: u32 = env.storage().instance().get(&DataKey::Count).unwrap_or(0) + step;
        env.storage().instance().set(&DataKey::Count, &count);
        count
    }

    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
        admin.require_auth();
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(new_wasm_hash.clone()));
        Upgraded {
            admin,
            wasm_hash: new_wasm_hash,
        }
        .publish(&env);
    }
}
