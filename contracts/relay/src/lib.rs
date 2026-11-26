#![no_std]
//! The caller of "Contratos que conversan": calls the beacon in its own name.
use soroban_sdk::{contract, contractclient, contractimpl, Address, Env};

/// Interface of the contract we call; only the functions we use.
#[contractclient(name = "BeaconClient")]
pub trait BeaconInterface {
    fn ping(env: Env, from: Address) -> u32;
}

#[contract]
pub struct Relay;

#[contractimpl]
impl Relay {
    pub fn relay(env: Env, beacon: Address) -> u32 {
        BeaconClient::new(&env, &beacon).ping(&env.current_contract_address())
    }
}
