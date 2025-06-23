use borsh::{BorshDeserialize, BorshSerialize};
use solana_program::{
    account_info::{next_account_info, AccountInfo},
    entrypoint,
    entrypoint::ProgramResult,
    msg,
    program::{invoke, invoke_signed},
    program_error::ProgramError,
    pubkey::Pubkey,
    rent::Rent,
    system_instruction,
    sysvar::Sysvar,
};

const SEED_PREFIX: &[u8] = b"client";

#[derive(BorshDeserialize, BorshSerialize, Debug, Default)]
pub struct PDAInfo {
    pub amount: u64,
    pub owner:  Pubkey,
    pub bump:   u8,
}

#[derive(BorshDeserialize, BorshSerialize)]
pub enum ContractInstruction {
    Initialize,
    Stake   { amount: u64 },
    UnStake,
}

entrypoint!(process_instruction);

pub fn process_instruction(
    program_id: &Pubkey,
    accounts:   &[AccountInfo],
    ix_data:    &[u8],
) -> ProgramResult {
    
    let ix = ContractInstruction::try_from_slice(ix_data)
        .map_err(|_| ProgramError::InvalidInstructionData)?;

    let acc_iter       = &mut accounts.iter();
    let pda_acc        = next_account_info(acc_iter)?;   // mutable
    let user_acc       = next_account_info(acc_iter)?; // signer + mutable
    let system_program = next_account_info(acc_iter)?;

    // safety checks
    if system_program.key != &solana_program::system_program::ID {
        msg!("System program account mismatch");
        return Err(ProgramError::IncorrectProgramId);
    }
    if !user_acc.is_signer {
        msg!("User must sign the transaction");
        return Err(ProgramError::MissingRequiredSignature);
    }

    let seeds          = &[SEED_PREFIX, user_acc.key.as_ref()];
    let (pda, bump)    = Pubkey::find_program_address(seeds, program_id);

    if &pda != pda_acc.key {
        msg!("Invalid PDA seeds or wrong PDA account supplied");
        return Err(ProgramError::InvalidSeeds);
    }

    // Size of the on-chain state
    let space: usize   = core::mem::size_of::<PDAInfo>();
    let rent           = Rent::get()?;
    let rent_min: u64  = rent.minimum_balance(space);

    match ix {
        ContractInstruction::Initialize => {
            msg!("Instruction: Initialize");

            // Check if PDA already exists
            if pda_acc.data_len() > 0 {
                msg!("PDA already initialized");
                return Err(ProgramError::AccountAlreadyInitialized);
            }

            // Create the PDA account, paid by user
            let create_ix = system_instruction::create_account(
                user_acc.key,          // payer
                pda_acc.key,           // new account (PDA)
                rent_min,
                space as u64,
                program_id,            // owner = THIS program
            );
            let signer_seed = &[SEED_PREFIX, user_acc.key.as_ref(), &[bump]];
            invoke_signed(
                &create_ix,
                &[
                    user_acc.clone(),
                    pda_acc.clone(),
                    system_program.clone(),
                ],
                &[signer_seed],
            )?;

            let state = PDAInfo {
                amount: 0,
                owner:  *user_acc.key,
                bump,
            };
            state.serialize(&mut *pda_acc.data.borrow_mut())?;
            msg!("PDA initialized");
        }

        ContractInstruction::Stake { amount } => {
            msg!("Instruction: Stake {}", amount);
            if amount == 0 {
                return Err(ProgramError::InvalidInstructionData);
            }

            // Check if user has enough lamports
            if **user_acc.lamports.borrow() < amount {
                msg!("Insufficient lamports to stake");
                return Err(ProgramError::InsufficientFunds);
            }

            // Transfer lamports user -> PDA
            let transfer_ix = system_instruction::transfer(user_acc.key, pda_acc.key, amount);
            invoke(
                &transfer_ix,
                &[
                    user_acc.clone(),
                    pda_acc.clone(),
                    system_program.clone(),
                ],
            )?;

            // Update PDA state
            let mut state: PDAInfo =
                PDAInfo::try_from_slice(&pda_acc.data.borrow())?;

            // Verify ownership
            if state.owner != *user_acc.key {
                msg!("PDA owner mismatch");
                return Err(ProgramError::IllegalOwner);
            }

            state.amount = state
                .amount
                .checked_add(amount)
                .ok_or(ProgramError::InvalidInstructionData)?;
            state.serialize(&mut *pda_acc.data.borrow_mut())?;
            msg!("Staked {} lamports", amount);
        }

        ContractInstruction::UnStake => {
            msg!("Instruction: UnStake");

            // Load & verify state
            let mut state: PDAInfo =
                PDAInfo::try_from_slice(&pda_acc.data.borrow())?;
            if state.owner != *user_acc.key {
                msg!("Only the original owner may unstake");
                return Err(ProgramError::IllegalOwner);
            }
            if state.amount == 0 {
                msg!("Nothing to unstake");
                return Err(ProgramError::InvalidAccountData);
            }

            // Ensure the PDA keeps its rent-exempt minimum
            let available = **pda_acc.lamports.borrow();
            let to_send   = state.amount.min(available.saturating_sub(rent_min));

            if to_send == 0 {
                msg!("PDA holds only rent-exempt balance; unstake impossible");
                return Err(ProgramError::InsufficientFunds);
            }

            // Transfer lamports PDA -> user (PDA must 'sign')
            let transfer_ix = system_instruction::transfer(pda_acc.key, user_acc.key, to_send);
            let signer_seed = &[SEED_PREFIX, user_acc.key.as_ref(), &[bump]];
            invoke_signed(
                &transfer_ix,
                &[
                    pda_acc.clone(),
                    user_acc.clone(),
                    system_program.clone(),
                ],
                &[signer_seed],
            )?;

            // Reset stored amount
            state.amount = 0;
            state.serialize(&mut *pda_acc.data.borrow_mut())?;
            msg!("Unstaked {} lamports", to_send);
        }
    }

    Ok(())
}
