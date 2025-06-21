use borsh::{BorshDeserialize,BorshSerialize};
use solana_program::{
    entrypoint::ProgramResult,
    entrypoint,
    pubkey::Pubkey,
    account_info::{next_account_info,AccountInfo}
};

#[derive(BorshDeserialize, BorshSerialize)]
struct  CounterState {
    count : u32
}

#[derive(BorshDeserialize, BorshSerialize)]
enum Instruction {
    Init,
    Double,
    Half,
    Add { value : u32},
    Subtract { value : u32},
    Multiply { value : u32},
    Divide {value : u32}
}


entrypoint!(process_instruction);

pub fn process_instruction(
    program_id : &Pubkey,
    accounts : &[AccountInfo],
    instruction_data : &[u8]
) -> ProgramResult {

    let mut iter = accounts.iter();
    let data_account = next_account_info(&mut iter)?;

    let instruction = Instruction::try_from_slice(instruction_data)?;
    let mut data_value = CounterState::try_from_slice(&data_account.data.borrow())?;

    match instruction {
        Instruction::Init => {
            data_value.count = 1;
        }
        Instruction::Double => {
            data_value.count *= 2;
        },
        Instruction::Half => {
            data_value.count /= 2;
        },
        Instruction::Add { value } => {
            data_value.count = data_value.count + value;
        },
        Instruction::Subtract { value } => {
            data_value.count = data_value.count - value;
        },
        Instruction::Multiply { value } => {
            data_value.count = data_value.count * value;
        },
        Instruction::Divide { value } => {
            data_value.count = data_value.count / value;
        }
    }

    data_value.serialize(&mut *data_account.data.borrow_mut())?;
    Ok(())
}