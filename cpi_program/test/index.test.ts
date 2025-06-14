import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, sendAndConfirmRawTransaction, sendAndConfirmTransaction, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';
import * as borsh from 'borsh';
import {describe, test, expect} from 'bun:test';

class Number {
    number : number;
    constructor(number : number) {
        this.number = number;
    }
}

const schema : borsh.Schema = {
    struct : {
        number : 'u32'
    }
};


describe("Testing the CPI", async () => {

    const adminAccount = Keypair.generate();
    const dataAccount = Keypair.generate();
    const programId = new PublicKey("ECbp91X4kADdWFXhnYz7GxNqEncV69VJPMm35TkpxuHF");
    const cpiProgramId = new PublicKey("AkiWnFbwV6j9DNhu4zxNHoSUE6Nbx9fyg2dbqxtFFaGf");
    const connection = new Connection("http://127.0.0.1:8899");

    const adminAirdrop = await connection.requestAirdrop(adminAccount.publicKey, 5 * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(adminAirdrop);

    let adminAccountInfo = await connection.getAccountInfo(adminAccount.publicKey);
    console.log(JSON.stringify(adminAccountInfo));
    expect(adminAccountInfo?.lamports).toBe(5 * LAMPORTS_PER_SOL);


    test("Creating the data account" , async () => {

        const lamports = await connection.getMinimumBalanceForRentExemption(4);
        const ins = SystemProgram.createAccount({
            fromPubkey : adminAccount.publicKey,
            newAccountPubkey : dataAccount.publicKey,
            lamports : lamports,
            space : 4,
            programId : programId
        });

        const txn = new Transaction().add(ins);

        //? txn.feePayer = adminAccount.publicKey;   ---> we have to add this line of code when the first signer is different, means the first signer is expected to pay for the transaction in the solana SDK....
        //? so if await sendAndConfirmTransaction(connection, txn, [dataAccount, adminAccount]). Then use the feePayer, as fee is payed payed by the adminAccount and not by dataAccount....

        // txn.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

        await sendAndConfirmTransaction(connection, txn, [adminAccount, dataAccount]);

        let dataAccInfo = await connection.getAccountInfo(dataAccount.publicKey);
        let data = borsh.deserialize(schema, dataAccInfo?.data);

        expect(data.number).toBe(0);
    });

    async function doubleTheAmount() {
        const instruction = new TransactionInstruction({
            programId : cpiProgramId,
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true},
                {pubkey : programId, isSigner : false, isWritable : true},
            ],
            data : Buffer.from([])
        })
        
        const txn = new Transaction().add(instruction);
        await sendAndConfirmTransaction(connection, txn, [adminAccount]);
    }

    test("CPI - Increasing data account value " , async () => {
        await doubleTheAmount();
        await doubleTheAmount();
        await doubleTheAmount();
        await doubleTheAmount();

        const dataAccInfo = await connection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        expect(data.number).toBe(8);
    })
})