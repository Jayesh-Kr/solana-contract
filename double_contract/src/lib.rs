use borsh::{BorshDeserialize, BorshSerialize};
use solana_program::{
    account_info::{next_account_info,AccountInfo},
    entrypoint::{ProgramResult},
    entrypoint,
    pubkey::Pubkey
};

#[derive(BorshDeserialize,BorshSerialize)]
struct Number {
    number : u32
}

entrypoint!(process_intialization);

fn process_intialization(
    program_id : &Pubkey,
    accounts : &[AccountInfo],
    instruction_data : &[u8]
) -> ProgramResult {
    let mut dataAccIter = accounts.iter();
    let dataAccount = next_account_info(&mut dataAccIter)?;

    let mut accData = Number::try_from_slice(&mut *dataAccount.data.borrow_mut())?;

    if accData.number == 0 {
        accData.number = 1;
    } else {
        accData.number *= 2;
    }

    accData.serialize(&mut *dataAccount.data.borrow_mut())?;

    ProgramResult::Ok(())
}