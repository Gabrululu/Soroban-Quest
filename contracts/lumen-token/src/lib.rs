#![no_std]
//! "Tu propia moneda": a SEP-41 token built on OpenZeppelin Stellar Contracts. The library
//! implements transfers, allowances, metadata and events; the contract adds ownership and a
//! mint that only the owner can call.
use soroban_sdk::{contract, contractimpl, Address, Env, MuxedAddress, String};
use stellar_access::ownable::{self, Ownable};
use stellar_macros::only_owner;
use stellar_tokens::fungible::{burnable::FungibleBurnable, Base, Compose, FungibleToken};

#[contract]
pub struct LumenToken;

#[contractimpl]
impl LumenToken {
    pub fn __constructor(e: &Env, owner: Address, name: String, symbol: String) {
        Base::set_metadata(e, 7, name, symbol);
        ownable::set_owner(e, &owner);
    }

    #[only_owner]
    pub fn mint(e: &Env, to: Address, amount: i128) {
        Base::mint(e, &to, amount);
    }
}

#[contractimpl(contracttrait)]
impl FungibleToken for LumenToken {
    type ContractType = Compose<(Base,)>;
}

#[contractimpl(contracttrait)]
impl FungibleBurnable for LumenToken {}

#[contractimpl(contracttrait)]
impl Ownable for LumenToken {}
