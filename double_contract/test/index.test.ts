import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, sendAndConfirmTransaction, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';
import * as borsh from 'borsh';
import { test, expect, describe } from "bun:test";

class Number {

    number: number;

    constructor(number: number) {
        this.number = number
    }
}

const schema: borsh.Schema = {
    struct: {
        number: 'u32'
    }
}

describe("Double the value", async () => {

    const dataAccount = Keypair.generate();
    const adminAccount = Keypair.generate();
    const programId = new PublicKey("ECbp91X4kADdWFXhnYz7GxNqEncV69VJPMm35TkpxuHF");

    const connection = new Connection("http://localhost:8899");

    const getAirDropInst = await connection.requestAirdrop(adminAccount.publicKey, 5 * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(getAirDropInst);

    const getAdminAccInfo = await connection.getAccountInfo(adminAccount.publicKey);

    expect(getAdminAccInfo?.lamports).toBe(5 * LAMPORTS_PER_SOL);

    // Test -1 
    test("Creating the data account ", async () => {

        const getLamports = await connection.getMinimumBalanceForRentExemption(4);

        const createDataAccInst = await SystemProgram.createAccount({
            fromPubkey: adminAccount.publicKey,
            newAccountPubkey: dataAccount.publicKey,
            lamports: getLamports,
            space: 4,
            programId: programId
        });

        const txn = new Transaction().add(createDataAccInst);
        const res = await sendAndConfirmTransaction(connection, txn, [adminAccount, dataAccount]);

        const getDataAccInfo = await connection.getAccountInfo(dataAccount.publicKey);
        const deserializedData = borsh.deserialize(schema, getDataAccInfo?.data);

        console.log("Expecting to be 0 : " + deserializedData.number);
        expect(deserializedData.number).toBe(0);

    })

    // Test - 2
    test("Doubling the value", async () => {

        const createInst = new TransactionInstruction({
            programId: programId,
            keys: [
                { pubkey: dataAccount.publicKey, isSigner: false, isWritable: true }
            ],
            data: Buffer.from([])
        });

        const txt = new Transaction().add(createInst);
        // txt.feePayer = adminAccount.publicKey;
        // txt.recentBlockhash = await connection.getLatestBlockhash();
        await sendAndConfirmTransaction(connection, txt, [adminAccount]);

        const newDataAccInfo = await connection.getAccountInfo(dataAccount.publicKey);
        const getNewData = borsh.deserialize(schema, newDataAccInfo?.data);

        console.log(`Expcting to be 1 : ${getNewData.number}`);
        expect(getNewData.number).toBe(1);


        // Function for doubling the data
        async function doubleTheAmount() {
            const createInst = new TransactionInstruction({
                programId: programId,
                keys: [
                    { pubkey: dataAccount.publicKey, isSigner: false, isWritable: true }
                ],
                data: Buffer.from([])
            });

            const txt = new Transaction().add(createInst);
            // txt.feePayer = adminAccount.publicKey;
            // txt.recentBlockhash = await connection.getLatestBlockhash();
            await sendAndConfirmTransaction(connection, txt, [adminAccount]);
            const latestBlockhash = await connection.getLatestBlockhash();
            console.log("Latest blockhash : " + latestBlockhash.blockhash);

        }
        await doubleTheAmount();
        await doubleTheAmount();
        await doubleTheAmount();

        const latestDataAccInfo = await connection.getAccountInfo(dataAccount.publicKey);
        const latestData = borsh.deserialize(schema, latestDataAccInfo?.data);

        console.log("Expecting to be 8 : " + latestData.number);
        expect(latestData.number).toBe(8);
    })
})