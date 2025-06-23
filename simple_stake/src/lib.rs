use borsh::{BorshDeserialize, BorshSerialize};
use solana_program::{
    entrypoint::ProgramResult,
    entrypoint,
    account_info::{next_account_info,AccountInfo},
    pubkey::Pubkey,
    system_instruction::{create_account,transfer},
    rent::Rent,
    program::{invoke, invoke_signed}
};

#[derive(BorshDeserialize, BorshSerialize)]
pub struct PDAinfo {
    amount : u64,
    owner : Pubkey,
    bump : u8
}

#[derive(BorshDeserialize, BorshSerialize)]
pub enum Instruction {
    Initialize,
    Stake {amount : u64},
    UnStake
}

entrypoint!(process_instruction);

pub fn process_instruction(
    program_id : &Pubkey,
    accounts : &[AccountInfo],
    instruction_data : &[u8]
) -> ProgramResult {

    let acc_iter = &mut accounts.iter();
    let pda_acc = next_account_info(acc_iter)?;
    let user_acc = next_account_info(acc_iter)?;
    let system_acc = next_account_info(acc_iter)?;

    let seeds = &[b"client", user_acc.key.as_ref()];
    let (pda,bump) = Pubkey::find_program_address(seeds, program_id);

    if pda != pda_acc.key {
        return  Err(());
    }

    let instruction = Instruction::try_from_slice(instruction_data)?;

    match instruction {
        Instruction::Initialize => {
            let space = 41; //  8+32+1 = amount + pubKey + bump
            let rent = Rent::get()?;
            let lamports = rent.minimum_balance(space);
            let ixn = create_account(user_acc.key, &pda, lamports, space, system_acc.key);
            
            invoke(&ixn, &[user_acc.clone(), pda_acc.clone(), system_acc.clone()]);

            let mut data = PDAinfo::try_from_slice(&pda_acc.data.borrow())?;
            data.amount = 0;
            data.bump = bump;
            data.owner = user_acc.key;

            data.serialize(&mut *pda_acc.data.borrow_mut())?;
        },
        Instruction::Stake {amount} => {
            let inx = transfer(user_acc.key, pda_acc.key, amount);
            invoke(&inx, &[user_acc.clone(), pda_acc.clone(), system_acc.clone()])?;

            let data = PDAinfo::try_from_slice(&pda_acc.data.borrow())?;
            data.amount = data.amount + amount;
            data.serialize(&mut *pda_acc.data.borrow_mut())?;
        },
        Instruction::UnStake => {
            let ixn = transfer(pda_acc.key, user_acc.key, &mut *pda_acc.lamports.borrow_mut())?;
            let signers_seeds = &[b"client", user_acc.as_ref()];
            invoke_signed(ixn, &[pda_acc.clone(), user_acc.clone(), system_acc.clone()], signers_seeds)?;

            let data = PDAinfo::try_from_slice(&pda_acc.data.borrow())?;
            data.amount = 0;
            data.serialize(&mut *pda_acc.data.borrow_mut())?;
        }
    }

    Ok(())

}