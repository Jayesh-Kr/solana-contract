use solana_program::{
    account_info::{next_account_info, AccountInfo},
    entrypoint::{ProgramResult},
    entrypoint,
    instruction::{AccountMeta, Instruction},
    program::invoke,
    pubkey::Pubkey,
};

entrypoint!(process_instruction);

fn process_instruction(
    program_id: &Pubkey,
    accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    let iter_acc = &mut accounts.iter();
    let data_account = next_account_info(iter_acc)?;
    let double_account = next_account_info(iter_acc)?;

    let instruction = Instruction {
        program_id: *double_account.key,
        accounts: vec![AccountMeta {
            pubkey: *data_account.key,
            is_signer: false,
            is_writable: true,
        }],
        data: instruction_data.to_vec(),
    };

    invoke(&instruction, &[data_account.clone()])?;

    ProgramResult::Ok(())
}
