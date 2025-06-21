import * as borsh from 'borsh';
import {Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, sendAndConfirmTransaction, SystemProgram, Transaction, TransactionInstruction} from "@solana/web3.js";
import {test,expect,describe} from "bun:test"

class CounterState {
    count : number;
    constructor(count : number) {
        this.count = count;
    }
}

const schema : borsh.Schema = {
    struct : {
        count : 'u32'
    }
}

function createInstructionBuffer(instructionType: number, value?: number): Buffer {
    if (value === undefined) {
        // Simple instruction with no parameters
        return Buffer.from([instructionType]);
    } else {
        // Instruction with a u32 parameter
        const buffer = Buffer.alloc(5); // 1 byte for instruction + 4 bytes for value
        buffer.writeUInt8(instructionType, 0);
        buffer.writeUInt32LE(value, 1);
        return buffer;
    }
}

describe("Testing Calculator constract", () => {
    
    const program_id = new PublicKey("9LRvVHbPHXjQUtf7LUEFV7z53rpDgKhuT9hXSvMP357F");
    const dataAccount = Keypair.generate();
    const adminAccount = Keypair.generate();

    console.log("Admin public key = " + adminAccount.publicKey.toBase58());
    console.log("DataAcc public key = " + dataAccount.publicKey.toBase58());
    
    const connnection = new Connection("http://localhost:8899");

    test("Airdroping sol in admin", async() => {
        const ixn = await connnection.requestAirdrop(adminAccount.publicKey, 5 * LAMPORTS_PER_SOL);
        await connnection.confirmTransaction(ixn);

        const adminData = await connnection.getAccountInfo(adminAccount.publicKey);
        expect(adminData?.lamports).toBe(5 * LAMPORTS_PER_SOL);
    })

    test("Creating data account", async () => {

        const lamports = await connnection.getMinimumBalanceForRentExemption(4);

        const ixn = SystemProgram.createAccount({
            fromPubkey : adminAccount.publicKey,
            newAccountPubkey : dataAccount.publicKey,
            lamports : lamports,
            space : 4,
            programId : program_id
        });

        const txn = new Transaction().add(ixn);
        // txn.recentBlockhash = (await connnection.getLatestBlockhash()).blockhash;
        await sendAndConfirmTransaction(connnection, txn, [adminAccount, dataAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        expect(data.count).toBe(0);
    });

    test("Initializing Data account value" , async () => {

        const ixn = new TransactionInstruction({
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true}
            ],
            programId : program_id,
            data : Buffer.from([0])
        });

        const txn = new Transaction().add(ixn);
        await sendAndConfirmTransaction(connnection, txn, [adminAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        console.log(data);
        console.log(dataAccInfo?.data);

        expect(data.count).toBe(1);
    })


    test("Doubling the value" , async () => {

        const ixn = new TransactionInstruction({
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true}
            ],
            programId : program_id,
            data : Buffer.from([1])
        });

        const txn = new Transaction().add(ixn);
        await sendAndConfirmTransaction(connnection, txn, [adminAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        console.log(data);
        console.log(dataAccInfo?.data);

        expect(data.count).toBe(2);
    })


    test("Half the value" , async () => {

        const ixn = new TransactionInstruction({
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true}
            ],
            programId : program_id,
            data : Buffer.from([2])
        });

        const txn = new Transaction().add(ixn);
        await sendAndConfirmTransaction(connnection, txn, [adminAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        console.log(data);
        console.log(dataAccInfo?.data);

        expect(data.count).toBe(1);
    })


    test("Adding the value" , async () => {

        const ixn = new TransactionInstruction({
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true}
            ],
            programId : program_id,
            data : createInstructionBuffer(3,5)
            // data : Buffer.from([3,5,0,0,0])
        });

        const txn = new Transaction().add(ixn);
        await sendAndConfirmTransaction(connnection, txn, [adminAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        console.log(data);
        console.log(dataAccInfo?.data);

        expect(data.count).toBe(6);
    })


    test("Subtracting the value" , async () => {

        const ixn = new TransactionInstruction({
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true}
            ],
            programId : program_id,
            data : createInstructionBuffer(4,5)
        });

        const txn = new Transaction().add(ixn);
        await sendAndConfirmTransaction(connnection, txn, [adminAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        console.log(data);
        console.log(dataAccInfo?.data);

        expect(data.count).toBe(1);
    })


    test("Multiplying the value" , async () => {

        const ixn = new TransactionInstruction({
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true}
            ],
            programId : program_id,
            data : createInstructionBuffer(5,5)
        });

        const txn = new Transaction().add(ixn);
        await sendAndConfirmTransaction(connnection, txn, [adminAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        console.log(data);
        console.log(dataAccInfo?.data);

        expect(data.count).toBe(5);
    })


    test("Dividing the value" , async () => {

        const ixn = new TransactionInstruction({
            keys : [
                {pubkey : dataAccount.publicKey, isSigner: false, isWritable : true}
            ],
            programId : program_id,
            data : createInstructionBuffer(6,5)
        });

        const txn = new Transaction().add(ixn);
        await sendAndConfirmTransaction(connnection, txn, [adminAccount]);

        const dataAccInfo = await connnection.getAccountInfo(dataAccount.publicKey);
        const data = borsh.deserialize(schema, dataAccInfo?.data);
        console.log(data);
        console.log(dataAccInfo?.data);

        expect(data.count).toBe(1);
    })

})