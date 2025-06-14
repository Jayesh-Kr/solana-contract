import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';
import * as borsh from 'borsh';
import { describe, test, expect } from 'bun:test';
import { LiteSVM } from 'litesvm';
import * as path from 'path';

class Number {
    number: number;
    constructor(number: number) {
        this.number = number;
    }
}

const schema: borsh.Schema = {
    struct: {
        number: 'u32'
    }
}

describe("Testing for the double contract", async () => {

    const svm = new LiteSVM();
    const programId = PublicKey.unique();
    const programPath = "D:\Web 3\solana_contract\double_contract\target\deploy\double_contract.so";
    svm.addProgramFromFile(programId, programPath);

    const dataAccount = Keypair.generate();
    const adminAccount = Keypair.generate();

    svm.airdrop(adminAccount.publicKey, BigInt(5 * LAMPORTS_PER_SOL));

    const getAdminAccInfo = svm.getAccount(adminAccount.publicKey);
    expect(getAdminAccInfo?.lamports).toBe(5 * LAMPORTS_PER_SOL);


    test("Creating data account", () => {

        const lamports = svm.minimumBalanceForRentExemption(4n);

        const dataAccInst = SystemProgram.createAccount({
            fromPubkey: adminAccount.publicKey,
            newAccountPubkey: dataAccount.publicKey,
            lamports: Number(lamports),
            space: 4,
            programId
        })

        const txn = new Transaction().add(dataAccInst);
        txn.feePayer = adminAccount.publicKey;
        txn.recentBlockhash = svm.latestBlockhash();
        txn.sign(dataAccount, adminAccount);
        svm.sendTransaction(txn);

        const getDataAccInfo = svm.getAccount(dataAccount.publicKey);
        console.log("Get data account info : " + getDataAccInfo);
        const DataAccdata = borsh.deserialize(schema, getDataAccInfo?.data);
        expect(DataAccdata).toBe(0);
    })

    test("doubling the value of data account", async () => {

        function doubleValue() {
            const inst = new TransactionInstruction({
                programId: programId,
                keys: [
                    { pubkey: dataAccount.publicKey, isSigner: false, isWritable: true }
                ],
                data: Buffer.from([])
            });

            let txn = new Transaction().add(inst);
            txn.recentBlockhash = svm.latestBlockhash();
            txn.feePayer = adminAccount.publicKey;
            txn.sign(adminAccount);
            svm.sendTransaction(txn);
        }
        doubleValue();
        doubleValue();
        doubleValue();
        doubleValue();

        const getInfo = svm.getAccount(dataAccount.publicKey);
        const data = borsh.deserialize(schema,getInfo?.data);
        expect(data.number).toBe(8);
    })
})  